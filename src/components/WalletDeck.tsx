import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  CreditCard,
  EyeOff,
  Mail,
  MoreHorizontal,
  Pencil,
  Plus,
  ReceiptText,
  Shuffle,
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
import { OpticalFocusRuler, SplitFlapValue } from './MicroMechanical';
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

const SPEND_SEGMENT_CLASSES = [
  'bg-[#18181B] dark:bg-[#E4E4E7]',
  'bg-[#71717A] dark:bg-[#71717A]',
  'bg-[#A1A1AA] dark:bg-[#52525B]',
  'bg-[#D4D4D8] dark:bg-[#3F3F46]',
  'bg-[#E4E4E7] dark:bg-[#27272A]',
] as const;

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
        text: 'text-rose-600/90 dark:text-rose-300/90',
        bar: 'bg-rose-500/80 dark:bg-rose-400/80',
        dot: 'bg-rose-500/80',
      };
    case 'soon':
      return {
        text: 'text-[#3F3F46] dark:text-[#D4D4D8]',
        bar: 'bg-zinc-500 dark:bg-zinc-400',
        dot: 'bg-amber-400/75',
      };
    default:
      return {
        text: 'text-[#71717A] dark:text-[#8E8E98]',
        bar: 'bg-zinc-400/75 dark:bg-zinc-500/75',
        dot: 'bg-zinc-400 dark:bg-zinc-500',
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
  isShuffling?: boolean;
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
  isShuffling = false,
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
        zIndex: isDragging ? 50 : isShuffling ? 42 : zIndex,
        transform: dndTransform
          ? `${dndTransform} scale(${scale})`
          : `scale(${scale})`,
        transformOrigin: 'top center',
        transition: isDragging
          ? transition
          : prefersReducedMotion
            ? 'none'
            : 'top 280ms cubic-bezier(0.22, 1, 0.36, 1), transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className="absolute inset-x-0"
    >
      <div
        className={`${isShuffling && !prefersReducedMotion ? 'identideck-card-shuffle-arc ' : ''}${
          isActive
            ? 'shadow-[0_18px_42px_-16px_rgba(0,0,0,0.34)] dark:shadow-[0_24px_54px_-16px_rgba(0,0,0,0.88)] rounded-[20px] sm:rounded-[22px]'
            : `cursor-pointer rounded-[20px] sm:rounded-[22px] shadow-[0_8px_22px_-10px_rgba(0,0,0,0.22)] dark:shadow-[0_10px_28px_-10px_rgba(0,0,0,0.75)] brightness-[0.9] saturate-[0.55] dark:brightness-[0.7] hover:brightness-100 hover:saturate-100 dark:hover:brightness-100 ${
                prefersReducedMotion
                  ? ''
                  : 'transition-[transform,filter] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2.5'
              }`
        }`}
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
  const [hoveredSpendId, setHoveredSpendId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedBindingId, setCopiedBindingId] = useState<string | null>(null);
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);
  const [shufflingCardId, setShufflingCardId] = useState<string | null>(null);
  const shuffleTimerRef = useRef<number | null>(null);
  const mobileMoreRef = useRef<HTMLDivElement | null>(null);
  const ribbonChipRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const didRibbonMountRef = useRef(false);
  const mobileCarouselRef = useRef<HTMLDivElement | null>(null);
  const mobileSlideRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const didCarouselMountRef = useRef(false);
  const carouselScrollTimerRef = useRef<number | null>(null);
  const suppressCarouselSyncUntilRef = useRef<number>(0);

  // GPU Scroll Parallax (transform-only, strictly static 0 when prefers-reduced-motion is active)
  const { scrollY } = useScroll();
  const rawAuraParallaxY = useTransform(scrollY, [0, 420], [0, -32]);
  const rawBackdropParallaxY = useTransform(scrollY, [0, 420], [0, 14]);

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
      toneClass: SPEND_SEGMENT_CLASSES[idx % SPEND_SEGMENT_CLASSES.length],
      percent: Math.max(2, Math.round((item.weightMyr / totalWeight) * 100)),
      rawPercent: (item.weightMyr / totalWeight) * 100,
    }));
  }, [activeBindingLinks, language]);

  const handleStepCard = useCallback(
    (dir: -1 | 1) => {
      if (identities.length <= 1) return;
      const departingId = identities[activeIndex]?.id ?? null;
      const nextIdx = (activeIndex + dir + identities.length) % identities.length;
      if (isDesktop && !prefersReducedMotion && departingId) {
        if (shuffleTimerRef.current !== null) {
          window.clearTimeout(shuffleTimerRef.current);
        }
        setShufflingCardId(departingId);
        selectCard(identities[nextIdx].id);
        shuffleTimerRef.current = window.setTimeout(() => {
          setShufflingCardId(null);
          shuffleTimerRef.current = null;
        }, 370);
        return;
      }
      selectCard(identities[nextIdx].id);
    },
    [identities, activeIndex, isDesktop, prefersReducedMotion, selectCard],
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

  // Reset filter, hover highlight, more popover & expanded row when switching cards
  useEffect(() => {
    setFilterMode('all');
    setExpandedBindingId(null);
    setHoveredSpendId(null);
    setIsMobileMoreOpen(false);
  }, [activeIdentity?.id]);

  // Close mobile "More" action popover on outside click or Escape
  useEffect(() => {
    if (!isMobileMoreOpen) return;
    const handlePointerDown = (ev: MouseEvent) => {
      if (
        mobileMoreRef.current &&
        !mobileMoreRef.current.contains(ev.target as Node)
      ) {
        setIsMobileMoreOpen(false);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setIsMobileMoreOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileMoreOpen]);

  // Keep the active mobile card chip scrolled into view on card switches (after initial mount)
  useEffect(() => {
    if (isDesktop || !activeIdentity) return;
    if (!didRibbonMountRef.current) {
      didRibbonMountRef.current = true;
      return;
    }
    const chipEl = ribbonChipRefs.current.get(activeIdentity.id);
    if (chipEl && typeof chipEl.scrollIntoView === 'function') {
      chipEl.scrollIntoView({
        inline: 'nearest',
        block: 'nearest',
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    }
  }, [activeIdentity?.id, isDesktop, prefersReducedMotion]);

  // Keep the native mobile horizontal scroll-snap carousel synced when activeIdentity changes
  useEffect(() => {
    if (isDesktop || !activeIdentity) return;
    const container = mobileCarouselRef.current;
    const slide = mobileSlideRefs.current.get(activeIdentity.id);
    if (!container || !slide) return;

    const targetLeft = Math.max(
      0,
      slide.offsetLeft - (container.clientWidth - slide.offsetWidth) / 2,
    );
    const isInitialMount = !didCarouselMountRef.current;
    didCarouselMountRef.current = true;

    if (Math.abs(container.scrollLeft - targetLeft) < 4) return;

    suppressCarouselSyncUntilRef.current = Date.now() + (isInitialMount ? 160 : 420);
    container.scrollTo({
      left: targetLeft,
      behavior: isInitialMount || prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [activeIdentity?.id, isDesktop, prefersReducedMotion]);

  // Clear pending timers on unmount
  useEffect(() => {
    return () => {
      if (carouselScrollTimerRef.current !== null) {
        window.clearTimeout(carouselScrollTimerRef.current);
      }
      if (shuffleTimerRef.current !== null) {
        window.clearTimeout(shuffleTimerRef.current);
      }
    };
  }, []);

  // Debounced center-card detection for the mobile horizontal scroll-snap card carousel
  const handleMobileCarouselScroll = useCallback(() => {
    if (isDesktop) return;
    if (Date.now() < suppressCarouselSyncUntilRef.current) return;
    if (carouselScrollTimerRef.current !== null) {
      window.clearTimeout(carouselScrollTimerRef.current);
    }
    carouselScrollTimerRef.current = window.setTimeout(() => {
      carouselScrollTimerRef.current = null;
      if (Date.now() < suppressCarouselSyncUntilRef.current) return;
      const container = mobileCarouselRef.current;
      if (!container) return;

      const centerX = container.scrollLeft + container.clientWidth / 2;
      let closestId: string | null = null;
      let minDist = Infinity;

      for (const card of identities) {
        const slide = mobileSlideRefs.current.get(card.id);
        if (!slide) continue;
        const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
        const dist = Math.abs(slideCenter - centerX);
        if (dist < minDist) {
          minDist = dist;
          closestId = card.id;
        }
      }

      if (closestId && closestId !== activeIdentity?.id) {
        selectCard(closestId);
      }
    }, 95);
  }, [isDesktop, identities, activeIdentity?.id, selectCard]);

  // Interactive spend bar click -> expand matching App row & scroll into view
  const handleFocusSpendBinding = useCallback((bindingId: string) => {
    setFilterMode('all');
    setExpandedBindingId((prev) => (prev === bindingId ? null : bindingId));
    window.requestAnimationFrame(() => {
      const escaped =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(bindingId)
          : bindingId.replace(/"/g, '\\"');
      const el = document.querySelector(`[data-binding-id="${escaped}"]`);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }, []);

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

  // Compute 3D vertical Apple Wallet depth stack geometry (Desktop >= lg)
  const displayedBackCards = identities.filter((c) => c.id !== activeIdentity.id);
  const backCount = displayedBackCards.length;
  const peekStep =
    backCount <= 3
      ? 48
      : backCount === 4
        ? 42
        : Math.max(28, Math.floor(180 / Math.max(1, backCount)));
  const stackHeightPx = backCount * peekStep + 208;
  const auraHex = resolveIdentityAuraHex(activeIdentity);
  const isBankActive = activeIdentity.type === 'bank';

  const globalSpendSummaryButton =
    activeGlobalTotals.length > 0 ? (
      <button
        type="button"
        onClick={() => onOpenSubOverview?.()}
        data-testid="global-spend-pill"
        title={t('subOverviewTitle')}
        className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-black/[0.07] bg-white/65 px-3.5 py-2.5 text-left transition-colors hover:border-black/15 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:border-white/16 dark:hover:bg-white/[0.06]"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#18181B]/65 dark:bg-[#FAFAFA]/55" />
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
    <div className="mx-auto w-full max-w-[1120px] overflow-x-clip px-4 pb-32 pt-2 sm:px-6 sm:pb-12 sm:pt-6">
      {/* ======================== MOBILE (< lg): REAL-LOGO 1-TAP CARD SWITCHER RIBBON ======================== */}
      {!isDesktop && (
        <div
          data-testid="mobile-card-ribbon"
          className="mb-2.5 flex items-center gap-1.5"
        >
          <div
            role="tablist"
            aria-label={t('walletTitle')}
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5"
          >
            {identities.map((card) => {
              const isSelected = card.id === activeIdentity.id;
              const chipLabel =
                card.type === 'bank' ? card.bankName || card.label : card.label;
              const bankLast4 =
                card.type === 'bank' && card.cardLast4
                  ? privacyMode
                    ? '••••'
                    : card.cardLast4
                  : null;
              return (
                <button
                  key={card.id}
                  ref={(el) => {
                    if (el) ribbonChipRefs.current.set(card.id, el);
                    else ribbonChipRefs.current.delete(card.id);
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`mobile-ribbon-card-${card.id}`}
                  onClick={() => selectCard(card.id)}
                  className={`tactile-press inline-flex h-8.5 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full pl-1.5 pr-3 text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-[#111113] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] dark:bg-white/[0.14] dark:text-[#FAFAFA] dark:ring-1 dark:ring-inset dark:ring-white/[0.18] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                      : 'border border-black/[0.08] bg-white/85 text-[#3F3F46] hover:border-black/16 hover:text-[#111113] dark:border-white/[0.08] dark:bg-white/[0.035] dark:text-[#A1A1AA] dark:hover:border-white/16 dark:hover:text-[#FAFAFA]'
                  }`}
                >
                  <IdentityLogoBadge identity={card} size="micro" />
                  <span className="max-w-[176px] truncate">{chipLabel}</span>
                  {bankLast4 && (
                    <span className="font-mono text-xs opacity-70">
                      {bankLast4}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onAddIdentity}
            aria-label={t('addIdentityCard')}
            title={t('addIdentityCard')}
            data-testid="mobile-ribbon-add-btn"
            className="tactile-press inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full border border-dashed border-black/20 bg-white/80 text-[#52525B] transition-colors hover:border-black/35 hover:text-[#111113] dark:border-white/20 dark:bg-white/[0.05] dark:text-[#A1A1AA] dark:hover:border-white/35 dark:hover:text-[#FAFAFA]"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-2.5 lg:grid-cols-[336px_minmax(0,1fr)] xl:grid-cols-[352px_minmax(0,1fr)] lg:gap-8 xl:gap-10">
        {/* ======================== CENTER-LEFT: DESKTOP 3D VERTICAL STACK / MOBILE HORIZONTAL SNAP CAROUSEL ======================== */}
        <section
          aria-label={t('walletTitle')}
          className="w-full min-w-0 lg:sticky lg:top-20"
        >
          {isDesktop ? (
            <div className="relative">
              {/* Secondary Differential Parallax Depth Backdrop (Desktop 60fps optical depth) */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-x-3 -top-3 bottom-4 -z-20 rounded-[32px] opacity-[0.06] blur-2xl dark:opacity-[0.11]"
                style={{
                  background: `radial-gradient(circle at 50% 35%, ${auraHex}, transparent 72%)`,
                  y: prefersReducedMotion ? 0 : rawBackdropParallaxY,
                }}
              />

              {/* Primary Brand Ambient Aura Glow w/ GPU Scroll Parallax */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 bottom-2 -z-10 h-44 rounded-full blur-3xl transition-colors duration-700 opacity-[0.14] dark:opacity-[0.22]"
                style={{
                  backgroundColor: auraHex,
                  y: prefersReducedMotion ? 0 : rawAuraParallaxY,
                }}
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
                    key="stack-desktop"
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
                          isShuffling={card.id === shufflingCardId}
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
                      isShuffling={activeIdentity.id === shufflingCardId}
                      topPx={backCount * peekStep}
                      scale={1}
                      zIndex={30}
                      prefersReducedMotion={prefersReducedMotion}
                      onSelect={() => undefined}
                    />
                  </div>
                </SortableContext>
              </DndContext>

              {/* Leica / Apple Camera Optical Focus Ruler + 3D Infinite Shuffle Trigger (Desktop) */}
              {identities.length > 1 && (
                <div className="mt-2.5 flex items-center justify-between gap-2 px-1">
                  <OpticalFocusRuler
                    count={identities.length}
                    activeIndex={activeIndex}
                    onSelectIndex={(idx) => {
                      const target = identities[idx];
                      if (target) selectCard(target.id);
                    }}
                    ariaLabel={
                      language === 'zh' ? '光学焦距切卡刻度尺' : 'Optical card focus ruler'
                    }
                  />
                  <button
                    type="button"
                    data-testid="deck-shuffle-next-btn"
                    onClick={() => handleStepCard(1)}
                    title={language === 'zh' ? '3D 洗牌切至下一张卡片 (↓ / →)' : 'Shuffle to next card'}
                    className="tactile-press inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-black/[0.07] bg-white/75 px-2.5 text-xs font-medium text-[#52525B] transition-colors hover:border-black/15 hover:text-[#111113] dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-[#A1A1AA] dark:hover:border-white/16 dark:hover:text-[#FAFAFA]"
                  >
                    <Shuffle className="h-3 w-3 opacity-80" />
                    <span>{language === 'zh' ? '切卡' : 'Next'}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* MOBILE (< lg): Native 1:1 Horizontal Scroll-Snap Physical Card Carousel + Leica Optical Ruler */
            <div className="relative -mx-4 sm:-mx-6">
              {/* Soft Brand Ambient Aura Glow w/ GPU Scroll Parallax */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-10 bottom-1 -z-10 h-36 rounded-full blur-3xl transition-colors duration-700 opacity-[0.16] dark:opacity-[0.24]"
                style={{
                  backgroundColor: auraHex,
                  y: prefersReducedMotion ? 0 : rawAuraParallaxY,
                }}
              />

              <div
                ref={mobileCarouselRef}
                data-testid="mobile-card-snap-carousel"
                onScroll={handleMobileCarouselScroll}
                className="no-scrollbar relative flex w-full snap-x snap-mandatory items-center gap-3 overflow-x-auto px-[max(1rem,calc(50%-148px))] -mt-4 pt-5 pb-9 -mb-8 [mask-image:linear-gradient(to_bottom,transparent,#000_16px,#000_calc(100%-40px),transparent)] sm:px-[max(1rem,calc(50%-168px))]"
              >
                {identities.map((card) => {
                  const isSelected = card.id === activeIdentity.id;
                  return (
                    <div
                      key={card.id}
                      ref={(el) => {
                        if (el) mobileSlideRefs.current.set(card.id, el);
                        else mobileSlideRefs.current.delete(card.id);
                      }}
                      data-testid={`mobile-snap-slide-${card.id}`}
                      className={`w-[296px] shrink-0 snap-center rounded-[20px] sm:w-[336px] ${
                        prefersReducedMotion
                          ? ''
                          : 'transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]'
                      } ${
                        isSelected
                          ? 'scale-100 opacity-100 shadow-[0_16px_38px_-14px_rgba(0,0,0,0.34)] dark:shadow-[0_22px_48px_-14px_rgba(0,0,0,0.86)]'
                          : 'scale-[0.955] opacity-80'
                      }`}
                    >
                      <IdentityCardVisual
                        identity={card}
                        privacyMode={privacyMode}
                        isActive={isSelected}
                        onClick={isSelected ? undefined : () => selectCard(card.id)}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Leica / Apple Camera Optical Focus Ruler Indicator */}
              {identities.length > 1 && (
                <OpticalFocusRuler
                  count={identities.length}
                  activeIndex={activeIndex}
                  onSelectIndex={(idx) => {
                    const target = identities[idx];
                    if (target) selectCard(target.id);
                  }}
                  ariaLabel={
                    language === 'zh' ? '光学焦距切卡刻度尺' : 'Optical card focus ruler'
                  }
                  className="mt-0.5 px-4"
                />
              )}
            </div>
          )}

          {/* DESKTOP ONLY: 1px Hairline 3-Cell Metric Strip + Hardware Identifier & Quiet Controls */}
          {isDesktop && (
            <>
              <div
                data-testid="card-metrics-bar"
                className="mt-3 grid grid-cols-3 divide-x divide-black/[0.07] overflow-hidden rounded-2xl border border-black/[0.07] bg-white/75 dark:divide-white/[0.08] dark:border-white/[0.08] dark:bg-[#111116]/75"
              >
                <div className="flex flex-col items-center justify-center px-2 py-2">
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#111113] dark:text-[#FAFAFA]">
                    {activeBindingLinks.length}
                  </span>
                  <span className="text-xs text-[#71717A] dark:text-[#8E8E98]">
                    {t('metricBound')}
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center px-2 py-2">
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
                    className="flex flex-col items-center justify-center px-2 py-2 text-[#111113] transition-colors hover:bg-black/[0.04] dark:text-[#FAFAFA] dark:hover:bg-white/[0.05]"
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
                    className="flex flex-col items-center justify-center px-2 py-2 text-[#111113] transition-colors hover:bg-black/[0.04] dark:text-[#FAFAFA] dark:hover:bg-white/[0.05]"
                  >
                    <Pencil className="h-4 w-4 text-[#52525B] dark:text-[#A1A1AA]" />
                    <span className="mt-0.5 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                      {t('metricEdit')}
                    </span>
                  </button>
                )}
              </div>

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
              {globalSpendSummaryButton && (
                <div className="mt-3">{globalSpendSummaryButton}</div>
              )}
            </>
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
              {/* Detail Header: Desktop Split Header vs Native Mobile Revolut / Apple Pay Action Hub */}
              {isDesktop ? (
                <div className="flex flex-col gap-3 border-b border-black/[0.07] pb-4 dark:border-white/[0.08] xl:flex-row xl:items-end xl:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      {activeTotals.length > 0 ? (
                        <h2 className="font-mono text-2xl sm:text-[28px] font-semibold leading-tight tracking-tight tabular-nums text-[#111113] dark:text-[#FAFAFA]">
                          {activeTotals.map((sub, idx) => {
                            const val =
                              sub.monthlyTotal > 0 ? sub.monthlyTotal : sub.lifetimeTotal;
                            return (
                              <span key={sub.currency} className="whitespace-nowrap">
                                {idx > 0 && (
                                  <span className="mx-1.5 font-sans text-lg font-normal text-[#A1A1AA]">
                                    +
                                  </span>
                                )}
                                <span>{sub.currency} </span>
                                <SplitFlapValue
                                  text={
                                    Number.isInteger(val)
                                      ? val.toString()
                                      : val.toFixed(2)
                                  }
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

                  {/* Primary + Secondary CTAs (Desktop) */}
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenQuickPick(activeIdentity.id)}
                      data-testid="quick-pick-btn"
                      className="tactile-press inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#111113] px-3.5 text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-colors hover:bg-[#27272A] dark:border dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-[#FAFAFA] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] dark:hover:border-white/[0.22] dark:hover:bg-white/[0.18]"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" />
                      <span>{t('quickPickAddApp')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenMigration(activeIdentity.id)}
                      data-testid="migration-btn"
                      className="tactile-press inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-black/[0.09] bg-white/80 px-3 text-xs font-medium text-[#111113] transition-colors hover:border-black/18 hover:bg-white dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-[#FAFAFA] dark:hover:border-white/20 dark:hover:bg-white/[0.08]"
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
              ) : (
                /* ======================== MOBILE (< lg): REVOLUT / APPLE PAY ACTION HUB ======================== */
                <div className="space-y-2.5">
                  {/* Verdict Spend Strip: Large Tabular Spend + Nearest Renewal + Bank-Only Last-4 + Compact Stat */}
                  <div
                    data-testid="mobile-verdict-strip"
                    className="flex items-end justify-between gap-3 pt-0.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        {activeTotals.length > 0 ? (
                          <h2 className="font-mono text-[22px] font-semibold leading-tight tracking-tight tabular-nums text-[#111113] dark:text-[#FAFAFA]">
                            {activeTotals.map((sub, idx) => {
                              const val =
                                sub.monthlyTotal > 0 ? sub.monthlyTotal : sub.lifetimeTotal;
                              return (
                                <span key={sub.currency}>
                                  {idx > 0 && (
                                    <span className="mx-1 font-sans text-base font-normal text-[#A1A1AA]">
                                      +
                                    </span>
                                  )}
                                  <span>{sub.currency} </span>
                                  <SplitFlapValue
                                    text={
                                      Number.isInteger(val)
                                        ? val.toString()
                                        : val.toFixed(2)
                                    }
                                  />
                                  {sub.monthlyTotal > 0 &&
                                    idx === activeTotals.length - 1 && (
                                      <span className="ml-0.5 font-sans text-xs font-normal text-[#71717A] dark:text-[#8E8E98]">
                                        {language === 'zh' ? '/月' : '/mo'}
                                      </span>
                                    )}
                                </span>
                              );
                            })}
                          </h2>
                        ) : (
                          <h2 className="text-lg font-semibold leading-tight tracking-tight text-[#111113] dark:text-[#FAFAFA]">
                            {t('noSpendMonthly')}
                          </h2>
                        )}

                        {isBankActive ? (
                          <span
                            data-testid="active-identity-identifier"
                            className={`inline-flex items-center rounded-md bg-black/[0.05] px-1.5 py-0.5 font-mono text-xs font-medium text-[#52525B] dark:bg-white/[0.08] dark:text-[#A1A1AA] ${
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
                        ) : (
                          <span
                            data-testid="active-identity-identifier"
                            className="sr-only"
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
                        )}
                      </div>

                      <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-[#71717A] dark:text-[#8E8E98]">
                        {nearestRenewal ? (
                          <>
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                getRenewalTone(nearestRenewal.info.urgency).dot
                              }`}
                            />
                            <span className="truncate">
                              {t('nearestRenewalPrefix')} · {nearestRenewal.serviceName}{' '}
                              <span
                                className={`font-medium ${
                                  getRenewalTone(nearestRenewal.info.urgency).text
                                }`}
                              >
                                {formatRenewalRelative(nearestRenewal.info, language)}
                              </span>
                            </span>
                          </>
                        ) : (
                          <span className="truncate">{t('noUpcomingRenewals')}</span>
                        )}
                      </p>
                    </div>

                    <div className="shrink-0 text-right font-mono text-xs tabular-nums text-[#52525B] dark:text-[#A1A1AA]">
                      {isBankActive
                        ? language === 'zh'
                          ? `${activeBindingLinks.length} 项扣款`
                          : `${activeBindingLinks.length} billed`
                        : language === 'zh'
                          ? `${activeBindingLinks.length} 绑定 · ${paidBindingsCount} 付费`
                          : `${activeBindingLinks.length} bound · ${paidBindingsCount} paid`}
                    </div>
                  </div>

                  {/* 4-Tile Tactile iOS Quick Action Row (Revolut / Apple Wallet Signature) */}
                  <div
                    data-testid="mobile-action-row"
                    className="grid grid-cols-4 gap-2"
                  >
                    {/* Tile 1: Primary Add App CTA (Machined Titanium Surface in Dark Mode) */}
                    <button
                      type="button"
                      onClick={() => onOpenQuickPick(activeIdentity.id)}
                      data-testid="quick-pick-btn"
                      className="tactile-press flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl bg-[#111113] px-1 py-2 text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-colors hover:bg-[#27272A] dark:border dark:border-white/[0.16] dark:bg-white/[0.13] dark:text-[#FAFAFA] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] dark:hover:bg-white/[0.19]"
                    >
                      <Plus className="h-4 w-4 shrink-0" />
                      <span className="whitespace-nowrap leading-4">
                        {t('mobileAddApp')}
                      </span>
                    </button>

                    {/* Tile 2: Smart Copy ID (Email/SIM) / Masked Status / Edit Card (Bank) */}
                    {!isBankActive && !privacyMode ? (
                      <button
                        type="button"
                        onClick={() => void handleCopyIdentifier(activeIdentity)}
                        data-testid="mobile-copy-btn"
                        className={`tactile-press flex flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2 text-xs font-medium transition-colors ${
                          copiedId === activeIdentity.id
                            ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/16 dark:text-emerald-300'
                            : 'border-black/[0.08] bg-white/85 text-[#111113] hover:border-black/16 hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.05] dark:text-[#FAFAFA] dark:hover:border-white/18 dark:hover:bg-white/[0.09]'
                        }`}
                      >
                        {copiedId === activeIdentity.id ? (
                          <>
                            <Check className="h-4 w-4 shrink-0" />
                            <span className="whitespace-nowrap leading-4">
                              {t('copied')}
                            </span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4 shrink-0 text-[#52525B] dark:text-[#A1A1AA]" />
                            <span className="whitespace-nowrap leading-4">
                              {t('mobileCopyId')}
                            </span>
                          </>
                        )}
                      </button>
                    ) : isBankActive ? (
                      <button
                        type="button"
                        onClick={() => onEditIdentity(activeIdentity)}
                        data-testid="mobile-edit-card-tile"
                        className="tactile-press flex flex-col items-center justify-center gap-1 rounded-2xl border border-black/[0.08] bg-white/85 px-1 py-2 text-xs font-medium text-[#111113] transition-colors hover:border-black/16 hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.05] dark:text-[#FAFAFA] dark:hover:border-white/18 dark:hover:bg-white/[0.09]"
                      >
                        <Pencil className="h-4 w-4 shrink-0 text-[#52525B] dark:text-[#A1A1AA]" />
                        <span className="whitespace-nowrap leading-4">
                          {t('metricEdit')}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        aria-label={t('privacyModeOn')}
                        className="flex cursor-default flex-col items-center justify-center gap-1 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.08] px-1 py-2 text-xs font-medium text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/[0.12] dark:text-emerald-300"
                      >
                        <EyeOff className="h-4 w-4 shrink-0" />
                        <span className="whitespace-nowrap leading-4">
                          {t('mobileMasked')}
                        </span>
                      </button>
                    )}

                    {/* Tile 3: Migration Checklist */}
                    <button
                      type="button"
                      onClick={() => onOpenMigration(activeIdentity.id)}
                      data-testid="migration-btn"
                      className="tactile-press relative flex flex-col items-center justify-center gap-1 rounded-2xl border border-black/[0.08] bg-white/85 px-1 py-2 text-xs font-medium text-[#111113] transition-colors hover:border-black/16 hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.05] dark:text-[#FAFAFA] dark:hover:border-white/18 dark:hover:bg-white/[0.09]"
                    >
                      {activeMigrationStats && activeMigrationStats.migrated > 0 && (
                        <span
                          aria-hidden="true"
                          className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-emerald-500"
                        />
                      )}
                      <ArrowRightLeft className="h-4 w-4 shrink-0 text-[#52525B] dark:text-[#A1A1AA]" />
                      <span className="whitespace-nowrap leading-4">
                        {activeMigrationStats && activeMigrationStats.migrated > 0
                          ? `${activeMigrationStats.migrated}/${activeMigrationStats.total}`
                          : isBankActive
                            ? t('mobileCardList')
                            : t('mobileMigrate')}
                      </span>
                    </button>

                    {/* Tile 4: More Popover (Edit Card / Subscriptions / Delete safely tucked away) */}
                    <div ref={mobileMoreRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setIsMobileMoreOpen((prev) => !prev)}
                        aria-haspopup="menu"
                        aria-expanded={isMobileMoreOpen}
                        data-testid="mobile-card-more-btn"
                        className={`tactile-press flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2 text-xs font-medium transition-colors ${
                          isMobileMoreOpen
                            ? 'border-[#111113] bg-[#111113] text-white dark:border-white/[0.22] dark:bg-white/[0.16] dark:text-[#FAFAFA]'
                            : 'border-black/[0.08] bg-white/85 text-[#111113] hover:border-black/16 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.035] dark:text-[#FAFAFA] dark:hover:border-white/16 dark:hover:bg-white/[0.07]'
                        }`}
                      >
                        <MoreHorizontal
                          className={`h-4 w-4 shrink-0 ${
                            isMobileMoreOpen ? '' : 'text-[#52525B] dark:text-[#A1A1AA]'
                          }`}
                        />
                        <span className="whitespace-nowrap leading-4">
                          {t('mobileMore')}
                        </span>
                      </button>

                      <AnimatePresence>
                        {isMobileMoreOpen && (
                          <motion.div
                            role="menu"
                            aria-label={t('mobileMore')}
                            data-testid="mobile-card-more-menu"
                            initial={
                              prefersReducedMotion
                                ? false
                                : { opacity: 0, y: -4, scale: 0.96 }
                            }
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={
                              prefersReducedMotion
                                ? { opacity: 0 }
                                : { opacity: 0, y: -4, scale: 0.96 }
                            }
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { duration: 0.14, ease: [0.22, 1, 0.36, 1] }
                            }
                            className="glass-pop absolute right-0 top-full z-40 mt-1.5 w-44 origin-top-right overflow-hidden rounded-2xl p-1.5"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setIsMobileMoreOpen(false);
                                onEditIdentity(activeIdentity);
                              }}
                              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#111113] transition-colors hover:bg-black/[0.05] dark:text-[#FAFAFA] dark:hover:bg-white/[0.07]"
                            >
                              <Pencil className="h-3.5 w-3.5 text-[#52525B] dark:text-[#A1A1AA]" />
                              <span>{t('editCard')}</span>
                            </button>

                            {onOpenSubOverview && activeGlobalTotals.length > 0 && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setIsMobileMoreOpen(false);
                                  onOpenSubOverview();
                                }}
                                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#111113] transition-colors hover:bg-black/[0.05] dark:text-[#FAFAFA] dark:hover:bg-white/[0.07]"
                              >
                                <ReceiptText className="h-3.5 w-3.5 text-[#52525B] dark:text-[#A1A1AA]" />
                                <span>{t('sidebarSubscriptions')}</span>
                              </button>
                            )}

                            <div className="my-1 border-t border-black/[0.06] dark:border-white/[0.08]" />

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setIsMobileMoreOpen(false);
                                deleteIdentity(activeIdentity.id);
                              }}
                              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-red-600 transition-colors hover:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/15"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>{t('deleteCard')}</span>
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>
              )}

              {/* Interactive 6px Rounded Segmented Spend Proportion Bar (Monochrome Titanium Scale) */}
              {spendBreakdown.length > 1 && (
                <div
                  data-testid="spend-proportion-bar"
                  className="space-y-2"
                >
                  <div
                    role="group"
                    aria-label={t('spendBreakdownTitle')}
                    className="flex h-1.5 w-full gap-[2px] overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]"
                  >
                    {spendBreakdown.map((seg) => {
                      const isDimmed = hoveredSpendId !== null && hoveredSpendId !== seg.id;
                      return (
                        <button
                          key={seg.id}
                          type="button"
                          onMouseEnter={() => setHoveredSpendId(seg.id)}
                          onMouseLeave={() => setHoveredSpendId(null)}
                          onClick={() => handleFocusSpendBinding(seg.id)}
                          aria-label={`${seg.name}: ${seg.displayAmount} (${seg.percent}%)`}
                          title={`${seg.name}: ${seg.displayAmount} (${seg.percent}%)`}
                          style={{
                            width: `${Math.max(3, seg.rawPercent)}%`,
                            opacity: isDimmed ? 0.32 : 1,
                          }}
                          className={`h-full cursor-pointer first:rounded-l-full last:rounded-r-full transition-[width,opacity] duration-200 focus:outline-none ${seg.toneClass}`}
                        />
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:gap-x-4">
                    {spendBreakdown.map((seg) => {
                      const isDimmed = hoveredSpendId !== null && hoveredSpendId !== seg.id;
                      const isSelectedSeg = expandedBindingId === seg.id;
                      return (
                        <button
                          key={seg.id}
                          type="button"
                          onMouseEnter={() => setHoveredSpendId(seg.id)}
                          onMouseLeave={() => setHoveredSpendId(null)}
                          onClick={() => handleFocusSpendBinding(seg.id)}
                          style={{ opacity: isDimmed ? 0.45 : 1 }}
                          className={`inline-flex max-w-full cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md transition-opacity duration-150 ${
                            isSelectedSeg
                              ? 'text-[#111113] dark:text-[#FAFAFA]'
                              : 'text-[#52525B] hover:text-[#111113] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                          }`}
                        >
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${seg.toneClass}`}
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
                        </button>
                      );
                    })}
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

                    const isSpendHovered = hoveredSpendId === binding.id;

                    return (
                      <div
                        key={binding.id}
                        data-binding-id={binding.id}
                        className={`group/row transition-colors ${
                          isHighlighted || isSpendHovered
                            ? 'bg-black/[0.04] dark:bg-white/[0.06]'
                            : ''
                        }`}
                      >
                        {/* Clean Grouped List Row (w/ Hover-Revealed 1-Click Copy on Desktop) */}
                        <div className="relative flex items-center">
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            data-testid={`binding-row-${binding.id}`}
                            onClick={() =>
                              setExpandedBindingId((prev) =>
                                prev === binding.id ? null : binding.id,
                              )
                            }
                            className="flex w-full items-center gap-3 px-3.5 py-2.5 sm:px-4 sm:py-3 text-left transition-colors hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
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

                            <div className="flex shrink-0 items-center gap-2 sm:pr-7">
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

                          {/* Whisper-quiet 1-click Copy button revealed on row hover/focus (Desktop) */}
                          {!privacyMode && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleCopyBinding(
                                  binding,
                                  originIdentity?.identifier ?? activeIdentity.identifier,
                                );
                              }}
                              aria-label={isCopied ? t('copied') : t('copyAccount')}
                              title={isCopied ? t('copied') : t('copyAccount')}
                              className={`hidden sm:inline-flex absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 items-center justify-center rounded-lg transition-all duration-150 ${
                                isCopied
                                  ? 'opacity-100 bg-emerald-500/12 text-emerald-600 dark:bg-emerald-400/16 dark:text-emerald-400'
                                  : 'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 text-[#71717A] hover:bg-black/[0.06] hover:text-[#111113] dark:text-[#8E8E98] dark:hover:bg-white/[0.08] dark:hover:text-[#FAFAFA]'
                              }`}
                            >
                              {isCopied ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>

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
