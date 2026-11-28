import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  CreditCard,
  Mail,
  Pencil,
  Plus,
  Smartphone,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { resolveIdentityAuraHex } from '../data/bankCardSkins';
import { getServiceById } from '../data/serviceCatalog';
import {
  getAuthMethodLabel,
  getBillingCycleLabel,
  useT,
} from '../i18n/translations';
import {
  computeMigrationStats,
  computeSubscriptionTotals,
  getBindingsForIdentity,
  useVaultStore,
} from '../store/useVaultStore';
import type {
  AppBinding,
  CurrencyCode,
  IdentityCard,
  IdentityType,
} from '../types/vault';
import { formatAccountName, formatIdentityIdentifier } from '../utils/mask';
import {
  formatRenewalRelative,
  getRenewalCountdown,
  type RenewalUrgency,
} from '../utils/renewal';
import { IdentityCardVisual } from './IdentityCardVisual';
import {
  AnimatedNumber,
  ScrambleText,
  usePrefersReducedMotion,
} from './MotionPrimitives';
import { IdentityLogoBadge, ServiceBadge } from './ServiceBadge';

export interface WalletDeckProps {
  onAddIdentity: () => void;
  onAddIdentityWithType?: (type: IdentityType) => void;
  onEditIdentity: (identity: IdentityCard) => void;
  onOpenQuickPick: (identityId?: string, preselectedServiceId?: string) => void;
  onEditBinding: (binding: AppBinding) => void;
  onOpenMigration: (identityId: string) => void;
  onOpenSubOverview?: () => void;
  onSelectCard?: (cardId: string) => void;
  highlightedBindingId?: string | null;
}

const SPEND_SEGMENT_COLORS = [
  '#10B981', // Emerald
  '#3B82F6', // Apple Blue
  '#F59E0B', // Amber
  '#8B5CF6', // Indigo/Violet
  '#EC4899', // Rose Pink
  '#14B8A6', // Teal
  '#6366F1', // Periwinkle
];

// Approximate FX weights used strictly for visual proportion bar widths when multiple currencies mix on one card
const CURRENCY_WEIGHT_MYR: Record<CurrencyCode, number> = {
  MYR: 1,
  USD: 4.45,
  SGD: 3.32,
  CNY: 0.62,
  EUR: 4.82,
  GBP: 5.65,
  JPY: 0.03,
  HKD: 0.57,
};

function getRenewalTone(urgency: RenewalUrgency): {
  text: string;
  bar: string;
  dot: string;
} {
  switch (urgency) {
    case 'urgent':
      return {
        text: 'text-rose-600 dark:text-rose-400',
        bar: 'bg-rose-500 dark:bg-rose-400',
        dot: 'bg-rose-500',
      };
    case 'soon':
      return {
        text: 'text-amber-700 dark:text-amber-300',
        bar: 'bg-amber-500 dark:bg-amber-400',
        dot: 'bg-amber-500',
      };
    default:
      return {
        text: 'text-[#71717A] dark:text-[#8E8E98]',
        bar: 'bg-emerald-500/75 dark:bg-emerald-400/75',
        dot: 'bg-emerald-500',
      };
  }
}

function formatPriceAmount(amount: number): string {
  return Number.isInteger(amount) ? amount.toString() : amount.toFixed(2);
}

