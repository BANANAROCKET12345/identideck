import type { AppBinding, Language } from '../types/vault';
import { formatAmount } from './money';
import { getRenewalCountdown, getTrialCountdown } from './renewal';

/**
 * Renewal calendar (.ics, RFC 5545), built entirely on the device.
 *
 * One recurring all-day event per paid subscription, plus a one-off event for a
 * free trial that is still running. Only the service name, plan and price go in:
 * no account names, card numbers or notes, because calendars sync to other clouds.
 */

export interface RenewalCalendarOptions {
  language: Language;
  /** Display name for a binding (the app passes getBindingDisplayName). */
  nameOf?: (binding: AppBinding) => string;
  now?: Date;
}

export interface RenewalCalendar {
  ics: string;
  /** Number of VEVENTs in the file (0 = nothing worth exporting). */
  eventCount: number;
}

const PROD_ID = '-//IdentiDeck//Renewal Calendar//EN';

/** RFC 5545 TEXT escaping. */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/** Fold a content line at 75 octets (UTF-8), never splitting a character. */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    // The first line may hold 75 octets; continuation lines lose one to the leading space.
    const limit = parts.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      parts.push(current);
      current = '';
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const pad = (n: number) => String(n).padStart(2, '0');
const icsDate = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const icsStamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(
    d.getUTCMinutes(),
  )}${pad(d.getUTCSeconds())}Z`;
const nextDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);

/** Months that will be written out date by date when no portable RRULE fits. */
const EXPLICIT_OCCURRENCES = 12;

/**
 * An RRULE that lands on exactly the dates the app bills, using only parts every
 * calendar understands. The app bills "day 31" on the last day of shorter months:
 * BYMONTHDAY=31 alone would skip those months, and BYSETPOS is not reliably
 * supported, so the month end is written as BYMONTHDAY=-1. Monthly day 29/30 has
 * no portable rule (February), so it returns null and the caller lists dates.
 */
export function renewalRule(day: number, yearlyMonth?: number): string | null {
  if (yearlyMonth !== undefined) {
    // Longest the month ever gets (February: 29). At or past it, the app always bills the last day.
    const longest = new Date(2024, yearlyMonth, 0).getDate();
    const byDay = day >= longest ? -1 : day;
    return `RRULE:FREQ=YEARLY;BYMONTH=${yearlyMonth};BYMONTHDAY=${byDay}`;
  }
  if (day <= 28) return `RRULE:FREQ=MONTHLY;BYMONTHDAY=${day}`;
  if (day === 31) return 'RRULE:FREQ=MONTHLY;BYMONTHDAY=-1';
  return null;
}

function priceLabel(binding: AppBinding, language: Language): string {
  const sub = binding.subscription;
  if (!sub || typeof sub.price !== 'number' || sub.price <= 0) return '';
  const amount = formatAmount(sub.price);
  const per =
    sub.cycle === 'yearly'
      ? language === 'zh' ? '/年' : '/yr'
      : sub.cycle === 'lifetime'
        ? ''
        : language === 'zh' ? '/月' : '/mo';
  return `${sub.currency ?? 'MYR'} ${amount}${per}`;
}

function alarm(trigger: string, description: string): string[] {
  return ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeIcsText(description)}`, `TRIGGER:${trigger}`, 'END:VALARM'];
}

