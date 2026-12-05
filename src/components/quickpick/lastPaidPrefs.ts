import type { BillingCycle, CurrencyCode } from '../../types/vault';

export const CURRENCIES: CurrencyCode[] = ['MYR', 'USD', 'CNY', 'SGD'];
export const CYCLES: BillingCycle[] = ['monthly', 'yearly', 'lifetime'];

export const LAST_PAID_PREFS_KEY = 'identideck_last_paid_prefs_v1';

export interface LastPaidPrefs {
  currency?: CurrencyCode;
  cycle?: BillingCycle;
  paymentCardId?: string;
}

export function readLastPaidPrefs(): LastPaidPrefs | null {
  try {
    const raw = globalThis.localStorage?.getItem(LAST_PAID_PREFS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastPaidPrefs;
    return {
      currency: CURRENCIES.includes(parsed.currency as CurrencyCode) ? parsed.currency : undefined,
      cycle: CYCLES.includes(parsed.cycle as BillingCycle) ? parsed.cycle : undefined,
      paymentCardId: typeof parsed.paymentCardId === 'string' ? parsed.paymentCardId : undefined,
    };
  } catch {
    return null;
  }
}

export function writeLastPaidPrefs(prefs: LastPaidPrefs): void {
  try {
    globalThis.localStorage?.setItem(LAST_PAID_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // storage unavailable: defaults simply won't be remembered
  }
}