function useIsDesktopLg(): boolean {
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

interface SortableStackedCardProps {
  identity: IdentityCard;
  privacyMode: boolean;
  isActive: boolean;
  topPx: number;
  scale: number;
  zIndex: number;
  prefersReducedMotion: boolean;
  onSelect: () => void;
}

function SortableStackedCard({
  identity,
  privacyMode,
  isActive,
  topPx,
  scale,
  zIndex,
  prefersReducedMotion,
  onSelect,
}: SortableStackedCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: identity.id });

  const dndTransform = CSS.Transform.toString(transform);

  return (
    <div
      ref={setNodeRef}
      style={{
        top: `${topPx}px`,
        zIndex: isDragging ? 50 : zIndex,
        transform: dndTransform
          ? `${dndTransform} scale(${scale})`
          : `scale(${scale})`,
        transformOrigin: 'top center',
        transition: isDragging
          ? transition
          : prefersReducedMotion
            ? 'none'
            : 'top 240ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className="absolute inset-x-0"
    >
      <div
        className={
          isActive
            ? 'shadow-[0_18px_42px_-16px_rgba(0,0,0,0.34)] dark:shadow-[0_24px_54px_-16px_rgba(0,0,0,0.88)] rounded-[20px] sm:rounded-[22px]'
            : `cursor-pointer rounded-[20px] sm:rounded-[22px] shadow-[0_8px_22px_-10px_rgba(0,0,0,0.22)] dark:shadow-[0_10px_28px_-10px_rgba(0,0,0,0.75)] brightness-[0.94] hover:brightness-100 ${
                prefersReducedMotion
                  ? ''
                  : 'transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2.5'
              }`
        }
      >
        <IdentityCardVisual
          identity={identity}
          privacyMode={privacyMode}
          isActive={isActive}
          onClick={onSelect}
          dragHandleProps={{ ...attributes, ...listeners }}
        />
      </div>
    </div>
  );
}

export function WalletDeck({
  onAddIdentity,
  onAddIdentityWithType,
  onEditIdentity,
  onOpenQuickPick,
  onEditBinding,
  onOpenMigration,
  onOpenSubOverview,
  onSelectCard,
  highlightedBindingId,
}: WalletDeckProps) {
  const { t, language } = useT();
  const prefersReducedMotion = usePrefersReducedMotion();
  const isDesktop = useIsDesktopLg();

  const identities = useVaultStore((s) => s.identities);
  const bindings = useVaultStore((s) => s.bindings);
  const selectedIdentityId = useVaultStore((s) => s.selectedIdentityId);
  const setSelectedIdentityId = useVaultStore((s) => s.setSelectedIdentityId);
  const privacyMode = useVaultStore((s) => s.privacyMode);
  const reorderIdentities = useVaultStore((s) => s.reorderIdentities);
  const deleteIdentity = useVaultStore((s) => s.deleteIdentity);
  const deleteBinding = useVaultStore((s) => s.deleteBinding);
  const resetDemoData = useVaultStore((s) => s.resetDemoData);

  const [filterMode, setFilterMode] = useState<'all' | 'paid'>('all');
  const [expandedBindingId, setExpandedBindingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedBindingId, setCopiedBindingId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const selectCard = useCallback(
    (cardId: string) => {
      if (onSelectCard) {
        onSelectCard(cardId);
      } else {
        setSelectedIdentityId(cardId);
      }
    },
    [onSelectCard, setSelectedIdentityId],
  );

  const activeIdentity = useMemo(() => {
    if (identities.length === 0) return null;
    return (
      identities.find((card) => card.id === selectedIdentityId) ?? identities[0]
    );
  }, [identities, selectedIdentityId]);

  const activeIndex = useMemo(() => {
    if (!activeIdentity) return 0;
    const idx = identities.findIndex((c) => c.id === activeIdentity.id);
    return idx === -1 ? 0 : idx;
  }, [identities, activeIdentity]);

  const identityById = useMemo(
    () => new Map(identities.map((c) => [c.id, c])),
    [identities],
  );

  const globalSubscriptionTotals = useMemo(
    () => computeSubscriptionTotals(bindings),
    [bindings],
  );
  const activeGlobalTotals = useMemo(
    () =>
      globalSubscriptionTotals.filter(
        (item) => item.monthlyTotal > 0 || item.lifetimeTotal > 0,
      ),
    [globalSubscriptionTotals],
  );

  const activeBindingLinks = useMemo(() => {
    if (!activeIdentity) return [];
    return getBindingsForIdentity(bindings, activeIdentity);
  }, [bindings, activeIdentity]);

  const paidBindingsCount = useMemo(
    () => activeBindingLinks.filter((l) => l.binding.subscription?.isPaid).length,
    [activeBindingLinks],
  );

  const filteredBindingLinks = useMemo(() => {
    if (filterMode === 'paid') {
      return activeBindingLinks.filter((l) => l.binding.subscription?.isPaid);
    }
    return activeBindingLinks;
  }, [activeBindingLinks, filterMode]);

  const activeTotals = useMemo(
    () =>
      activeIdentity
        ? computeSubscriptionTotals(bindings, activeIdentity.id, identities).filter(
            (item) => item.monthlyTotal > 0 || item.lifetimeTotal > 0,
          )
        : [],
    [bindings, activeIdentity, identities],
  );

  const activeMigrationStats = useMemo(
    () =>
      activeIdentity
        ? computeMigrationStats(bindings, activeIdentity.id)
        : null,
    [bindings, activeIdentity],
  );

  // Nearest upcoming renewal hint for the active card's detail header
  const nearestRenewal = useMemo(() => {
    let best: {
      serviceName: string;
      info: NonNullable<ReturnType<typeof getRenewalCountdown>>;
    } | null = null;

    for (const { binding } of activeBindingLinks) {
      const sub = binding.subscription;
      if (!sub?.isPaid || sub.cycle === 'lifetime' || !sub.renewalDay) continue;
      const info = getRenewalCountdown(sub.renewalDay);
      if (!info) continue;
      if (!best || info.daysUntil < best.info.daysUntil) {
        const catalog = getServiceById(
          binding.serviceId,
          binding.serviceName,
          binding.serviceDomain,
        );
        best = {
          serviceName:
            language === 'zh'
              ? catalog.nameZh || binding.serviceName
              : catalog.name || binding.serviceName,
          info,
        };
      }
    }
    return best;
  }, [activeBindingLinks, language]);

  // 6px Segmented Spend Proportion Bar items for active card
  const spendBreakdown = useMemo(() => {
    const raw: Array<{
      id: string;
      name: string;
      currency: CurrencyCode;
      monthlyAmount: number;
      isLifetime: boolean;
      displayAmount: string;
      weightMyr: number;
    }> = [];

    for (const { binding } of activeBindingLinks) {
      const sub = binding.subscription;
      if (!sub?.isPaid || typeof sub.price !== 'number' || sub.price <= 0) continue;
      const currency = (sub.currency ?? 'MYR') as CurrencyCode;
      const isLifetime = sub.cycle === 'lifetime';
      const monthlyAmount =
        sub.cycle === 'yearly'
          ? sub.price / 12
          : sub.cycle === 'quarterly'
            ? sub.price / 3
            : sub.price;
      const catalog = getServiceById(
        binding.serviceId,
        binding.serviceName,
        binding.serviceDomain,
      );
      const name =
        language === 'zh'
          ? catalog.nameZh || binding.serviceName
          : catalog.name || binding.serviceName;
      const weightMyr = monthlyAmount * (CURRENCY_WEIGHT_MYR[currency] ?? 1);
      const displayAmount = `${currency} ${formatPriceAmount(monthlyAmount)}${
        isLifetime ? '' : language === 'zh' ? '/月' : '/mo'
      }`;
      raw.push({
        id: binding.id,
        name,
        currency,
        monthlyAmount,
        isLifetime,
        displayAmount,
        weightMyr,
      });
    }

    if (raw.length === 0) return [];
    raw.sort((a, b) => b.weightMyr - a.weightMyr);
    const totalWeight = raw.reduce((acc, item) => acc + item.weightMyr, 0);
    if (totalWeight <= 0) return [];

    return raw.map((item, idx) => ({
      ...item,
      color: SPEND_SEGMENT_COLORS[idx % SPEND_SEGMENT_COLORS.length],
      percent: Math.max(2, Math.round((item.weightMyr / totalWeight) * 100)),
      rawPercent: (item.weightMyr / totalWeight) * 100,
    }));
  }, [activeBindingLinks, language]);

  const handleStepCard = useCallback(
    (dir: -1 | 1) => {
      if (identities.length <= 1) return;
      const nextIdx = (activeIndex + dir + identities.length) % identities.length;
      selectCard(identities[nextIdx].id);
    },
    [identities, activeIndex, selectCard],
  );

  // Keyboard navigation: Up/Down or Left/Right steps through the card stack
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        e.key !== 'ArrowLeft' &&
        e.key !== 'ArrowRight' &&
        e.key !== 'ArrowUp' &&
        e.key !== 'ArrowDown'
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;
      if (identities.length <= 1) return;
      e.preventDefault();
      handleStepCard(e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [identities.length, handleStepCard]);

  // Reset filter & expanded row when switching cards
  useEffect(() => {
    setFilterMode('all');
    setExpandedBindingId(null);
  }, [activeIdentity?.id]);

  // Auto-expand & scroll to highlighted binding (from Cmd+K or Relationship Graph)
  useEffect(() => {
    if (!highlightedBindingId) return;
    setExpandedBindingId(highlightedBindingId);
    const escaped =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(highlightedBindingId)
        : highlightedBindingId.replace(/"/g, '\\"');
    const el = document.querySelector(`[data-binding-id="${escaped}"]`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedBindingId, activeIdentity?.id]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = identities.findIndex((c) => c.id === active.id);
    const newIndex = identities.findIndex((c) => c.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const nextOrder = arrayMove(identities, oldIndex, newIndex).map((c) => c.id);
    reorderIdentities(nextOrder);
  };

  const handleCopyIdentifier = async (card: IdentityCard) => {
    if (privacyMode) return;
    try {
      await navigator.clipboard.writeText(card.identifier);
      setCopiedId(card.id);
      window.setTimeout(
        () => setCopiedId((prev) => (prev === card.id ? null : prev)),
        1800,
      );
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleCopyBinding = async (binding: AppBinding, fallbackId: string) => {
    if (privacyMode) return;
    const valueToCopy = binding.accountName?.trim() || fallbackId;
    if (!valueToCopy) return;
    try {
      await navigator.clipboard.writeText(valueToCopy);
      setCopiedBindingId(binding.id);
      window.setTimeout(
        () => setCopiedBindingId((prev) => (prev === binding.id ? null : prev)),
        1800,
      );
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  // ======================== EMPTY WALLET STATE ========================
  if (identities.length === 0 || !activeIdentity) {
    const triggerAddType = (kind: IdentityType) => {
      if (onAddIdentityWithType) onAddIdentityWithType(kind);
      else onAddIdentity();
    };

    return (
      <section className="mx-auto max-w-2xl px-4 pb-28 pt-10 sm:px-6 sm:py-16">
        <div className="liquid-glass rounded-[28px] px-6 py-10 text-center sm:px-10 sm:py-12">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[26%] bg-black/[0.05] text-[#111113] dark:bg-white/[0.08] dark:text-[#FAFAFA]">
            <CreditCard className="h-7 w-7" />
          </div>
          <h2 className="mt-5 text-xl font-semibold tracking-tight text-[#111113] dark:text-[#FAFAFA]">
            {t('emptyWalletTitle')}
          </h2>
          <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
            {t('emptyWalletDesc')}
          </p>

          <div className="mt-7 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {(
              [
                { kind: 'email' as const, label: t('emptyAddEmail'), Icon: Mail },
                { kind: 'phone' as const, label: t('emptyAddPhone'), Icon: Smartphone },
                { kind: 'bank' as const, label: t('emptyAddBank'), Icon: CreditCard },
              ] as const
            ).map(({ kind, label, Icon }) => (
              <button
                key={kind}
                type="button"
                data-testid={`empty-add-${kind}`}
                onClick={() => triggerAddType(kind)}
                className="tactile-press group flex h-12 sm:h-auto sm:flex-col items-center justify-center gap-2 rounded-2xl border border-black/[0.08] bg-white/85 px-4 py-3 text-xs font-semibold text-[#111113] transition-all hover:-translate-y-0.5 hover:border-black/20 hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.04] dark:text-[#FAFAFA] dark:hover:border-white/20 dark:hover:bg-white/[0.08]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111113] text-white transition-transform group-hover:scale-105 dark:bg-[#FAFAFA] dark:text-[#09090B]">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="whitespace-nowrap">{label}</span>
              </button>
            ))}
          </div>

          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={resetDemoData}
              className="tactile-press inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-black/[0.045] px-5 text-xs font-medium text-[#52525B] transition-colors hover:bg-black/[0.08] hover:text-[#111113] dark:bg-white/[0.06] dark:text-[#A1A1AA] dark:hover:bg-white/[0.11] dark:hover:text-[#FAFAFA]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t('loadDemoData')}</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Compute 3D vertical Apple Wallet depth stack geometry
  const allBackgroundCards = identities.filter((c) => c.id !== activeIdentity.id);
  const displayedBackCards = (() => {
    if (isDesktop || allBackgroundCards.length <= 2) {
      return allBackgroundCards;
    }
    // On iPhone/mobile (< lg), keep at most 2 compact peeking lips (prev & next card) so 2–3+ App rows show above the fold!
    const prevIdx = (activeIndex - 1 + identities.length) % identities.length;
    const nextIdx = (activeIndex + 1) % identities.length;
    const picks: IdentityCard[] = [];
    if (identities[prevIdx] && identities[prevIdx].id !== activeIdentity.id) {
      picks.push(identities[prevIdx]);
    }
    if (
      identities[nextIdx] &&
      identities[nextIdx].id !== activeIdentity.id &&
      !picks.some((c) => c.id === identities[nextIdx].id)
    ) {
      picks.push(identities[nextIdx]);
    }
    return picks;
  })();

  const backCount = displayedBackCards.length;
  const peekStep = isDesktop
    ? backCount <= 3
      ? 48
      : backCount === 4
        ? 42
        : Math.max(28, Math.floor(180 / Math.max(1, backCount)))
    : 12;
  const activeCardHeight = isDesktop ? 208 : 168;
  const stackHeightPx = backCount * peekStep + activeCardHeight;
  const auraHex = resolveIdentityAuraHex(activeIdentity);
  const isBankActive = activeIdentity.type === 'bank';

  const globalSpendSummaryButton =
    activeGlobalTotals.length > 0 ? (
      <button
        type="button"
        onClick={() => onOpenSubOverview?.()}
        data-testid="global-spend-pill"
        title={t('subOverviewTitle')}
        className="group flex w-full items-center justify-between gap-2 rounded-2xl border border-black/[0.07] bg-white/65 px-3.5 py-2.5 text-left transition-colors hover:border-black/15 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:border-white/16 dark:hover:bg-white/[0.06]"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
          <span className="truncate text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
            {t('totalSpendSummary')}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1 font-mono text-xs font-semibold tabular-nums text-[#111113] dark:text-[#FAFAFA]">
          <span>
            {activeGlobalTotals.map((item, idx) => {
              const val =
                item.monthlyTotal > 0 ? item.monthlyTotal : item.lifetimeTotal;
              return (
                <span key={item.currency}>
                  {idx > 0 && ' + '}
                  {item.currency}{' '}
                  <AnimatedNumber
                    value={val}
                    decimals={Number.isInteger(val) ? 0 : 2}
                  />
                </span>
              );
            })}
            {activeGlobalTotals.some((item) => item.monthlyTotal > 0)
              ? language === 'zh'
                ? '/月'
                : '/mo'
              : ''}
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-[#71717A] transition-transform group-hover:translate-x-0.5 dark:text-[#8E8E98]" />
        </div>
      </button>
    ) : null;

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 pb-32 pt-2.5 sm:px-6 sm:pb-12 sm:pt-6">
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[336px_minmax(0,1fr)] xl:grid-cols-[352px_minmax(0,1fr)] lg:gap-8 xl:gap-10">
        {/* ======================== CENTER-LEFT: APPLE WALLET 3D VERTICAL STACK ======================== */}
        <section
          aria-label={t('walletTitle')}
          className="mx-auto w-full max-w-[344px] lg:mx-0 lg:max-w-none lg:sticky lg:top-20"
        >
          <div className="relative">
            {/* Soft Brand Ambient Aura behind Active Foreground Card */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 bottom-2 -z-10 h-44 rounded-full blur-3xl transition-colors duration-700 opacity-[0.14] dark:opacity-[0.22]"
              style={{ backgroundColor: auraHex }}
            />

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={[
                  ...displayedBackCards.map((c) => c.id),
                  activeIdentity.id,
                ]}
                strategy={verticalListSortingStrategy}
              >
                <div
                  key={isDesktop ? 'stack-desktop' : 'stack-mobile'}
                  data-testid="wallet-3d-stack"
                  className="relative w-full"
                  style={{ height: `${stackHeightPx}px` }}
                >
                  {/* Unselected Cards Stacked Upward with Progressive 3D Depth Scale (0.91–0.976) */}
                  {displayedBackCards.map((card, idx) => {
                    const depthFromFront = backCount - idx;
                    const scale = Math.max(
                      0.91,
                      Number((1 - depthFromFront * 0.024).toFixed(3)),
                    );
                    return (
                      <SortableStackedCard
                        key={card.id}
                        identity={card}
                        privacyMode={privacyMode}
                        isActive={false}
                        topPx={idx * peekStep}
                        scale={scale}
                        zIndex={idx + 1}
                        prefersReducedMotion={prefersReducedMotion}
                        onSelect={() => selectCard(card.id)}
                      />
                    );
                  })}

                  {/* Active Foreground Hero Card */}
                  <SortableStackedCard
                    key={activeIdentity.id}
                    identity={activeIdentity}
                    privacyMode={privacyMode}
                    isActive={true}
                    topPx={backCount * peekStep}
                    scale={1}
                    zIndex={30}
                    prefersReducedMotion={prefersReducedMotion}
                    onSelect={() => undefined}
                  />
                </div>
              </SortableContext>
            </DndContext>
          </div>

          {/* 1px Hairline 3-Cell Metric Strip (Bindings / Paid / 1-Click Copy or Edit) */}
          <div
            data-testid="card-metrics-bar"
            className="mt-2.5 sm:mt-3 grid grid-cols-3 divide-x divide-black/[0.07] overflow-hidden rounded-2xl border border-black/[0.07] bg-white/75 dark:divide-white/[0.08] dark:border-white/[0.08] dark:bg-[#111116]/75"
          >
            <div className="flex flex-col items-center justify-center px-2 py-1.5 sm:py-2">
              <span className="font-mono text-sm font-semibold tabular-nums text-[#111113] dark:text-[#FAFAFA]">
                {activeBindingLinks.length}
              </span>
              <span className="text-xs text-[#71717A] dark:text-[#8E8E98]">
                {t('metricBound')}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center px-2 py-1.5 sm:py-2">
              <span className="font-mono text-sm font-semibold tabular-nums text-[#111113] dark:text-[#FAFAFA]">
                {paidBindingsCount}
              </span>
              <span className="text-xs text-[#71717A] dark:text-[#8E8E98]">
                {t('metricPaid')}
              </span>
            </div>

            {!isBankActive && !privacyMode ? (
              <button
                type="button"
                onClick={() => void handleCopyIdentifier(activeIdentity)}
                className="flex flex-col items-center justify-center px-2 py-1.5 sm:py-2 text-[#111113] transition-colors hover:bg-black/[0.04] dark:text-[#FAFAFA] dark:hover:bg-white/[0.05]"
              >
                {copiedId === activeIdentity.id ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="mt-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      {t('copied')}
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-[#52525B] dark:text-[#A1A1AA]" />
                    <span className="mt-0.5 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                      {t('metricCopy')}
                    </span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onEditIdentity(activeIdentity)}
                className="flex flex-col items-center justify-center px-2 py-1.5 sm:py-2 text-[#111113] transition-colors hover:bg-black/[0.04] dark:text-[#FAFAFA] dark:hover:bg-white/[0.05]"
              >
                <Pencil className="h-4 w-4 text-[#52525B] dark:text-[#A1A1AA]" />
                <span className="mt-0.5 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                  {t('metricEdit')}
                </span>
              </button>
            )}
          </div>

          {/* Subtle Hardware Identifier & Quiet Card Controls (anchored to physical card, NOT duplicated in detail header) */}
          <div className="mt-2 flex items-center justify-between gap-2 px-1">
            <div className="flex min-w-0 items-center gap-1.5 text-xs text-[#71717A] dark:text-[#8E8E98]">
              <span className="truncate font-medium text-[#52525B] dark:text-[#A1A1AA]">
                {activeIdentity.label}
              </span>
              <span aria-hidden="true">·</span>
              <span
                data-testid="active-identity-identifier"
                className={`truncate font-mono ${
                  privacyMode ? 'privacy-masked-text' : ''
                }`}
              >
                <ScrambleText
                  text={formatIdentityIdentifier(
                    activeIdentity.identifier,
                    activeIdentity.type,
                    privacyMode,
                    { last4: activeIdentity.cardLast4, compact: true },
                  )}
                  triggerKey={privacyMode}
                />
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => onEditIdentity(activeIdentity)}
                aria-label={t('editCard')}
                title={t('editCard')}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#71717A] transition-colors hover:bg-black/[0.05] hover:text-[#111113] dark:text-[#8E8E98] dark:hover:bg-white/[0.07] dark:hover:text-[#FAFAFA]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => deleteIdentity(activeIdentity.id)}
                aria-label={t('deleteCard')}
                title={t('deleteCard')}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#71717A] transition-colors hover:bg-red-500/10 hover:text-red-600 dark:text-[#8E8E98] dark:hover:bg-red-500/15 dark:hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Bottom Quiet Total Subscriptions Summary (Desktop Left Column) */}
          {isDesktop && globalSpendSummaryButton && (
            <div className="mt-3">{globalSpendSummaryButton}</div>
          )}
        </section>

        {/* ======================== RIGHT: DE-PILLIFIED DETAIL CANVAS & GROUPED LIST ======================== */}
        <div className="min-w-0">
          <AnimatePresence mode="wait">
            <motion.section
              key={activeIdentity.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
              }
              className="space-y-3 sm:space-y-4"
            >
              {/* Clean Detail Header: Large Tabular Spend + Nearest Renewal + Primary/Secondary CTAs */}
              <div className="flex flex-col gap-2.5 sm:gap-3 border-b border-black/[0.07] pb-3 sm:pb-4 dark:border-white/[0.08] sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    {activeTotals.length > 0 ? (
                      <h2 className="font-mono text-2xl sm:text-[28px] font-semibold leading-tight tracking-tight tabular-nums text-[#111113] dark:text-[#FAFAFA]">
                        {activeTotals.map((sub, idx) => {
                          const val =
                            sub.monthlyTotal > 0 ? sub.monthlyTotal : sub.lifetimeTotal;
                          return (
                            <span key={sub.currency}>
                              {idx > 0 && (
                                <span className="mx-1.5 font-sans text-lg font-normal text-[#A1A1AA]">
                                  +
                                </span>
                              )}
                              <span>{sub.currency} </span>
                              <AnimatedNumber
                                value={val}
                                decimals={Number.isInteger(val) ? 0 : 2}
                              />
                              {sub.monthlyTotal > 0 && idx === activeTotals.length - 1 && (
                                <span className="ml-0.5 font-sans text-sm font-normal text-[#71717A] dark:text-[#8E8E98]">
                                  {language === 'zh' ? '/月' : '/mo'}
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </h2>
                    ) : (
                      <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#111113] dark:text-[#FAFAFA]">
                        {t('noSpendMonthly')}
                      </h2>
                    )}
                  </div>

                  {/* Single-Line Nearest Renewal Hint */}
                  <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-[#71717A] dark:text-[#8E8E98]">
                    {nearestRenewal ? (
                      <>
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            getRenewalTone(nearestRenewal.info.urgency).dot
                          }`}
                        />
                        <span className="truncate">
                          {t('nearestRenewalPrefix')}：{nearestRenewal.serviceName} ·{' '}
                          <span
                            className={`font-medium ${
                              getRenewalTone(nearestRenewal.info.urgency).text
                            }`}
                          >
                            {formatRenewalRelative(nearestRenewal.info, language)}
                          </span>
                          {' '}
                          ({language === 'zh'
                            ? `每月 ${nearestRenewal.info.renewalDay} 日`
                            : `Day ${nearestRenewal.info.renewalDay}`})
                        </span>
                      </>
                    ) : (
                      <span>
                        {isBankActive
                          ? t('bankBoundSubsCount', { count: activeBindingLinks.length })
                          : t('appsBoundCount', { count: activeBindingLinks.length })}
                        {' · '}
                        {t('noUpcomingRenewals')}
                      </span>
                    )}
                  </p>
                </div>

                {/* Primary + Secondary CTAs */}
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenQuickPick(activeIdentity.id)}
                    data-testid="quick-pick-btn"
                    className="tactile-press inline-flex h-9 flex-1 sm:flex-initial items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#111113] px-3.5 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>{t('quickPickAddApp')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenMigration(activeIdentity.id)}
                    data-testid="migration-btn"
                    className="tactile-press inline-flex h-9 flex-1 sm:flex-initial items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-black/[0.09] bg-white/80 px-3 text-xs font-medium text-[#111113] transition-colors hover:border-black/18 hover:bg-white dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-[#FAFAFA] dark:hover:border-white/20 dark:hover:bg-white/[0.08]"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 opacity-75" />
                    <span>
                      {isBankActive
                        ? language === 'zh'
                          ? '换卡迁移清单'
                          : 'Card Migration'
                        : t('migrationChecklist')}
                    </span>
                    {activeMigrationStats && activeMigrationStats.migrated > 0 && (
                      <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {activeMigrationStats.migrated}/{activeMigrationStats.total}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* 6px Rounded Segmented Spend Proportion Bar + Concise Legend */}
              {spendBreakdown.length > 0 && (
                <div
                  data-testid="spend-proportion-bar"
                  className="space-y-2"
                >
                  <div
                    role="img"
                    aria-label={t('spendBreakdownTitle')}
                    className="flex h-1.5 w-full gap-[2px] overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]"
                  >
                    {spendBreakdown.map((seg) => (
                      <div
                        key={seg.id}
                        title={`${seg.name}: ${seg.displayAmount} (${seg.percent}%)`}
                        style={{
                          width: `${Math.max(3, seg.rawPercent)}%`,
                          backgroundColor: seg.color,
                        }}
                        className="h-full first:rounded-l-full last:rounded-r-full transition-[width] duration-300"
                      />
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    {spendBreakdown.map((seg) => (
                      <span
                        key={seg.id}
                        className="inline-flex items-center gap-1.5 text-[#52525B] dark:text-[#A1A1AA]"
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: seg.color }}
                        />
                        <span className="font-medium text-[#111113] dark:text-[#FAFAFA]">
                          {seg.name}
                        </span>
                        <span className="font-mono tabular-nums">
                          {seg.displayAmount}
                        </span>
                        <span className="font-mono tabular-nums text-[#71717A] dark:text-[#8E8E98]">
                          {seg.percent}%
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Quiet Section Header + Minimal Text Filter */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-semibold tracking-wide text-[#52525B] uppercase dark:text-[#A1A1AA]">
                    {isBankActive ? t('bankBoundSubsSection') : t('boundAppsSection')}
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#8E8E98]">
                    {filteredBindingLinks.length}
                  </span>
                </div>

                {!isBankActive && paidBindingsCount > 0 && (
                  <div className="flex items-center gap-3 text-xs">
                    {(
                      [
                        { id: 'all', label: `${t('filterAll')} (${activeBindingLinks.length})` },
                        { id: 'paid', label: `${t('filterPaidOnly')} (${paidBindingsCount})` },
                      ] as const
                    ).map(({ id, label }) => {
                      const active = filterMode === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setFilterMode(id)}
                          className={`pb-0.5 font-medium transition-colors ${
                            active
                              ? 'border-b-[1.5px] border-[#111113] text-[#111113] dark:border-[#FAFAFA] dark:text-[#FAFAFA]'
                              : 'text-[#71717A] hover:text-[#111113] dark:text-[#8E8E98] dark:hover:text-[#FAFAFA]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Apple Grouped List (1px Hairline Dividers, Zero Colored Capsules, Expandable Micro-Drawer) */}
              {filteredBindingLinks.length === 0 ? (
                <div className="rounded-2xl border border-black/[0.07] bg-white/75 px-6 py-10 text-center dark:border-white/[0.08] dark:bg-[#111116]/75">
                  <p className="text-sm font-semibold text-[#111113] dark:text-[#FAFAFA]">
                    {isBankActive
                      ? t('bankEmptyBindingsTitle')
                      : filterMode === 'paid'
                        ? t('noPaidSubs')
                        : t('emptyBindingsTitle')}
                  </p>
                  <p className="mx-auto mt-1.5 max-w-md text-xs text-[#52525B] dark:text-[#A1A1AA]">
                    {isBankActive
                      ? t('bankEmptyBindingsDesc')
                      : t('emptyBindingsDesc')}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenQuickPick(activeIdentity.id)}
                    className="mt-4 inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#111113] px-4 text-xs font-medium text-white transition-colors hover:bg-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t('quickPickAddApp')}</span>
                  </button>
                </div>
              ) : (
                <div
                  data-testid="apple-grouped-list"
                  className="overflow-hidden rounded-2xl border border-black/[0.08] bg-white/85 divide-y divide-black/[0.06] shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-white/[0.09] dark:bg-[#111116]/85 dark:divide-white/[0.07]"
                >
                  {filteredBindingLinks.map(({ binding }) => {
                    const catalog = getServiceById(
                      binding.serviceId,
                      binding.serviceName,
                      binding.serviceDomain,
                    );
                    const displayName =
                      language === 'zh'
                        ? catalog.nameZh || binding.serviceName
                        : catalog.name || binding.serviceName;
                    const originIdentity = identityById.get(binding.identityId);
                    const billingBankCard = binding.subscription?.paymentCardId
                      ? identityById.get(binding.subscription.paymentCardId)
                      : undefined;
                    const sub = binding.subscription;
                    const renewalInfo =
                      sub?.isPaid && sub.cycle !== 'lifetime'
                        ? getRenewalCountdown(sub.renewalDay)
                        : null;
                    const renewalTone = renewalInfo
                      ? getRenewalTone(renewalInfo.urgency)
                      : null;
                    const maskedAccount = formatAccountName(
                      binding.accountName,
                      privacyMode,
                    );
                    const isExpanded = expandedBindingId === binding.id;
                    const isHighlighted = highlightedBindingId === binding.id;
                    const isCopied = copiedBindingId === binding.id;

                    // Quiet single-line metadata: Auth · Linked Card · Renewal Day
                    const metaSegments: string[] = [
                      getAuthMethodLabel(language, binding.authMethod),
                    ];
                    if (isBankActive && originIdentity) {
                      metaSegments.push(originIdentity.label);
                    } else if (!isBankActive && billingBankCard) {
                      const shortBankId = formatIdentityIdentifier(
                        billingBankCard.identifier,
                        'bank',
                        privacyMode,
                        { last4: billingBankCard.cardLast4, compact: true },
                      );
                      metaSegments.push(
                        `${billingBankCard.bankName || billingBankCard.label} ${shortBankId}`,
                      );
                    }
                    if (renewalInfo) {
                      metaSegments.push(
                        language === 'zh'
                          ? `每月 ${renewalInfo.renewalDay} 日`
                          : `Day ${renewalInfo.renewalDay}`,
                      );
                    } else if (sub?.isPaid && sub.cycle === 'lifetime') {
                      metaSegments.push(language === 'zh' ? '买断' : 'Lifetime');
                    }

                    const rightPriceDisplay =
                      sub?.isPaid && typeof sub.price === 'number' && sub.price > 0
                        ? `${sub.currency ?? 'MYR'} ${formatPriceAmount(sub.price)}${getBillingCycleLabel(
                            language,
                            sub.cycle ?? 'monthly',
                            true,
                          )}`
                        : sub?.isPaid
                          ? sub.planName || t('paidBadge')
                          : null;

                    return (
                      <div
                        key={binding.id}
                        data-binding-id={binding.id}
                        className={`transition-colors ${
                          isHighlighted
                            ? 'bg-black/[0.04] dark:bg-white/[0.06]'
                            : ''
                        }`}
                      >
                        {/* Clean Grouped List Row */}
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          data-testid={`binding-row-${binding.id}`}
                          onClick={() =>
                            setExpandedBindingId((prev) =>
                              prev === binding.id ? null : binding.id,
                            )
                          }
                          className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
                        >
                          <ServiceBadge
                            service={catalog}
                            serviceId={binding.serviceId}
                            serviceName={binding.serviceName}
                            serviceDomain={binding.serviceDomain}
                            size="sm"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-[14px] font-semibold tracking-tight text-[#111113] dark:text-[#FAFAFA]">
                                {displayName}
                              </span>
                              {renewalInfo?.urgency === 'urgent' && (
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500"
                                  title={formatRenewalRelative(renewalInfo, language)}
                                />
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs text-[#71717A] dark:text-[#8E8E98]">
                              {metaSegments.join(' · ')}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {rightPriceDisplay ? (
                              <span className="font-mono text-[13px] font-semibold tabular-nums text-[#111113] dark:text-[#FAFAFA]">
                                {rightPriceDisplay}
                              </span>
                            ) : (
                              <span className="text-xs text-[#71717A] dark:text-[#8E8E98]">
                                {t('freeLabel')}
                              </span>
                            )}
                            <ChevronDown
                              className={`h-4 w-4 text-[#A1A1AA] transition-transform duration-200 ${
                                isExpanded ? 'rotate-180 text-[#111113] dark:text-[#FAFAFA]' : ''
                              }`}
                            />
                          </div>
                        </button>

                        {/* Smooth Expandable In-Place Micro-Drawer */}
                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              key={`drawer-${binding.id}`}
                              data-testid={`binding-drawer-${binding.id}`}
                              initial={
                                prefersReducedMotion
                                  ? false
                                  : { height: 0, opacity: 0 }
                              }
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={
                                prefersReducedMotion
                                  ? { opacity: 0 }
                                  : { height: 0, opacity: 0 }
                              }
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : { duration: 0.19, ease: [0.22, 1, 0.36, 1] }
                              }
                              className="overflow-hidden border-t border-black/[0.05] bg-black/[0.018] dark:border-white/[0.06] dark:bg-white/[0.025]"
                            >
                              <div className="space-y-3 px-4 py-3.5 pl-4 sm:pl-[62px]">
                                {/* 1. Clickable Dual-Link Path (Origin Identity -> Auth -> Billing Card) */}
                                <div className="space-y-1.5">
                                  <span className="block text-xs font-medium text-[#71717A] dark:text-[#8E8E98]">
                                    {t('dualLinkPathLabel')}
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                    {originIdentity && (
                                      <button
                                        type="button"
                                        data-testid={`origin-jump-${binding.id}`}
                                        disabled={originIdentity.id === activeIdentity.id}
                                        onClick={() => selectCard(originIdentity.id)}
                                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-medium transition-colors ${
                                          originIdentity.id === activeIdentity.id
                                            ? 'border-black/[0.08] bg-white/80 text-[#111113] dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#FAFAFA]'
                                            : 'border-black/[0.1] bg-white text-[#111113] hover:border-black/25 dark:border-white/[0.12] dark:bg-white/[0.07] dark:text-[#FAFAFA] dark:hover:border-white/28'
                                        }`}
                                      >
                                        <IdentityLogoBadge identity={originIdentity} size="micro" />
                                        <span className="max-w-[140px] truncate">
                                          {originIdentity.label}
                                        </span>
                                        {originIdentity.id !== activeIdentity.id && (
                                          <ArrowUpRight className="h-3 w-3 opacity-65" />
                                        )}
                                      </button>
                                    )}

                                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" />

                                    <span className="rounded-lg border border-black/[0.07] bg-black/[0.03] px-2 py-1 font-medium text-[#52525B] dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-[#A1A1AA]">
                                      {getAuthMethodLabel(language, binding.authMethod)}
                                    </span>

                                    {billingBankCard && (
                                      <>
                                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" />
                                        <button
                                          type="button"
                                          data-testid={`billing-jump-${binding.id}`}
                                          disabled={billingBankCard.id === activeIdentity.id}
                                          onClick={() => selectCard(billingBankCard.id)}
                                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-medium transition-colors ${
                                            billingBankCard.id === activeIdentity.id
                                              ? 'border-black/[0.08] bg-white/80 text-[#111113] dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#FAFAFA]'
                                              : 'border-amber-500/30 bg-amber-500/[0.07] text-amber-900 hover:bg-amber-500/[0.14] dark:border-amber-400/30 dark:bg-amber-400/[0.1] dark:text-amber-200 dark:hover:bg-amber-400/[0.18]'
                                          }`}
                                        >
                                          <IdentityLogoBadge identity={billingBankCard} size="micro" />
                                          <span className="max-w-[140px] truncate">
                                            {billingBankCard.bankName || billingBankCard.label}
                                          </span>
                                          <span className="font-mono text-xs opacity-75">
                                            {formatIdentityIdentifier(
                                              billingBankCard.identifier,
                                              'bank',
                                              privacyMode,
                                              { last4: billingBankCard.cardLast4, compact: true },
                                            )}
                                          </span>
                                          {billingBankCard.id !== activeIdentity.id && (
                                            <ArrowUpRight className="h-3 w-3 opacity-65" />
                                          )}
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>

                                {/* 2. Monthly Renewal Cycle Progress Bar */}
                                {renewalInfo && renewalTone && (
                                  <div className="space-y-1.5">
                                    <div className="flex items-center justify-between gap-2 text-xs">
                                      <span className="text-[#71717A] dark:text-[#8E8E98]">
                                        {t('renewalProgressLabel')}
                                      </span>
                                      <span className={`font-medium ${renewalTone.text}`}>
                                        {formatRenewalRelative(renewalInfo, language)} ·{' '}
                                        {language === 'zh'
                                          ? `每月 ${renewalInfo.renewalDay} 日`
                                          : `Day ${renewalInfo.renewalDay}`}
                                      </span>
                                    </div>
                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.08]">
                                      <div
                                        className={`h-full rounded-full transition-[width] duration-300 ${renewalTone.bar}`}
                                        style={{
                                          width: `${Math.max(
                                            6,
                                            Math.round(renewalInfo.cycleProgress * 100),
                                          )}%`,
                                        }}
                                      />
                                    </div>
                                  </div>
                                )}

                                {/* 3. Account Handle & Note */}
                                {(maskedAccount || binding.note) && (
                                  <div className="space-y-1 text-xs">
                                    {maskedAccount && (
                                      <div className="flex items-center gap-1.5 text-[#52525B] dark:text-[#A1A1AA]">
                                        <User className="h-3.5 w-3.5 shrink-0 opacity-65" />
                                        <span>{t('accountLabel')}:</span>
                                        <span
                                          data-testid="binding-account-name"
                                          className={`truncate font-mono font-medium text-[#111113] dark:text-[#FAFAFA] ${
                                            privacyMode ? 'privacy-masked-text' : ''
                                          }`}
                                        >
                                          <ScrambleText
                                            text={maskedAccount}
                                            triggerKey={privacyMode}
                                          />
                                        </span>
                                      </div>
                                    )}
                                    {binding.note && (
                                      <p className="leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                                        {binding.note}
                                      </p>
                                    )}
                                  </div>
                                )}

                                {/* 4. Quiet Inline Actions */}
                                <div className="flex flex-wrap items-center gap-2 border-t border-black/[0.05] pt-2.5 dark:border-white/[0.06]">
                                  {!privacyMode && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleCopyBinding(
                                          binding,
                                          originIdentity?.identifier ??
                                            activeIdentity.identifier,
                                        )
                                      }
                                      className="inline-flex h-7.5 items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-2.5 text-xs font-medium text-[#52525B] transition-colors hover:border-black/18 hover:text-[#111113] dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-[#A1A1AA] dark:hover:border-white/20 dark:hover:text-[#FAFAFA]"
                                    >
                                      {isCopied ? (
                                        <>
                                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                          <span className="text-emerald-600 dark:text-emerald-400">
                                            {t('copied')}
                                          </span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="h-3.5 w-3.5" />
                                          <span>{t('copyAccount')}</span>
                                        </>
                                      )}
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => onEditBinding(binding)}
                                    className="inline-flex h-7.5 items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-2.5 text-xs font-medium text-[#52525B] transition-colors hover:border-black/18 hover:text-[#111113] dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-[#A1A1AA] dark:hover:border-white/20 dark:hover:text-[#FAFAFA]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                    <span>{t('editBinding')}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => deleteBinding(binding.id)}
                                    className="ml-auto inline-flex h-7.5 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#71717A] transition-colors hover:bg-red-500/10 hover:text-red-600 dark:text-[#8E8E98] dark:hover:bg-red-500/15 dark:hover:text-red-400"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>{t('deleteBinding')}</span>
                                  </button>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Bottom Quiet Total Subscriptions Summary (Mobile Only — keeps iPhone above-the-fold focused on App rows) */}
              {!isDesktop && globalSpendSummaryButton && (
                <div className="pt-1">{globalSpendSummaryButton}</div>
              )}
            </motion.section>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
