import { useToday } from '../hooks/useToday';
import { useEffect, useMemo, useState, useRef } from 'react';
import { useDialogLayer } from '../hooks/useDialogLayer';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  CalendarClock,
  CalendarPlus,
  Check,
  CreditCard,
  Wallet,
  X,
} from 'lucide-react';
import { getBankPresetById } from '../data/bankCatalog';
import { resolveIdentityAuraHex } from '../data/bankCardSkins';
import { getBankLogoDomain } from '../data/brandIcons';
import { getBindingDisplayName, getServiceById } from '../data/serviceCatalog';
import { exportRenewalCalendar } from '../utils/calendarExport';
import { formatAmount } from '../utils/money';
import { getBillingCycleLabel, useT } from '../i18n/translations';
import { computeSubscriptionTotals, useVaultStore } from '../store/useVaultStore';
import type { CurrencyCode, CurrencySubtotal } from '../types/vault';
import { formatIdentityIdentifier } from '../utils/mask';
import {
  computeBankSpendBreakdown,
  formatRenewalRelative,
  formatRenewalSchedule,
  getUpcomingRenewals,
  type RenewalUrgency,
} from '../utils/renewal';
import { AnimatedNumber } from './MotionPrimitives';
import { IdentityLogoBadge, ServiceBadge } from './ServiceBadge';
import { percentLabel, spendSegmentColor } from './wallet/walletUtils';

export interface SubscriptionOverviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJumpToIdentity: (identityId: string) => void;
  onJumpToBinding: (identityId: string, bindingId: string) => void;
}

const SPRING_MODAL = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
};

// Approximate relative currency weights for visual proportion bars only (never shown as FX conversion)
const APPROX_MYR_WEIGHT: Record<CurrencyCode, number> = {
  MYR: 1,
  USD: 4.45,
  SGD: 3.3,
  CNY: 0.62,
};


function estimateNormalizedSpend(totals: CurrencySubtotal[], annual: boolean): number {
  let sum = 0;
  for (const t of totals) {
    const base = annual ? t.yearlyTotal : t.monthlyTotal;
    sum += base * (APPROX_MYR_WEIGHT[t.currency] ?? 1);
  }
  return sum;
}

function getUrgencyBadgeClasses(urgency: RenewalUrgency): string {
  switch (urgency) {
    case 'urgent':
      return 'bg-rose-500/12 text-rose-700 ring-rose-500/25 dark:bg-rose-500/16 dark:text-rose-300 dark:ring-rose-400/25';
    case 'soon':
      return 'bg-amber-500/12 text-amber-800 ring-amber-500/25 dark:bg-amber-400/15 dark:text-amber-300 dark:ring-amber-400/25';
    default:
      return 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:bg-emerald-500/14 dark:text-emerald-300 dark:ring-emerald-400/20';
  }
}

