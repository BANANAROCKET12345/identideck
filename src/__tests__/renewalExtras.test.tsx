import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RenewalTimeline } from '../components/wallet/RenewalTimeline';
import { createDemoVault } from '../data/demoSeed';
import { isValidIsoDate, sanitizeVaultData, type AppBinding, type IdentityCard } from '../types/vault';
import { buildRenewalCalendar, escapeIcsText, foldIcsLine, renewalRule } from '../utils/calendarExport';
import {
  assignTimelineLanes,
  formatRenewalRelative,
  formatRenewalSchedule,
  getRenewalsWithin,
  getSubscriptionCountdown,
  getTrialCountdown,
  toLocalIsoDate,
} from '../utils/renewal';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const NOW = new Date(2026, 11, 5, 10, 30); // Sat 5 Dec 2026, local

function bind(id: string, sub: AppBinding['subscription'], extra: Partial<AppBinding> = {}): AppBinding {
  return {
    id,
    identityId: 'id-1',
    serviceId: id,
    serviceName: id,
    authMethod: 'direct',
    createdAt: 0,
    subscription: sub,
    ...extra,
  };
}

describe('free trial reminders', () => {
  it('validates real calendar dates only', () => {
    expect(isValidIsoDate('2026-12-08')).toBe(true);
    expect(isValidIsoDate('2028-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-1-8')).toBe(false);
    expect(isValidIsoDate('tomorrow')).toBe(false);
    expect(isValidIsoDate(20261208)).toBe(false);
  });

  it('a running trial is the next charge, with the same urgency scale', () => {
    const sub = { isPaid: true, price: 10, currency: 'USD' as const, cycle: 'monthly' as const, renewalDay: 20, trialEndsAt: '2026-12-08' };
    const info = getSubscriptionCountdown(sub, NOW)!;
    expect(info.isTrial).toBe(true);
    expect(info.daysUntil).toBe(3);
    expect(info.urgency).toBe('soon');
    expect(toLocalIsoDate(info.nextDate)).toBe('2026-12-08');

    expect(getTrialCountdown({ ...sub, trialEndsAt: '2026-12-05' }, NOW)?.urgency).toBe('urgent');
    expect(getTrialCountdown({ ...sub, trialEndsAt: '2027-01-20' }, NOW)?.urgency).toBe('safe');
  });

  it('after the trial ends it falls back to the regular renewal day', () => {
    const sub = { isPaid: true, cycle: 'monthly' as const, renewalDay: 20, trialEndsAt: '2026-12-04' };
    const info = getSubscriptionCountdown(sub, NOW)!;
    expect(info.isTrial).toBeUndefined();
    expect(info.daysUntil).toBe(15);
    // A trial with no renewal day still counts down while it runs.
    expect(getSubscriptionCountdown({ isPaid: true, trialEndsAt: '2026-12-10' }, NOW)?.daysUntil).toBe(5);
    expect(getSubscriptionCountdown({ isPaid: true, trialEndsAt: '2026-12-01' }, NOW)).toBeNull();
    // Free (not paid) bindings never show a trial.
    expect(getSubscriptionCountdown({ isPaid: false, trialEndsAt: '2026-12-10' }, NOW)).toBeNull();
  });

  it('names the trial in both languages', () => {
    const info = getTrialCountdown({ isPaid: true, trialEndsAt: '2026-12-08' }, NOW)!;
    expect(formatRenewalRelative(info, 'zh', true)).toBe('试用剩3天');
    // Long form sits next to "试用至 …", so it doesn't repeat the word.
    expect(formatRenewalRelative(info, 'zh')).toBe('还剩 3 天');
    expect(formatRenewalRelative(info, 'en', true)).toBe('Trial 3d');
    expect(formatRenewalSchedule(info, 'zh')).toBe('试用至 12月8日');
    expect(formatRenewalSchedule(info, 'en')).toBe('Trial until Dec 8');
    const today = getTrialCountdown({ isPaid: true, trialEndsAt: '2026-12-05' }, NOW)!;
    expect(formatRenewalRelative(today, 'zh', true)).toBe('试用今天到期');
    expect(formatRenewalRelative(today, 'en')).toBe('Ends today');
    expect(formatRenewalRelative(today, 'en', true)).toBe('Trial ends today');
  });

  it('survives import/sync sanitizing, and junk dates are dropped', () => {
    const demo = createDemoVault();
    const target = demo.bindings.find((b) => b.subscription?.isPaid)!;
    const withTrial = (trialEndsAt: unknown) => ({
      ...demo,
      bindings: demo.bindings.map((b) =>
        b.id === target.id ? { ...b, subscription: { ...b.subscription!, trialEndsAt } } : b,
      ),
    });
    const kept = sanitizeVaultData(withTrial('2026-12-08') as never);
    expect(kept.bindings.find((b) => b.id === target.id)?.subscription?.trialEndsAt).toBe('2026-12-08');
    const dropped = sanitizeVaultData(withTrial('2026-02-31') as never);
    expect(dropped.bindings.find((b) => b.id === target.id)?.subscription).not.toHaveProperty('trialEndsAt');
  });
});

