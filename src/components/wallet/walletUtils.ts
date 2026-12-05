import { useEffect, useState } from 'react';
import type { CurrencyCode } from '../../types/vault';
import type { RenewalUrgency } from '../../utils/renewal';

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