export function SubscriptionOverviewModal({
  isOpen,
  onClose,
  onJumpToIdentity,
  onJumpToBinding,
}: SubscriptionOverviewModalProps) {
  const { t, language } = useT();
  const zh = language === 'zh';

  const identities = useVaultStore((s) => s.identities);
  const bindings = useVaultStore((s) => s.bindings);
  const privacyMode = useVaultStore((s) => s.privacyMode);
  const theme = useVaultStore((s) => s.theme);

  const [period, setPeriod] = useState<'monthly' | 'annual'>('monthly');
  const [hoveredBankId, setHoveredBankId] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogLayer({ isOpen: isOpen, onClose: onClose, containerRef: dialogRef });

  const globalTotals = useMemo(
    () => computeSubscriptionTotals(bindings),
    [bindings],
  );

  const bankBreakdown = useMemo(
    () => computeBankSpendBreakdown(bindings, identities),
    [bindings, identities],
  );

  // `today`: the modal stays mounted, so refresh countdowns when the date changes.
  const today = useToday();
  const upcomingRenewals = useMemo(
    () => getUpcomingRenewals(bindings, identities),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bindings, identities, today],
  );

  const isAnnual = period === 'annual';

  // Inline "exported" confirmation on the button itself (no extra toast layer).
  const [exportedCount, setExportedCount] = useState<number | null>(null);
  useEffect(() => {
    if (exportedCount === null) return;
    const timer = window.setTimeout(() => setExportedCount(null), 2400);
    return () => window.clearTimeout(timer);
  }, [exportedCount]);
  const handleExportCalendar = () => {
    const count = exportRenewalCalendar(bindings, language, (b) => getBindingDisplayName(b, language));
    if (count > 0) setExportedCount(count);
  };

  const maxRowWeight = useMemo(() => {
    let max = 0;
    for (const row of bankBreakdown) {
      max = Math.max(max, estimateNormalizedSpend(row.totals, isAnnual));
    }
    return max || 1;
  }, [bankBreakdown, isAnnual]);

  const totalPaidCount = useMemo(
    () => globalTotals.reduce((acc, item) => acc + item.activePaidCount, 0),
    [globalTotals],
  );

  const totalNormalizedSpend = useMemo(
    () => estimateNormalizedSpend(globalTotals, isAnnual) || 1,
    [globalTotals, isAnnual],
  );

  // Apple Card / Mercury style bank spend segments for the overview bar & legend
  const bankSpendSegments = useMemo(() => {
    const items = bankBreakdown
      .map((row) => {
        const weight = estimateNormalizedSpend(row.totals, isAnnual);
        if (weight <= 0) return null;
        const bank = row.bankCard;
        const id = bank ? bank.id : 'unassigned';
        const name = bank
          ? bank.bankName || bank.label
          : t('subOverviewUnassigned');
        const primary = row.totals[0];
        const val = primary
          ? isAnnual
            ? primary.yearlyTotal
            : primary.monthlyTotal > 0
              ? primary.monthlyTotal
              : primary.lifetimeTotal
          : 0;
        const more = row.totals.length > 1 ? ` +${row.totals.length - 1}` : '';
        const displayAmount = primary
          ? `${primary.currency} ${formatAmount(val)}${more}`
          : '—';
        const rawColor = bank ? resolveIdentityAuraHex(bank) : undefined;
        const color = spendSegmentColor(rawColor, theme);
        const rawPercent = (weight / totalNormalizedSpend) * 100;
        return {
          id,
          bankId: bank?.id ?? null,
          name,
          displayAmount,
          color,
          rawPercent,
          percent: Math.round(rawPercent),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    return items;
  }, [bankBreakdown, isAnnual, totalNormalizedSpend, theme, t]);

  const bankColorById = useMemo(() => {
    const map = new Map<string, string>();
    for (const seg of bankSpendSegments) {
      map.set(seg.id, seg.color);
    }
    return map;
  }, [bankSpendSegments]);

  const nextRenewalItem = upcomingRenewals[0] ?? null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="glass-host fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 [--glass-host-blur:12px] sm:items-center sm:p-4"
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="sub-overview-title"
          data-testid="subscription-overview-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={SPRING_MODAL}
            className="glass-sheet flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-black/[0.07] px-5 py-4 dark:border-white/[0.08]">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <Wallet className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="sub-overview-title"
                    className="truncate text-base font-semibold tracking-tight text-fg"
                  >
                    {t('subOverviewTitle')}
                  </h2>
                  <p className="text-[11px] font-medium text-fg-2">
                    {language === 'zh'
                      ? `${totalPaidCount} 项活跃付费订阅`
                      : `${totalPaidCount} active paid subscriptions`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t('close')}
                className="hit-area tactile-press inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/[0.045] text-fg-2 transition-colors hover:bg-black/[0.08] hover:text-fg dark:bg-white/[0.06] dark:hover:bg-white/[0.12]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="thin-scrollbar flex-1 space-y-6 overflow-y-auto px-5 py-5 safe-pb">
              {/* Monthly <-> Annual Burn-Rate Hero Card */}
              <div className="rounded-[22px] border border-black/[0.07] bg-[#F5F5F7]/85 p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#09090C]/90">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div
                    role="tablist"
                    aria-label={zh ? '计费周期' : 'Billing period'}
                    className="inline-flex items-center rounded-full bg-black/[0.055] p-1 dark:bg-white/[0.07]"
                  >
                    {(
                      [
                        { id: 'monthly', label: t('subOverviewMonthly') },
                        { id: 'annual', label: t('subOverviewAnnual') },
                      ] as const
                    ).map(({ id, label }) => {
                      const active = period === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          data-testid={`sub-overview-toggle-${id}`}
                          onClick={() => setPeriod(id)}
                          className={`relative rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                            active
                              ? 'text-fg'
                              : 'text-fg-2 hover:text-fg'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="sub-overview-period-pill"
                              transition={SPRING_MODAL}
                              className="absolute inset-0 rounded-full bg-white shadow-2xs ring-1 ring-black/[0.05] dark:bg-white/[0.14] dark:ring-white/[0.08]"
                            />
                          )}
                          <span className="relative z-10">{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <span className="text-[11px] font-medium text-fg-3">
                    {zh ? (isAnnual ? '×12 估算' : '月度') : isAnnual ? '×12 EST.' : 'MONTHLY'}
                  </span>
                </div>

                {/* Headline Burn Rate + Next Renewal Chip + Apple Card Segmented Bank Bar */}
                {globalTotals.length === 0 ? (
                  <p className="mt-4 text-sm font-medium text-fg-2">
                    {t('noPaidSubs')}
                  </p>
                ) : (
                  <div className="mt-4 space-y-4">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
                        {globalTotals.map((item) => {
                          const value = isAnnual
                            ? item.yearlyTotal
                            : item.monthlyTotal > 0
                              ? item.monthlyTotal
                              : item.lifetimeTotal;
                          const unit = isAnnual
                            ? t('subOverviewPerYear')
                            : item.monthlyTotal > 0
                              ? language === 'zh'
                                ? '/月'
                                : '/mo'
                              : '';
                          return (
                            <div key={item.currency} className="flex items-baseline gap-1.5">
                              <span className="text-xs font-semibold tracking-wider text-fg-2">
                                {item.currency}
                              </span>
                              <span className="text-2xl sm:text-[32px] font-bold leading-none tracking-tight tabular-nums text-fg">
                                <AnimatedNumber
                                  value={value}
                                  decimals={Number.isInteger(value) ? 0 : 2}
                                  durationMs={320}
                                />
                              </span>
                              <span className="text-xs font-medium text-fg-3">
                                {unit}
                              </span>
                              {/* One-time purchases in a currency that also has monthly
                                  ones would otherwise not show anywhere. */}
                              {!isAnnual && item.monthlyTotal > 0 && item.lifetimeTotal > 0 && (
                                <span className="text-xs font-medium tabular-nums text-fg-3">
                                  {zh ? ' + 一次性 ' : ' + one-time '}
                                  {item.lifetimeTotal.toLocaleString('en-US', {
                                    minimumFractionDigits: Number.isInteger(item.lifetimeTotal) ? 0 : 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {nextRenewalItem && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onJumpToBinding(
                              nextRenewalItem.binding.identityId,
                              nextRenewalItem.binding.id,
                            );
                          }}
                          className={`inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition-opacity hover:opacity-85 ${getUrgencyBadgeClasses(nextRenewalItem.countdown.urgency)}`}
                        >
                          <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate max-w-[140px]">
                            {getBindingDisplayName(nextRenewalItem.binding, language)}
                          </span>
                          <span className="shrink-0 opacity-60">·</span>
                          <span className="shrink-0 tabular-nums">
                            {formatRenewalRelative(nextRenewalItem.countdown, language, true)}
                          </span>
                        </button>
                      )}
                    </div>

                    {bankSpendSegments.length > 0 && (
                      <div
                        data-testid="overview-bank-spend-bar"
                        className="space-y-2.5 border-t border-black/[0.06] pt-3.5 dark:border-white/[0.07]"
                      >
                        <div
                          role="group"
                          aria-label={t('subOverviewByBank')}
                          className="h-2 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]"
                        >
                          <div className="bar-grow flex h-full w-full gap-[2px]">
                            {bankSpendSegments.map((seg) => {
                              const isDimmed = hoveredBankId !== null && hoveredBankId !== seg.id;
                              return (
                                <button
                                  key={seg.id}
                                  type="button"
                                  onMouseEnter={() => setHoveredBankId(seg.id)}
                                  onMouseLeave={() => setHoveredBankId(null)}
                                  onFocus={() => setHoveredBankId(seg.id)}
                                  onBlur={() => setHoveredBankId(null)}
                                  onClick={() => {
                                    if (!seg.bankId) return;
                                    onClose();
                                    onJumpToIdentity(seg.bankId);
                                  }}
                                  aria-label={`${seg.name}: ${seg.displayAmount} (${percentLabel(seg)})`}
                                  title={`${seg.name}: ${seg.displayAmount} (${percentLabel(seg)})`}
                                  style={{
                                    width: `${Math.max(4, seg.rawPercent)}%`,
                                    opacity: isDimmed ? 0.28 : 1,
                                    backgroundColor: seg.color,
                                  }}
                                  className={`h-full first:rounded-l-full last:rounded-r-full transition-[width,opacity] duration-[240ms] ease-[cubic-bezier(0.32,0.72,0,1)] focus:outline-none ${
                                    seg.bankId ? 'cursor-pointer' : 'cursor-default'
                                  }`}
                                />
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                          {bankSpendSegments.map((seg) => {
                            const isDimmed = hoveredBankId !== null && hoveredBankId !== seg.id;
                            return (
                              <button
                                key={seg.id}
                                type="button"
                                onMouseEnter={() => setHoveredBankId(seg.id)}
                                onMouseLeave={() => setHoveredBankId(null)}
                                onFocus={() => setHoveredBankId(seg.id)}
                                onBlur={() => setHoveredBankId(null)}
                                onClick={() => {
                                  if (!seg.bankId) return;
                                  onClose();
                                  onJumpToIdentity(seg.bankId);
                                }}
                                style={{ opacity: isDimmed ? 0.42 : 1 }}
                                className={`inline-flex max-w-full items-center gap-1.5 rounded-md transition-opacity duration-150 ${
                                  seg.bankId ? 'cursor-pointer' : 'cursor-default'
                                }`}
                              >
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: seg.color }}
                                />
                                <span className="truncate font-medium text-fg">
                                  {seg.name}
                                </span>
                                <span className="shrink-0 font-semibold tabular-nums text-fg-2">
                                  {percentLabel(seg)}
                                </span>
                                <span className="shrink-0 tabular-nums text-fg-3">
                                  {seg.displayAmount}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Per-Bank-Card Spend Breakdown */}
              {bankBreakdown.length > 0 && (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold tracking-wide text-fg-2 uppercase">
                      {t('subOverviewByBank')}
                    </h3>
                  </div>

                  <div className="space-y-2">
                    {bankBreakdown.map((row) => {
                      const bank = row.bankCard;
                      const preset = bank
                        ? getBankPresetById(bank.bankId || bank.provider)
                        : undefined;
                      const weight = estimateNormalizedSpend(row.totals, isAnnual);
                      const barPct =
                        row.bindingCount === 0
                          ? 0
                          : Math.max(8, Math.round((weight / maxRowWeight) * 100));
                      const rowId = bank ? bank.id : 'unassigned';
                      const rowColor = bankColorById.get(rowId);
                      const isRowActive = hoveredBankId === rowId;

                      const rowContent = (
                        <>
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                            <div className="flex min-w-0 items-center gap-2.5">
                              {bank ? (
                                <ServiceBadge
                                  serviceId={bank.bankId || bank.provider || 'custom:bank'}
                                  serviceName={bank.bankName || bank.label}
                                  serviceDomain={
                                    getBankLogoDomain(bank.bankId || bank.provider) ??
                                    preset?.domain
                                  }
                                  size="xs"
                                />
                              ) : (
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[26%] bg-black/[0.06] text-fg-2 dark:bg-white/[0.08]">
                                  <CreditCard className="h-3.5 w-3.5" />
                                </span>
                              )}

                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-[13px] font-semibold text-fg">
                                    {bank
                                      ? bank.bankName || bank.label
                                      : t('subOverviewUnassigned')}
                                  </span>
                                  {bank && (
                                    <span className="shrink-0 text-[11px] text-fg-3">
                                      {formatIdentityIdentifier(
                                        bank.identifier,
                                        'bank',
                                        privacyMode,
                                        { last4: bank.cardLast4, compact: true },
                                      )}
                                    </span>
                                  )}
                                </div>
                                <span className="block text-[11px] text-fg-3">
                                  {t('bankBoundSubsCount', { count: row.bindingCount })}
                                </span>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <span className="text-xs font-semibold tabular-nums text-fg">
                                {row.totals.length > 0
                                  ? row.totals.map((item, idx) => {
                                      const val = isAnnual
                                        ? item.yearlyTotal
                                        : item.monthlyTotal > 0
                                          ? item.monthlyTotal
                                          : item.lifetimeTotal;
                                      const suffix = isAnnual
                                        ? t('subOverviewPerYear')
                                        : item.monthlyTotal > 0
                                          ? language === 'zh'
                                            ? '/月'
                                            : '/mo'
                                          : '';
                                      return (
                                        <span key={item.currency}>
                                          {idx > 0 && ' + '}
                                          {item.currency}{' '}
                                          <AnimatedNumber
                                            value={val}
                                            decimals={Number.isInteger(val) ? 0 : 2}
                                            durationMs={320}
                                          />
                                          {suffix}
                                        </span>
                                      );
                                    })
                                  : '—'}
                              </span>
                              {bank && (
                                <ArrowUpRight className="h-3.5 w-3.5 text-fg-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                              )}
                            </div>
                          </div>

                          {/* Sleek Hairline Proportion Bar (matched to hero segment color) */}
                          <div className="mt-2.5 h-[3px] w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                            <div
                              className="h-full rounded-full transition-[width] duration-[280ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
                              style={{
                                width: `${barPct}%`,
                                backgroundColor: rowColor ?? 'var(--text-primary)',
                              }}
                            />
                          </div>
                        </>
                      );

                      if (bank) {
                        return (
                          <button
                            key={bank.id}
                            type="button"
                            data-testid={`overview-bank-row-${bank.id}`}
                            onMouseEnter={() => setHoveredBankId(bank.id)}
                            onMouseLeave={() => setHoveredBankId(null)}
                            onFocus={() => setHoveredBankId(bank.id)}
                            onBlur={() => setHoveredBankId(null)}
                            onClick={() => {
                              onClose();
                              onJumpToIdentity(bank.id);
                            }}
                            className={`tactile-press group w-full cursor-pointer rounded-2xl border p-3 text-left transition-colors ${
                              isRowActive
                                ? 'border-black/22 bg-white dark:border-white/24 dark:bg-white/[0.07]'
                                : 'border-black/[0.07] bg-white/80 hover:border-black/15 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:border-white/16 dark:hover:bg-white/[0.06]'
                            }`}
                          >
                            {rowContent}
                          </button>
                        );
                      }

                      return (
                        <div
                          key="unassigned"
                          className="rounded-2xl border border-dashed border-black/[0.1] bg-black/[0.02] p-3 dark:border-white/[0.1] dark:bg-white/[0.02]"
                        >
                          {rowContent}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Upcoming Renewals Timeline */}
              <section className="space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5 text-fg-2" />
                  <h3 className="text-xs font-semibold tracking-wide text-fg-2 uppercase">
                    {t('subOverviewUpcoming')}
                  </h3>
                  {upcomingRenewals.length > 0 && (
                    <button
                      type="button"
                      data-testid="export-renewal-calendar"
                      onClick={handleExportCalendar}
                      title={
                        language === 'zh'
                          ? '下载 .ics，导入 Google / Apple / Outlook 日历，扣款前一天提醒'
                          : 'Download an .ics for Google / Apple / Outlook calendar, with a reminder the day before'
                      }
                      className="tactile-press ml-auto inline-flex min-h-8 items-center gap-1.5 rounded-full border border-black/[0.08] px-2.5 text-[11px] font-medium text-fg-2 transition-colors hover:border-black/15 hover:text-fg dark:border-white/[0.1] dark:hover:border-white/20"
                    >
                      {exportedCount !== null ? (
                        <Check className="icon-pop h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <CalendarPlus className="h-3.5 w-3.5" />
                      )}
                      <span aria-live="polite">
                        {exportedCount !== null
                          ? language === 'zh'
                            ? `已导出 ${exportedCount} 项`
                            : `Exported ${exportedCount}`
                          : language === 'zh'
                            ? '导出到日历'
                            : 'Add to calendar'}
                      </span>
                    </button>
                  )}
                </div>

                {upcomingRenewals.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-black/[0.09] px-4 py-6 text-center text-xs text-fg-2 dark:border-white/[0.09]">
                    {t('subOverviewNoUpcoming')}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {upcomingRenewals.map(
                      ({ binding, countdown, ownerIdentity, paymentCard }) => {
                        const catalog = getServiceById(
                          binding.serviceId,
                          binding.serviceName,
                          binding.serviceDomain,
                        );
                        const displayName =
                          language === 'zh'
                            ? catalog.nameZh || binding.serviceName
                            : catalog.name || binding.serviceName;
                        const sub = binding.subscription;
                        const relLabel = formatRenewalRelative(countdown, language);
                        const daySuffix = countdown.renewalMonth || countdown.isTrial
                          ? formatRenewalSchedule(countdown, language)
                          : language === 'zh'
                            ? `${countdown.renewalDay}日`
                            : `Day ${countdown.renewalDay}`;

                        return (
                          <button
                            key={binding.id}
                            type="button"
                            data-testid={`overview-renewal-${binding.id}`}
                            onClick={() => {
                              onClose();
                              onJumpToBinding(binding.identityId, binding.id);
                            }}
                            className="tactile-press group flex w-full items-center justify-between gap-3 rounded-2xl border border-black/[0.07] bg-white/80 p-3 text-left transition-colors hover:border-black/15 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:border-white/16 dark:hover:bg-white/[0.06]"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <ServiceBadge
                                service={catalog}
                                serviceId={binding.serviceId}
                                serviceName={binding.serviceName}
                                serviceDomain={binding.serviceDomain}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="truncate text-[13px] font-semibold text-fg">
                                    {displayName}
                                  </span>
                                  {sub?.planName && (
                                    <span className="rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[10px] font-semibold text-fg-2 dark:bg-white/[0.08]">
                                      {sub.planName}
                                    </span>
                                  )}
                                </div>

                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-fg-3">
                                  {ownerIdentity && (
                                    <span className="inline-flex items-center gap-1.5 truncate">
                                      <IdentityLogoBadge
                                        identity={ownerIdentity}
                                        size="micro"
                                      />
                                      <span className="truncate">
                                        {ownerIdentity.label}
                                      </span>
                                    </span>
                                  )}
                                  {paymentCard && (
                                    <span className="inline-flex items-center gap-1.5 text-[10.5px] text-amber-800 dark:text-amber-300">
                                      <IdentityLogoBadge
                                        identity={paymentCard}
                                        size="micro"
                                      />
                                      <span>
                                        {paymentCard.bankName || paymentCard.label}{' '}
                                        {formatIdentityIdentifier(
                                          paymentCard.identifier,
                                          'bank',
                                          privacyMode,
                                          { last4: paymentCard.cardLast4, compact: true },
                                        )}
                                      </span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 flex-col items-end gap-1">
                              {typeof sub?.price === 'number' && sub.price > 0 && (
                                <span className="text-xs font-semibold tabular-nums text-fg">
                                  {sub.currency ?? 'MYR'} {formatAmount(sub.price)}
                                  <span className="font-normal text-fg-3">
                                    {getBillingCycleLabel(
                                      language,
                                      sub.cycle ?? 'monthly',
                                      true,
                                    )}
                                  </span>
                                </span>
                              )}
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${getUrgencyBadgeClasses(
                                  countdown.urgency,
                                )}`}
                              >
                                <span>{relLabel}</span>
                                <span className="opacity-70">· {daySuffix}</span>
                              </span>
                            </div>
                          </button>
                        );
                      },
                    )}
                  </div>
                )}
              </section>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