export function buildRenewalCalendar(
  bindings: AppBinding[],
  { language, nameOf = (b) => b.serviceName, now = new Date() }: RenewalCalendarOptions,
): RenewalCalendar {
  const zh = language === 'zh';
  const stamp = icsStamp(now);
  const events: string[][] = [];
  const seen = new Set<string>();

  for (const binding of bindings) {
    const sub = binding.subscription;
    if (!sub?.isPaid || seen.has(binding.id)) continue;
    seen.add(binding.id);

    const name = nameOf(binding);
    const price = priceLabel(binding, language);
    const description = [sub.planName, price].filter(Boolean).join(' · ');
    const trial = getTrialCountdown(sub, now);

    if (trial) {
      const summary = zh ? `试用到期：${name}` : `Trial ends: ${name}`;
      const detail = price
        ? zh ? `之后按 ${price} 扣款；不想续订请提前取消。` : `Then ${price}. Cancel beforehand if you don't want to keep it.`
        : zh ? '免费试用今天结束。' : 'Your free trial ends today.';
      events.push([
        'BEGIN:VEVENT',
        `UID:${binding.id}-trial@identideck`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${icsDate(trial.nextDate)}`,
        `DTEND;VALUE=DATE:${icsDate(nextDay(trial.nextDate))}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        `DESCRIPTION:${escapeIcsText([description, detail].filter(Boolean).join('\n'))}`,
        'TRANSP:TRANSPARENT',
        // 09:00 three days before, and 09:00 the day before.
        ...alarm('-P2DT15H', summary),
        ...alarm('-PT15H', summary),
        'END:VEVENT',
      ]);
    }

    if (sub.cycle === 'lifetime' || !sub.renewalDay) continue;
    const yearly = sub.cycle === 'yearly';
    if (yearly && !sub.renewalMonth) continue;

    // Regular charges start after the trial, so the two never land as duplicates.
    const from = trial ? nextDay(trial.nextDate) : now;
    const first = getRenewalCountdown(sub.renewalDay, from, yearly ? sub.renewalMonth : undefined);
    if (!first) continue;

    const rule = renewalRule(first.renewalDay, yearly ? first.renewalMonth : undefined);
    const summary = price
      ? zh ? `续费：${name} · ${price}` : `Renews: ${name} · ${price}`
      : zh ? `续费：${name}` : `Renews: ${name}`;
    const renewalEvent = (uid: string, date: Date, rrule: string | null) => [
      'BEGIN:VEVENT',
      `UID:${uid}@identideck`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(date)}`,
      `DTEND;VALUE=DATE:${icsDate(nextDay(date))}`,
      ...(rrule ? [rrule] : []),
      `SUMMARY:${escapeIcsText(summary)}`,
      ...(description ? [`DESCRIPTION:${escapeIcsText(description)}`] : []),
      'TRANSP:TRANSPARENT',
      ...alarm('-PT15H', summary),
      'END:VEVENT',
    ];

    if (rule) {
      events.push(renewalEvent(`${binding.id}-renewal`, first.nextDate, rule));
      continue;
    }
    // Day 29/30 monthly: list the next year of dates, clamped exactly like the app.
    let date = first.nextDate;
    for (let i = 0; i < EXPLICIT_OCCURRENCES; i += 1) {
      events.push(renewalEvent(`${binding.id}-renewal-${icsDate(date)}`, date, null));
      const next = getRenewalCountdown(first.renewalDay, nextDay(date));
      if (!next) break;
      date = next.nextDate;
    }
  }

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PROD_ID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(zh ? 'IdentiDeck 续费' : 'IdentiDeck renewals')}`,
    ...events.flat(),
    'END:VCALENDAR',
  ];
  return { ics: `${lines.map(foldIcsLine).join('\r\n')}\r\n`, eventCount: events.length };
}

/** Hand a text file to the browser (desktop: download; iOS Safari: "Add to Calendar"). */
export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Safari reads the blob after click() returns; revoking at once can cancel it.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

let lastExport = { at: 0, count: 0 };

/**
 * Build and download identideck-renewals.ics. Returns how many events it held.
 * A second click within 1.5s (double-click) is ignored, so it never saves a
 * duplicate "identideck-renewals (1).ics".
 */
export function exportRenewalCalendar(
  bindings: AppBinding[],
  language: Language,
  nameOf: (binding: AppBinding) => string,
  now: number = Date.now(),
): number {
  if (now - lastExport.at < 1500) return lastExport.count;
  const { ics, eventCount } = buildRenewalCalendar(bindings, { language, nameOf });
  if (eventCount === 0) return 0;
  downloadFile('identideck-renewals.ics', ics, 'text/calendar;charset=utf-8');
  lastExport = { at: now, count: eventCount };
  return eventCount;
}
