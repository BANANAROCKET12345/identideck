import { inferCustomServiceMeta, SERVICE_CATALOG } from '../data/serviceCatalog';
import type { BillingCycle, CurrencyCode, ServiceCatalogItem } from '../types/vault';

/**
 * Local, offline "paste to recognize" parser.
 *
 * Takes free text — a list of apps, lines copied from a bank statement or
 * receipt emails, notes — and finds catalog services plus any price, currency,
 * billing cycle and renewal day written next to them. Nothing leaves the device.
 */

export interface PastedServiceGuess {
  service: ServiceCatalogItem;
  price?: number;
  currency?: CurrencyCode;
  cycle?: BillingCycle;
  renewalDay?: number;
  renewalMonth?: number;
  /** The text the guess came from, shown in the preview. */
  source: string;
}

export interface PasteParseResult {
  items: PastedServiceGuess[];
  /** Non-empty lines where no service was found. */
  unmatched: string[];
}

// Words that appear in aliases but say nothing about which app it is.
const GENERIC = new Set([
  'app', 'apps', 'bank', 'banking', 'card', 'cloud', 'drive', 'email', 'mail', 'ewallet',
  'wallet', 'pay', 'payment', 'shop', 'shopping', 'music', 'video', 'tv', 'news', 'game',
  'games', 'chat', 'ai', 'dev', 'code', 'my', 'malaysia', 'china', 'cn', 'sg', 'global',
  'social', 'travel', 'food', 'delivery', 'store', 'plus', 'pro', 'premium', 'free',
  'subscription', 'monthly', 'yearly', 'account', 'id', 'login', 'web', 'online', 'office',
  'photo', 'photos', 'notes', 'docs', 'maps', 'map', 'search', 'browser', 'vpn', 'design',
]);

interface Term {
  text: string;
  service: ServiceCatalogItem;
  ascii: boolean;
}

const isAscii = (s: string) => /^[\x20-\x7e]+$/.test(s);
const isCjk = (s: string) => /^[㐀-鿿豈-﫿]+$/.test(s);

let termCache: Term[] | null = null;

function buildTerms(): Term[] {
  if (termCache) return termCache;
  const aliasCount = new Map<string, number>();
  for (const item of SERVICE_CATALOG) {
    for (const a of item.aliases) {
      const k = a.toLowerCase();
      aliasCount.set(k, (aliasCount.get(k) ?? 0) + 1);
    }
  }
  const terms: Term[] = [];
  const add = (raw: string | undefined, service: ServiceCatalogItem) => {
    if (!raw) return;
    const text = raw.trim().toLowerCase();
    if (!text || GENERIC.has(text)) return;
    const ascii = isAscii(text);
    if (ascii && text.replace(/[^a-z0-9]/g, '').length < 3) return;
    if (!ascii && !/[㐀-鿿]/.test(text)) return; // mixed like "b站" is fine
    if (!ascii && text.length < 2) return;
    terms.push({ text, service, ascii });
  };
  for (const item of SERVICE_CATALOG) {
    add(item.name, item);
    add(item.domain, item);
    const root = item.domain?.split('.')[0];
    if (root && root.length >= 4) add(root, item);
    if (item.id.length >= 4 && !item.id.includes('-')) add(item.id, item);
    // Chinese names are often descriptive ("Grab 打车外卖"); only use pure-CJK ones.
    if (isCjk(item.nameZh)) add(item.nameZh, item);
    for (const a of item.aliases) {
      if ((aliasCount.get(a.toLowerCase()) ?? 0) > 1) continue; // shared alias → ambiguous
      add(a, item);
    }
  }
  // Longest first, so "YouTube Music" wins over "YouTube".
  terms.sort((a, b) => b.text.length - a.text.length);
  termCache = terms;
  return terms;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface Hit {
  start: number;
  end: number;
  service: ServiceCatalogItem;
}

function findHits(line: string): Hit[] {
  const lower = line.toLowerCase();
  const taken: boolean[] = new Array(lower.length).fill(false);
  const hits: Hit[] = [];
  for (const term of buildTerms()) {
    const re = term.ascii
      ? new RegExp(`(?<![a-z0-9])${escapeRe(term.text)}(?![a-z0-9])`, 'g')
      : new RegExp(escapeRe(term.text), 'g');
    for (const m of lower.matchAll(re)) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (taken.slice(start, end).some(Boolean)) continue;
      for (let i = start; i < end; i += 1) taken[i] = true;
      hits.push({ start, end, service: term.service });
    }
  }
  // Unknown domains (foo.app, bar.com.my) become custom services.
  for (const m of lower.matchAll(/(?<![a-z0-9@.-])((?:[a-z0-9-]+\.)+[a-z]{2,})(?![a-z0-9])/g)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (taken.slice(start, end).some(Boolean)) continue;
    if (/^\d+(\.\d+)+$/.test(m[1])) continue; // a number like 54.90
    for (let i = start; i < end; i += 1) taken[i] = true;
    hits.push({ start, end, service: inferCustomServiceMeta(m[1]) });
  }
  return hits.sort((a, b) => a.start - b.start);
}

