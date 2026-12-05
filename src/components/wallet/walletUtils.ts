import { useEffect, useState } from 'react';
import type { AppBinding, CurrencyCode } from '../../types/vault';
import { getSubscriptionCountdown, type RenewalUrgency } from '../../utils/renewal';

export const SPEND_SEGMENT_CLASSES = [
  'bg-[#18181B] dark:bg-[#E4E4E7]',
  'bg-[#71717A] dark:bg-[#71717A]',
  'bg-[#A1A1AA] dark:bg-[#52525B]',
  'bg-[#D4D4D8] dark:bg-[#3F3F46]',
  'bg-[#E4E4E7] dark:bg-[#27272A]',
] as const;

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
    case 'urgent':
      return {
        text: 'text-rose-600/90 dark:text-rose-300/90',
        bar: 'bg-rose-500/80 dark:bg-rose-400/80',
        dot: 'bg-rose-500/80',
      };
    case 'soon':
      return {
        text: 'text-[#3F3F46] dark:text-[#D4D4D8]',
        bar: 'bg-zinc-500 dark:bg-zinc-400',
        dot: 'bg-zinc-500 dark:bg-zinc-300',
      };
    default:
      return {
        text: 'text-fg-3',
        bar: 'bg-zinc-400/75 dark:bg-zinc-500/75',
        dot: 'bg-zinc-400 dark:bg-zinc-500',
      };
  }
}

export function formatPriceAmount(amount: number): string {
  return Number.isInteger(amount) ? amount.toString() : amount.toFixed(2);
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
