import { getBillingCycleLabel } from '../../i18n/translations';
import type { AppBinding, CardTheme } from '../../types/vault';

export type GraphMode = 'all' | 'login' | 'billing';

export const SPRING_FAST = { type: 'spring', stiffness: 420, damping: 32 } as const;

export function getEdgeColor(theme: CardTheme, isDark: boolean): string {
  const palette: Record<CardTheme, { light: string; dark: string }> = {
    titanium: { light: '#27272A', dark: '#E4E4E7' },
    navy: { light: '#1D4ED8', dark: '#60A5FA' },
    emerald: { light: '#059669', dark: '#34D399' },
    silver: { light: '#52525B', dark: '#A1A1AA' },
    amber: { light: '#B45309', dark: '#FBBF24' },
  };
  const pair = palette[theme] ?? palette.titanium;
  return isDark ? pair.dark : pair.light;
}

export function getBillingStrokeColor(isDark: boolean): string {
  return isDark ? '#F59E0B' : '#D97706';
}

export function formatPriceOnly(
  binding: AppBinding,
  language: 'zh' | 'en',
  includeCycle = true,
): string | null {
  const sub = binding.subscription;
  if (!sub?.isPaid) return null;
  const cycle =
    includeCycle && sub.cycle ? getBillingCycleLabel(language, sub.cycle, true) : '';
  if (typeof sub.price === 'number' && sub.price > 0) {
    const amt = Number.isInteger(sub.price)
      ? sub.price.toString()
      : sub.price.toFixed(2);
    return `${sub.currency ?? 'MYR'} ${amt}${cycle}`;
  }
  return sub.planName?.trim() || (language === 'zh' ? '付费' : 'Paid');
}