describe('renewal calendar (.ics)', () => {
  const bindings: AppBinding[] = [
    bind('claude', { isPaid: true, planName: 'Pro', price: 89.9, currency: 'MYR', cycle: 'monthly', renewalDay: 8 }, {
      serviceName: 'Claude',
      accountName: 'secret.account@example.com',
      note: 'private note',
    }),
    bind('end-of-month', { isPaid: true, price: 5, currency: 'USD', cycle: 'monthly', renewalDay: 31 }),
    bind('yearly', { isPaid: true, price: 120, currency: 'MYR', cycle: 'yearly', renewalDay: 3, renewalMonth: 2 }),
    bind('yearly-no-month', { isPaid: true, price: 99, cycle: 'yearly', renewalDay: 3 }),
    bind('lifetime', { isPaid: true, price: 300, cycle: 'lifetime' }),
    bind('free', undefined),
    bind('trial', { isPaid: true, price: 10, currency: 'USD', cycle: 'monthly', renewalDay: 8, trialEndsAt: '2026-12-08' }, {
      serviceName: 'Notion',
    }),
  ];
  const { ics, eventCount } = buildRenewalCalendar(bindings, { language: 'zh', now: NOW });
  const events = ics.split('BEGIN:VEVENT').slice(1);
  const eventFor = (uid: string) => events.find((e) => e.includes(`UID:${uid}@identideck`)) ?? '';

  it('is a well-formed calendar with CRLF lines', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    // claude, end-of-month, yearly, trial (trial end + its regular renewals) = 5
    expect(eventCount).toBe(5);
    expect(events).toHaveLength(5);
  });

  it('repeats on the right days, clamping day 31 like the app does', () => {
    const claude = eventFor('claude-renewal');
    expect(claude).toContain('DTSTART;VALUE=DATE:20261208');
    expect(claude).toContain('RRULE:FREQ=MONTHLY;BYMONTHDAY=8');
    expect(claude).toContain('SUMMARY:续费：Claude · MYR 89.90/月');
    expect(claude).toContain('TRIGGER:-PT15H');

    const eom = eventFor('end-of-month-renewal');
    expect(eom).toContain('DTSTART;VALUE=DATE:20261231');
    expect(eom).toContain('RRULE:FREQ=MONTHLY;BYMONTHDAY=-1');

    const yearly = eventFor('yearly-renewal');
    expect(yearly).toContain('DTSTART;VALUE=DATE:20270203');
    expect(yearly).toContain('RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=3');
  });

  it('uses only portable rules; monthly day 29/30 is written out date by date', () => {
    expect(renewalRule(15)).toBe('RRULE:FREQ=MONTHLY;BYMONTHDAY=15');
    expect(renewalRule(31)).toBe('RRULE:FREQ=MONTHLY;BYMONTHDAY=-1');
    expect(renewalRule(30)).toBeNull();
    expect(renewalRule(29, 2)).toBe('RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1');
    expect(renewalRule(31, 4)).toBe('RRULE:FREQ=YEARLY;BYMONTH=4;BYMONTHDAY=-1');
    expect(renewalRule(29, 4)).toBe('RRULE:FREQ=YEARLY;BYMONTH=4;BYMONTHDAY=29');
    expect(ics).not.toContain('BYSETPOS');

    const day30 = buildRenewalCalendar([bind('d30', { isPaid: true, cycle: 'monthly', renewalDay: 30 })], { language: 'en', now: NOW });
    expect(day30.eventCount).toBe(12);
    expect(day30.ics).not.toContain('RRULE');
    expect(day30.ics).toContain('DTSTART;VALUE=DATE:20261230');
    expect(day30.ics).toContain('DTSTART;VALUE=DATE:20270228'); // February clamps to its last day
    expect(day30.ics).toContain('DTSTART;VALUE=DATE:20271130');
  });

  it('adds the trial end, and starts regular charges after it (no duplicate)', () => {
    const trial = eventFor('trial-trial');
    expect(trial).toContain('DTSTART;VALUE=DATE:20261208');
    expect(trial).toContain('SUMMARY:试用到期：Notion');
    expect(trial).not.toContain('RRULE');
    expect(trial.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(eventFor('trial-renewal')).toContain('DTSTART;VALUE=DATE:20270108');
  });

  it('skips what has no date, and never leaks account names or notes', () => {
    expect(ics).not.toContain('yearly-no-month');
    expect(ics).not.toContain('lifetime');
    expect(ics).not.toContain('UID:free');
    expect(ics).not.toContain('secret.account');
    expect(ics).not.toContain('private note');
  });

  it('escapes text and folds long lines at 75 octets without splitting characters', () => {
    expect(escapeIcsText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
    const long = `SUMMARY:${'续费'.repeat(40)}`;
    const folded = foldIcsLine(long);
    const enc = new TextEncoder();
    for (const line of folded.split('\r\n')) expect(enc.encode(line).length).toBeLessThanOrEqual(75);
    expect(folded.split('\r\n').map((l, i) => (i === 0 ? l : l.slice(1))).join('')).toBe(long);
  });

  it('returns nothing to export when there are no dated paid plans', () => {
    expect(buildRenewalCalendar([bind('free', undefined)], { language: 'en', now: NOW }).eventCount).toBe(0);
  });
});

describe('30-day timeline', () => {
  it('lays labels out in lanes without overlap, growing left near the end', () => {
    const slots = assignTimelineLanes([3, 4, 10, 29], { windowDays: 30, labelDays: 5 });
    expect(slots).toEqual([
      { start: 3, lane: 0 },
      { start: 4, lane: 1 },
      { start: 10, lane: 0 },
      { start: 24, lane: 0 },
    ]);
    // More collisions than lanes: reuse the lane that frees up first.
    const crowded = assignTimelineLanes([1, 1, 1, 1], { windowDays: 30, labelDays: 5, maxLanes: 3 });
    expect(crowded.map((s) => s.lane)).toEqual([0, 1, 2, 0]);
  });

  it('keeps only charges within the window, soonest first', () => {
    const list = [
      bind('far', { isPaid: true, cycle: 'yearly', renewalDay: 1, renewalMonth: 6 }),
      bind('soon', { isPaid: true, cycle: 'monthly', renewalDay: 7 }),
      bind('trial', { isPaid: true, trialEndsAt: '2026-12-06' }),
    ];
    expect(getRenewalsWithin(list, [], 30, NOW).map((i) => i.binding.id)).toEqual(['trial', 'soon']);
  });

  it('renders each charge and jumps to its row', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    const identities: IdentityCard[] = [];
    const onJump = vi.fn();
    render(
      <RenewalTimeline
        bindings={[
          bind('claude', { isPaid: true, price: 89.9, currency: 'MYR', cycle: 'monthly', renewalDay: 8 }, { serviceId: 'claude', serviceName: 'Claude' }),
          bind('notion', { isPaid: true, price: 10, currency: 'USD', cycle: 'monthly', renewalDay: 20, trialEndsAt: '2026-12-12' }, { serviceId: 'notion', serviceName: 'Notion' }),
        ]}
        identities={identities}
        language="zh"
        onJump={onJump}
      />,
    );
    // Notion charges twice in the window: trial end (Dec 12) and its renewal day (Dec 20).
    expect(screen.getByTestId('renewal-timeline').textContent).toContain('3 笔 · MYR 89.90 + USD 20');
    expect(screen.getByTestId('timeline-item-notion-15').textContent).toContain('15天后');
    expect(screen.getByTestId('timeline-item-notion').textContent).toContain('试用剩7天');
    fireEvent.click(screen.getByTestId('timeline-item-claude'));
    expect(onJump).toHaveBeenCalledWith('id-1', 'claude');
  });

  it('renders nothing when no charge is due within 30 days', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    const { container } = render(
      <RenewalTimeline bindings={[bind('free', undefined)]} identities={[]} language="en" onJump={() => {}} />,
    );
    expect(container.innerHTML).toBe('');
  });
});