const CURRENCY_WORDS: Array<[RegExp, CurrencyCode]> = [
  [/^(rm|myr)$/i, 'MYR'],
  [/^(s\$|sgd)$/i, 'SGD'],
  [/^(us\$|usd|\$)$/i, 'USD'],
  [/^(¥|￥|cny|rmb|元|块)$/i, 'CNY'],
];

function toCurrency(word: string): CurrencyCode | undefined {
  for (const [re, code] of CURRENCY_WORDS) if (re.test(word.trim())) return code;
  return undefined;
}

const NUM = String.raw`(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)`;
const PRICE_PREFIX = new RegExp(String.raw`(?<![A-Za-z])(US\$|S\$|RM|MYR|SGD|USD|CNY|RMB|\$|¥|￥)\s*` + NUM, 'i');
const PRICE_SUFFIX = new RegExp(NUM + String.raw`\s*(MYR|RM|SGD|USD|CNY|RMB|元|块)(?![A-Za-z])`, 'i');

function parsePrice(seg: string): { price: number; currency: CurrencyCode; text: string } | null {
  const pre = seg.match(PRICE_PREFIX);
  if (pre) {
    const currency = toCurrency(pre[1]);
    const price = Number(pre[2].replace(/,/g, ''));
    if (currency && Number.isFinite(price)) return { price, currency, text: pre[0] };
  }
  const suf = seg.match(PRICE_SUFFIX);
  if (suf) {
    const currency = toCurrency(suf[2]);
    const price = Number(suf[1].replace(/,/g, ''));
    if (currency && Number.isFinite(price)) return { price, currency, text: suf[0] };
  }
  return null;
}

function parseCycle(seg: string): BillingCycle | undefined {
  if (/lifetime|one[- ]?time|买断|永久|一次性/i.test(seg)) return 'lifetime';
  if (/\/\s*(yr|year|y)\b|per\s+year|annual(ly)?|yearly|\byr\b|每年|年付|包年|\/\s*年/i.test(seg)) return 'yearly';
  if (/\/\s*(mo|month|m)\b|per\s+month|monthly|每月|月付|包月|\/\s*月/i.test(seg)) return 'monthly';
  return undefined;
}

const validDay = (n: number) => (Number.isInteger(n) && n >= 1 && n <= 31 ? n : undefined);
const validMonth = (n: number) => (Number.isInteger(n) && n >= 1 && n <= 12 ? n : undefined);

function parseDate(seg: string): { day?: number; month?: number } {
  let m = seg.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return { month: validMonth(Number(m[2])), day: validDay(Number(m[3])) };
  m = seg.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/);
  if (m) return { month: validMonth(Number(m[1])), day: validDay(Number(m[2])) };
  const dayPatterns = [
    /每月\s*(\d{1,2})\s*[日号]?/,
    /(\d{1,2})\s*[日号]/,
    /\bday\s*(\d{1,2})\b/i,
    /\b(\d{1,2})(?:st|nd|rd|th)\b/i,
    /\b(?:on|renews?|due|billed)\s+(?:on\s+)?(?:the\s+)?(\d{1,2})\b(?!\s*[.:]\d)/i,
  ];
  for (const re of dayPatterns) {
    const d = seg.match(re);
    if (d) {
      const day = validDay(Number(d[1]));
      if (day) return { day };
    }
  }
  return {};
}

export function parsePastedServices(text: string): PasteParseResult {
  const byId = new Map<string, PastedServiceGuess>();
  const unmatched: string[] = [];
  const lines = text
    .split(/\r?\n|[;；、|]/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    const hits = findHits(line);
    if (hits.length === 0) {
      if (unmatched.length < 20) unmatched.push(line.length > 60 ? `${line.slice(0, 57)}…` : line);
      continue;
    }
    hits.forEach((hit, i) => {
      // Details for a service sit between it and the next service on the line;
      // text before the first service belongs to the first one.
      const from = i === 0 ? 0 : hit.start;
      const to = i + 1 < hits.length ? hits[i + 1].start : line.length;
      let seg = line.slice(from, to);
      const price = parsePrice(seg);
      if (price) seg = seg.replace(price.text, ' ');
      const cycle = parseCycle(seg);
      const date = parseDate(seg);

      const prev = byId.get(hit.service.id);
      const guess: PastedServiceGuess = prev ?? { service: hit.service, source: line };
      if (price && guess.price === undefined) {
        guess.price = price.price;
        guess.currency = price.currency;
      }
      if (cycle && !guess.cycle) guess.cycle = cycle;
      if (date.day && !guess.renewalDay) guess.renewalDay = date.day;
      if (date.month && !guess.renewalMonth) guess.renewalMonth = date.month;
      if (!guess.cycle && guess.price !== undefined) guess.cycle = 'monthly';
      byId.set(hit.service.id, guess);
    });
  }
  // A month only matters for yearly plans.
  const items = [...byId.values()].map((g) =>
    g.cycle === 'yearly' ? g : (({ renewalMonth: _m, ...rest }) => rest)(g),
  );
  return { items, unmatched };
}
