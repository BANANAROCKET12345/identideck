import { afterEach, describe, expect, it, vi } from 'vitest';
import { percentLabel } from '../components/wallet/walletUtils';
import type { AppBinding } from '../types/vault';
import { exportRenewalCalendar } from '../utils/calendarExport';
import { formatAmount } from '../utils/money';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('amount formatting', () => {
  it('groups thousands, keeps whole numbers short and cents to two places', () => {
    expect(formatAmount(1234567.89)).toBe('1,234,567.89');
    expect(formatAmount(1200)).toBe('1,200');
    expect(formatAmount(89.9)).toBe('89.90');
    expect(formatAmount(20)).toBe('20');
    expect(formatAmount(0.5)).toBe('0.50');
  });

  it('totals can always show cents, and bad input never prints NaN', () => {
    expect(formatAmount(222.5, { fixed: true })).toBe('222.50');
    expect(formatAmount(1200, { fixed: true })).toBe('1,200.00');
    expect(formatAmount(Number.NaN)).toBe('0');
    expect(formatAmount(Number.POSITIVE_INFINITY)).toBe('0');
  });
});

describe('spend share labels', () => {
  it('never rounds a sliver up to look bigger', () => {
    expect(percentLabel({ percent: 0, rawPercent: 0.008 })).toBe('<1%');
    expect(percentLabel({ percent: 1, rawPercent: 0.6 })).toBe('<1%');
    expect(percentLabel({ percent: 53, rawPercent: 52.7 })).toBe('53%');
    expect(percentLabel({ percent: 100, rawPercent: 99.98 })).toBe('100%');
  });
});

describe('calendar export', () => {
  it('a double-click downloads one file, a later click downloads again', () => {
    const createUrl = vi.fn(() => 'blob:x');
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const bindings: AppBinding[] = [
      {
        id: 'a',
        identityId: 'i',
        serviceId: 'a',
        serviceName: 'A',
        authMethod: 'direct',
        createdAt: 0,
        subscription: { isPaid: true, price: 10, cycle: 'monthly', renewalDay: 3 },
      },
    ];
    const t0 = 1_900_000_000_000;
    expect(exportRenewalCalendar(bindings, 'en', (b) => b.serviceName, t0)).toBe(1);
    expect(exportRenewalCalendar(bindings, 'en', (b) => b.serviceName, t0 + 200)).toBe(1);
    expect(click).toHaveBeenCalledTimes(1);
    exportRenewalCalendar(bindings, 'en', (b) => b.serviceName, t0 + 5000);
    expect(click).toHaveBeenCalledTimes(2);
  });
});
