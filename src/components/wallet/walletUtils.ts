import { useEffect, useState } from 'react';
import type { AppBinding, CurrencyCode } from '../../types/vault';
import { getSubscriptionCountdown, type RenewalUrgency } from '../../utils/renewal';
import { formatAmount } from '../../utils/money';

/** Relative luminance (0 black – 1 white) of a #rgb / #rrggbb colour. */
export function hexLuminance(hex: string): number {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return 0.5;
  const ch = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/**
 * Colour of an app's segment in the spend bar: its brand colour, so the bar
 * matches the icons below it. Brands too close to the page (black on dark,
 * white on light) fall back to a neutral that stays visible.
 */
export function spendSegmentColor(brandColor: string | undefined, theme: 'light' | 'dark'): string {
  if (!brandColor) return theme === 'dark' ? '#A1A1AA' : '#71717A';
  const lum = hexLuminance(brandColor);
  if (theme === 'dark' && lum < 0.045) return '#A1A1AA';
  if (theme === 'light' && lum > 0.8) return '#71717A';
  return brandColor;
}

// Approximate FX weights used strictly for visual proportion bar widths when multiple currencies mix on one card
export const CURRENCY_WEIGHT_MYR: Record<CurrencyCode, number> = {
  MYR: 1,
  USD: 4.45,
  SGD: 3.32,
  CNY: 0.62,
};

export function getRenewalTone(urgency: RenewalUrgency): {
  text: string;
  bar: string;
  dot: string;
} {
  switch (urgency) {
    // Same scale as the subscription overview: ≤2 days rose, ≤7 days amber, else quiet.
    case 'urgent':
      return {
        text: 'text-rose-600 dark:text-rose-300',
        bar: 'bg-rose-500/85 dark:bg-rose-400/85',
        dot: 'bg-rose-500',
      };
    case 'soon':
      return {
        text: 'text-amber-700 dark:text-amber-300',
        bar: 'bg-amber-500/85 dark:bg-amber-400/80',
        dot: 'bg-amber-500',
      };
    default:
      return {
        text: 'text-fg-3',
        bar: 'bg-zinc-400/75 dark:bg-zinc-500/75',
        dot: 'bg-zinc-400 dark:bg-zinc-500',
      };
  }
}

/** "53%", or "<1%" for a sliver (never rounds a tiny share up to look bigger). */
export function percentLabel(seg: { percent: number; rawPercent: number }): string {
  return seg.rawPercent > 0 && seg.rawPercent < 1 ? '<1%' : `${seg.percent}%`;
}

export function formatPriceAmount(amount: number): string {
  return formatAmount(amount);
}

export function useIsDesktopLg(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

/** CSS.escape with a fallback (the dnd-kit `CSS` import shadows the global name). */
export function escapeAttrValue(value: string): string {
  const cssApi = typeof window !== 'undefined' ? window.CSS : undefined;
  return cssApi && typeof cssApi.escape === 'function'
    ? cssApi.escape(value)
    : value.replace(/"/g, '\\"');
}

// ---------------------------------------------------------------------------
// List sorting
// ---------------------------------------------------------------------------

export type BindingSortMode = 'default' | 'price' | 'renewal' | 'name';
export const BINDING_SORT_MODES: readonly BindingSortMode[] = ['default', 'price', 'renewal', 'name'];
const SORT_KEY = 'identideck_binding_sort_v1';

export function readBindingSortMode(): BindingSortMode {
  try {
    const v = localStorage.getItem(SORT_KEY);
    return BINDING_SORT_MODES.includes(v as BindingSortMode) ? (v as BindingSortMode) : 'default';
  } catch {
    return 'default';
  }
}

export function writeBindingSortMode(mode: BindingSortMode): void {
  try {
    localStorage.setItem(SORT_KEY, mode);
  } catch {
    // storage unavailable (private mode): sorting still works for this session
  }
}

/** Monthly-equivalent spend in MYR, only for ordering (not shown to the user). */
function monthlyWeight(binding: AppBinding): number {
  const sub = binding.subscription;
  if (!sub?.isPaid || typeof sub.price !== 'number') return 0;
  const fx = CURRENCY_WEIGHT_MYR[sub.currency ?? 'MYR'] ?? 1;
  const cycle = sub.cycle ?? 'monthly';
  if (cycle === 'yearly') return (sub.price / 12) * fx;
  if (cycle === 'lifetime') return 0;
  return sub.price * fx;
}

/**
 * Stable sort; ties keep the original order.
 * `nameOf` should return the name the row actually shows (catalog name, localised),
 * so "name" order matches what the user reads. Falls back to the stored serviceName.
 */
export function sortBindingLinks<T extends { binding: AppBinding }>(
  links: readonly T[],
  mode: BindingSortMode,
  now: Date = new Date(),
  nameOf: (binding: AppBinding) => string = (b) => b.serviceName,
  locale?: string,
): T[] {
  if (mode === 'default') return [...links];
  const indexed = links.map((link, i) => ({ link, i }));
  const key = (b: AppBinding): number | string => {
    if (mode === 'price') return -monthlyWeight(b);
    if (mode === 'renewal') return getSubscriptionCountdown(b.subscription, now)?.daysUntil ?? Number.POSITIVE_INFINITY;
    return nameOf(b);
  };
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  indexed.sort((a, b) => {
    const ka = key(a.link.binding);
    const kb = key(b.link.binding);
    if (typeof ka === 'string' && typeof kb === 'string') {
      const c = collator.compare(ka, kb);
      return c !== 0 ? c : a.i - b.i;
    }
    if (ka !== kb) return (ka as number) < (kb as number) ? -1 : 1;
    return a.i - b.i;
  });
  return indexed.map((x) => x.link);
}

/** True on touch-first devices (phones/tablets), where swipe gestures make sense. */
export function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState<boolean>(() =>
    typeof window !== 'undefined' && !!window.matchMedia
      ? window.matchMedia('(pointer: coarse)').matches
      : false,
  );
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: coarse)');
    const onChange = () => setCoarse(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return coarse;
}
