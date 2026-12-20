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
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRightLeft,
  Check,
  ChevronRight,
  Copy,
  EyeOff,
  MoreHorizontal,
  Network,
  ChevronDown,
  Pencil,
  Plus,
  ReceiptText,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { resolveIdentityAuraHex } from '../data/bankCardSkins';
import { getBindingDisplayName, getServiceById } from '../data/serviceCatalog';
import { useT } from '../i18n/translations';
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
import { formatIdentityIdentifier } from '../utils/mask';
import {
  formatRenewalRelative,
  getSubscriptionCountdown,
  formatRenewalSchedule,
  type RenewalCountdownInfo,
} from '../utils/renewal';
import { IdentityCardVisual } from './IdentityCardVisual';
import {
  OpticalFocusRuler,
  SplitFlapValue,
  type OpticalFocusRulerHandle,
} from './MicroMechanical';
import {
  AnimatedNumber,
  ScrambleText,
  usePrefersReducedMotion,
} from './MotionPrimitives';
import { IdentityLogoBadge } from './ServiceBadge';
import { BindingRow } from './wallet/BindingRow';
import { EmptyWallet } from './wallet/EmptyWallet';
import { SortableStackedCard } from './wallet/SortableStackedCard';
import { SpendProportionBar } from './wallet/SpendProportionBar';
import { RenewalTimeline } from './wallet/RenewalTimeline';
import { SortMenu } from './wallet/SortMenu';
import { RowContextMenu, type ContextMenuItem } from './wallet/RowContextMenu';
import {
  CURRENCY_WEIGHT_MYR,
  spendSegmentColor,
  escapeAttrValue,
  getRenewalTone,
  formatPriceAmount,
  useIsDesktopLg,
  readBindingSortMode,
  sortBindingLinks,
  useCoarsePointer,
  writeBindingSortMode,
  type BindingSortMode,
} from './wallet/walletUtils';
import { haptic } from '../utils/haptics';
import { flipKeyProps, useListFlip } from '../hooks/useListFlip';
import { useToday } from '../hooks/useToday';
import { formatAmount } from '../utils/money';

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
  /** Open the relationship graph isolated on this service. */
  onViewInGraph?: (serviceId: string) => void;
  /** Select a card and reveal one of its rows (used by the 30-day timeline). */
  onJumpToBinding?: (identityId: string, bindingId: string) => void;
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
  onViewInGraph,
  onJumpToBinding,
}: WalletDeckProps) {
  const { t, language } = useT();
  const prefersReducedMotion = usePrefersReducedMotion();
  const isDesktop = useIsDesktopLg();

  const theme = useVaultStore((s) => s.theme);
  const identities = useVaultStore((s) => s.identities);
  const bindings = useVaultStore((s) => s.bindings);
  const selectedIdentityId = useVaultStore((s) => s.selectedIdentityId);
  const setSelectedIdentityId = useVaultStore((s) => s.setSelectedIdentityId);
  const privacyMode = useVaultStore((s) => s.privacyMode);
  const reorderIdentities = useVaultStore((s) => s.reorderIdentities);
  const deleteIdentity = useVaultStore((s) => s.deleteIdentity);
  const deleteBinding = useVaultStore((s) => s.deleteBinding);
  const unlinkPaymentCard = useVaultStore((s) => s.unlinkPaymentCard);
  const resetDemoData = useVaultStore((s) => s.resetDemoData);

  const [filterMode, setFilterMode] = useState<'all' | 'paid'>('all');
  const [expandedBindingId, setExpandedBindingId] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<BindingSortMode>(() => readBindingSortMode());
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
  const [rowMenu, setRowMenu] = useState<{ binding: AppBinding; x: number; y: number } | null>(null);
  const isCoarsePointer = useCoarsePointer();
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
  const mobileRulerRef = useRef<OpticalFocusRulerHandle | null>(null);
  const isScrubbingRulerRef = useRef(false);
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

  // Spatial continuity: track card switch direction so the detail panel glides
  // subtly in the direction of navigation (vertical on desktop stack, horizontal on mobile carousel).
  const prevActiveIndexRef = useRef(activeIndex);
  const switchDir =
    activeIndex === prevActiveIndexRef.current
      ? 1
      : activeIndex > prevActiveIndexRef.current
        ? 1
        : -1;
  useEffect(() => {
    prevActiveIndexRef.current = activeIndex;
  }, [activeIndex]);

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

  // Local midnight; changes at midnight so countdowns and sorting stay current.
  const today = useToday();

  const filteredBindingLinks = useMemo(() => {
    const base =
      filterMode === 'paid'
        ? activeBindingLinks.filter((l) => l.binding.subscription?.isPaid)
        : activeBindingLinks;
    const shownName = (b: AppBinding) => getBindingDisplayName(b, language);
    return sortBindingLinks(base, sortMode, new Date(today), shownName, language === 'zh' ? 'zh-Hans' : 'en');
  }, [activeBindingLinks, filterMode, sortMode, language, today]);

  // A swiped-open row or an open menu belongs to the card it was opened on.
  useEffect(() => {
    setOpenSwipeId(null);
    setRowMenu(null);
  }, [selectedIdentityId]);

  // Rows glide to their new place on sort or delete (see useListFlip).
  const rowListRef = useRef<HTMLDivElement | null>(null);
  const rowKeys = useMemo(
    () =>
      filteredBindingLinks.map(
        ({ binding }) => `${activeIdentity?.id ?? ''}:${filterMode}:${binding.id}`,
      ),
    [filteredBindingLinks, activeIdentity?.id, filterMode],
  );
  useListFlip(rowListRef, rowKeys, { disabled: prefersReducedMotion });

  const handleSortChange = (mode: BindingSortMode) => {
    setSortMode(mode);
    writeBindingSortMode(mode);
  };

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
      info: RenewalCountdownInfo;
    } | null = null;

    for (const { binding } of activeBindingLinks) {
      const sub = binding.subscription;
      const info = getSubscriptionCountdown(sub);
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
    // `today`: recompute "N days left" when the date changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBindingLinks, language, today]);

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
      brandColor: string;
    }> = [];

    for (const { binding } of activeBindingLinks) {
      const sub = binding.subscription;
      if (!sub?.isPaid || typeof sub.price !== 'number' || sub.price <= 0) continue;
      const currency = (sub.currency ?? 'MYR') as CurrencyCode;
      const isLifetime = sub.cycle === 'lifetime';
      const monthlyAmount =
        sub.cycle === 'yearly'
          ? sub.price / 12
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
      const brandColor = catalog.brandColor;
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
        brandColor,
      });
    }

    if (raw.length === 0) return [];
    // Shares of monthly spend: a one-time (lifetime) price is not a monthly cost
    // and would dwarf everything else. Only a card with nothing but one-time
    // purchases compares those among themselves.
    const recurring = raw.filter((item) => !item.isLifetime);
    const shown = recurring.length > 0 ? recurring : raw;
    shown.sort((a, b) => b.weightMyr - a.weightMyr);
    const totalWeight = shown.reduce((acc, item) => acc + item.weightMyr, 0);
    if (totalWeight <= 0) return [];

    return shown.map((item) => ({
      ...item,
      color: spendSegmentColor(item.brandColor, theme),
      // Honest share; the bar keeps a minimum width separately so tiny items stay clickable.
      percent: Math.round((item.weightMyr / totalWeight) * 100),
      rawPercent: (item.weightMyr / totalWeight) * 100,
    }));
  }, [activeBindingLinks, language, theme]);

  // On a bank card the list also shows apps that are only *billed* to it (owned
  // by an email or phone). Removing such a row unlinks this card from the
  // subscription; it must not delete the app from its owner.
  const isBillingRow = (b: AppBinding) =>
    Boolean(activeIdentity) &&
    b.identityId !== activeIdentity!.id &&
    b.subscription?.paymentCardId === activeIdentity!.id;
  const removeRow = (b: AppBinding) => {
    if (isBillingRow(b)) unlinkPaymentCard(b.id);
    else deleteBinding(b.id);
  };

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
      // Something else already handled this arrow (menus, the sort list), or the
      // focus is in a widget whose own arrow keys must not also switch cards
      // (menus, tabs, sliders, a card being dragged with the keyboard).
      if (e.defaultPrevented) return;
      if (
        target?.closest?.(
          '[role="menu"], [role="listbox"], [role="tablist"], [role="slider"], [role="radiogroup"], [aria-roledescription="sortable"]',
        )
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

  // Helper to read exact slide step geometry for 1:1 continuous carousel <-> ruler sync
  const getCarouselMetrics = useCallback(() => {
    const container = mobileCarouselRef.current;
    const firstCard = identities[0];
    const secondCard = identities[1];
    if (!container || !firstCard || !secondCard) return null;
    const first = mobileSlideRefs.current.get(firstCard.id);
    const second = mobileSlideRefs.current.get(secondCard.id);
    if (!first || !second) return null;
    const step = second.offsetLeft - first.offsetLeft;
    if (step <= 0) return null;
    const firstCenter = first.offsetLeft + first.offsetWidth / 2;
    return { container, step, firstCenter };
  }, [identities]);

  const handleRulerScrubStart = useCallback(() => {
    const container = mobileCarouselRef.current;
    if (!container) return;
    isScrubbingRulerRef.current = true;
    suppressCarouselSyncUntilRef.current = Date.now() + 60_000;
    container.style.scrollSnapType = 'none';
  }, []);

  const handleRulerScrubProgress = useCallback(
    (progress: number) => {
      const metrics = getCarouselMetrics();
      if (!metrics) return;
      const targetLeft = Math.max(
        0,
        metrics.firstCenter + progress * metrics.step - metrics.container.clientWidth / 2,
      );
      metrics.container.scrollLeft = targetLeft;
    },
    [getCarouselMetrics],
  );

  const handleRulerScrubEnd = useCallback(
    (targetIdx: number) => {
      const container = mobileCarouselRef.current;
      if (container) {
        container.style.scrollSnapType = '';
      }
      isScrubbingRulerRef.current = false;
      const targetCard = identities[targetIdx];
      if (!targetCard) return;

      suppressCarouselSyncUntilRef.current = Date.now() + 420;
      const slide = mobileSlideRefs.current.get(targetCard.id);
      if (container && slide) {
        const targetLeft = Math.max(
          0,
          slide.offsetLeft - (container.clientWidth - slide.offsetWidth) / 2,
        );
        container.scrollTo({
          left: targetLeft,
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
        });
      }
      if (targetCard.id !== activeIdentity?.id) {
        selectCard(targetCard.id);
      }
    },
    [identities, activeIdentity?.id, prefersReducedMotion, selectCard],
  );

  // Continuous 1:1 scroll sync for the Leica ruler + debounced center-card selection
  const handleMobileCarouselScroll = useCallback(() => {
    if (isDesktop) return;

    // Immediately glide the Leica optical ruler pixel-for-pixel with the card carousel
    if (!isScrubbingRulerRef.current) {
      const metrics = getCarouselMetrics();
      if (metrics) {
        const centerX = metrics.container.scrollLeft + metrics.container.clientWidth / 2;
        const progress = Math.min(
          identities.length - 1,
          Math.max(0, (centerX - metrics.firstCenter) / metrics.step),
        );
        mobileRulerRef.current?.setProgress(progress, true);
      }
    }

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
      } else {
        mobileRulerRef.current?.clearProgress();
      }
    }, 95);
  }, [isDesktop, identities, activeIdentity?.id, selectCard, getCarouselMetrics]);

  // Interactive spend bar click -> expand matching App row & scroll into view
  const handleFocusSpendBinding = useCallback((bindingId: string) => {
    setFilterMode('all');
    setExpandedBindingId((prev) => (prev === bindingId ? null : bindingId));
    window.requestAnimationFrame(() => {
      const escaped = escapeAttrValue(bindingId);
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
    const escaped = escapeAttrValue(highlightedBindingId);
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
      haptic();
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
      haptic();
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
    return (
      <EmptyWallet
        onAddIdentity={onAddIdentity}
        onAddIdentityWithType={onAddIdentityWithType}
        onLoadDemo={resetDemoData}
      />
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

  // Active card's share of total monthly recurring spend (weighted across currencies for visual % only)
  const activeSharePct = useMemo(() => {
    const globalWeight = activeGlobalTotals.reduce(
      (sum, item) => sum + item.monthlyTotal * (CURRENCY_WEIGHT_MYR[item.currency] ?? 1),
      0,
    );
    if (globalWeight <= 0) return null;
    const cardWeight = activeTotals.reduce(
      (sum, item) => sum + item.monthlyTotal * (CURRENCY_WEIGHT_MYR[item.currency] ?? 1),
      0,
    );
    if (cardWeight <= 0) return null;
    return Math.min(100, Math.round((cardWeight / globalWeight) * 100));
  }, [activeGlobalTotals, activeTotals]);

  const cardSpendScopeLabel = useMemo(() => {
    const base = isBankActive
      ? language === 'zh'
        ? '本卡扣款'
        : 'Billed to card'
      : language === 'zh'
        ? '本卡月费'
        : 'This card';
    if (activeSharePct === null) return base;
    return language === 'zh'
      ? `${base} · 占总支出 ${activeSharePct}%`
      : `${base} · ${activeSharePct}% of total`;
  }, [isBankActive, language, activeSharePct]);

  const globalSpendSummaryButton =
    activeGlobalTotals.length > 0 ? (
      <button
        type="button"
        onClick={() => onOpenSubOverview?.()}
        data-testid="global-spend-pill"
        title={t('subOverviewTitle')}
        className="tactile-press group inline-flex max-w-full shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/85 px-2.5 py-1 text-xs transition-colors hover:border-black/18 hover:bg-white dark:border-white/[0.1] dark:bg-white/[0.06] dark:hover:border-white/20 dark:hover:bg-white/[0.1]"
      >
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-fg/55" />
        <span className="truncate font-medium text-fg-2">
          {isDesktop ? t('totalSpendSummary') : language === 'zh' ? '全部' : 'Total'}
        </span>
        <span className="shrink-0 font-semibold tabular-nums text-fg">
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
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-fg-3 transition-transform group-hover:translate-x-0.5" />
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
                      : 'border border-black/[0.08] bg-white/85 text-[#3F3F46] hover:border-black/16 hover:text-fg dark:border-white/[0.08] dark:bg-white/[0.035] dark:text-[#A1A1AA] dark:hover:border-white/16'
                  }`}
                >
                  <IdentityLogoBadge identity={card} size="micro" />
                  <span className="max-w-[176px] truncate">{chipLabel}</span>
                  {bankLast4 && (
                    <span className="text-xs opacity-70">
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
            className="hit-area tactile-press inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full border border-dashed border-black/20 bg-white/80 text-fg-2 transition-colors hover:border-black/35 hover:text-fg dark:border-white/20 dark:bg-white/[0.05] dark:hover:border-white/35"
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
            // `isolate`: own stacking context, so the -z aura layers paint above the
            // page background instead of disappearing beneath it.
            <div className="relative isolate">
              {/* Secondary Differential Parallax Depth Backdrop (Desktop 60fps optical depth) */}
              <motion.div
                aria-hidden="true"
                className="aura-backdrop pointer-events-none absolute -inset-x-[192px] -top-[216px] -bottom-[192px] -z-20 opacity-[0.18] dark:opacity-[0.2]"
                style={{
                  ['--aura' as string]: auraHex,
                  y: prefersReducedMotion ? 0 : rawBackdropParallaxY,
                }}
              />

              {/* Primary Brand Ambient Aura Glow w/ GPU Scroll Parallax */}
              <motion.div
                aria-hidden="true"
                className="aura-glow pointer-events-none absolute -inset-x-[176px] -bottom-[184px] -z-10 h-[560px] opacity-[0.26] dark:opacity-[0.28]"
                style={{
                  ['--aura' as string]: auraHex,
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
                    className="tactile-press inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-black/[0.07] bg-white/75 px-2.5 text-xs font-medium text-fg-2 transition-colors hover:border-black/15 hover:text-fg dark:border-white/[0.08] dark:bg-white/[0.04] dark:hover:border-white/16"
                  >
                    <Shuffle className="h-3 w-3 opacity-80" />
                    <span>{language === 'zh' ? '切卡' : 'Next'}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* MOBILE (< lg): Native 1:1 Horizontal Scroll-Snap Physical Card Carousel + Leica Optical Ruler */
            <div className="relative isolate -mx-4 sm:-mx-6">
              {/* Soft Brand Ambient Aura Glow w/ GPU Scroll Parallax */}
              <motion.div
                aria-hidden="true"
                className="aura-glow pointer-events-none absolute -inset-x-[168px] -bottom-[188px] -z-10 h-[560px] opacity-[0.28] dark:opacity-[0.3]"
                style={{
                  ['--aura' as string]: auraHex,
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
                      className={`card-swipe-slide w-[296px] shrink-0 snap-center rounded-[20px] sm:w-[336px] ${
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

              {/* Leica / Apple Camera Optical Focus Ruler Indicator (1:1 Bidirectional Sync) */}
              {identities.length > 1 && (
                <OpticalFocusRuler
                  ref={mobileRulerRef}
                  count={identities.length}
                  activeIndex={activeIndex}
                  onSelectIndex={(idx) => {
                    const target = identities[idx];
                    if (target) selectCard(target.id);
                  }}
                  onScrubStart={handleRulerScrubStart}
                  onScrubProgress={handleRulerScrubProgress}
                  onScrubEnd={handleRulerScrubEnd}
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
              {/* Calm single-line meta row: counts on the left, quiet icon actions on the right */}
              <div
                data-testid="card-metrics-bar"
                className="mt-3 flex items-center justify-between gap-2 px-1"
              >
                <p className="min-w-0 truncate text-[13px] text-fg-3">
                  <span className="font-semibold tabular-nums text-fg">
                    {activeBindingLinks.length}
                  </span>{' '}
                  {t('metricBound')}
                  <span aria-hidden="true" className="mx-1.5 opacity-50">·</span>
                  <span className="font-semibold tabular-nums text-fg">
                    {paidBindingsCount}
                  </span>{' '}
                  {t('metricPaid')}
                  <span data-testid="active-identity-identifier" className="sr-only">
                    {formatIdentityIdentifier(
                      activeIdentity.identifier,
                      activeIdentity.type,
                      privacyMode,
                      { last4: activeIdentity.cardLast4, compact: true },
                    )}
                  </span>
                </p>

                <div className="flex shrink-0 items-center gap-0.5">
                  {!isBankActive && !privacyMode && (
                    <button
                      type="button"
                      onClick={() => void handleCopyIdentifier(activeIdentity)}
                      aria-label={t('metricCopy')}
                      title={t('metricCopy')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-3 transition-colors hover:bg-black/[0.05] hover:text-fg dark:hover:bg-white/[0.07]"
                    >
                      {copiedId === activeIdentity.id ? (
                        <Check className="icon-pop h-4 w-4 text-fg" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditIdentity(activeIdentity)}
                    aria-label={t('editCard')}
                    title={t('editCard')}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-3 transition-colors hover:bg-black/[0.05] hover:text-fg dark:hover:bg-white/[0.07]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      haptic('warn');
                      deleteIdentity(activeIdentity.id);
                    }}
                    aria-label={t('deleteCard')}
                    title={t('deleteCard')}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-3 transition-colors hover:bg-red-500/10 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        {/* ======================== RIGHT: DE-PILLIFIED DETAIL CANVAS & GROUPED LIST ======================== */}
        <div className="min-w-0">
          <motion.section
            key={activeIdentity.id}
            initial={
              prefersReducedMotion
                ? false
                : isDesktop
                  ? { opacity: 0.01, y: switchDir * 10, scale: 0.994 }
                  : { opacity: 0.01, x: switchDir * 14, scale: 0.994 }
            }
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.28, ease: [0.32, 0.72, 0, 1] }
            }
            className="space-y-3 sm:space-y-4"
          >
              {/* Detail Header: Desktop Split Header vs Native Mobile Revolut / Apple Pay Action Hub */}
              {isDesktop ? (
                <div className="space-y-3 border-b border-black/[0.07] pb-4 dark:border-white/[0.08]">
                  {/* Clear Scope Eyebrow: This Card % vs Clickable Global Total */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-fg-3">
                      {cardSpendScopeLabel}
                    </span>
                    {globalSpendSummaryButton}
                  </div>

                  <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      {activeTotals.length > 0 ? (
                        <h2 className="text-2xl sm:text-[28px] font-semibold leading-tight tracking-tight tabular-nums text-fg">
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
                                  text={formatAmount(val)}
                                  memoryKey={`card-total:${sub.currency}`}
                                />
                                {sub.monthlyTotal > 0 && idx === activeTotals.length - 1 && (
                                  <span className="ml-0.5 font-sans text-sm font-normal text-fg-3">
                                    {language === 'zh' ? '/月' : '/mo'}
                                  </span>
                                )}
                              </span>
                            );
                          })}
                        </h2>
                      ) : (
                        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-fg">
                          {t('noSpendMonthly')}
                        </h2>
                      )}
                    </div>

                    {/* Single-Line Nearest Renewal Hint */}
                    <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-fg-3">
                      {nearestRenewal ? (
                        <>
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              getRenewalTone(nearestRenewal.info.urgency).dot
                            } ${nearestRenewal.info.urgency === 'safe' ? '' : 'live-dot'}`}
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
                            ({formatRenewalSchedule(nearestRenewal.info, language)})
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
                      className="tactile-press inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-black/[0.09] bg-white/80 px-3 text-xs font-medium text-fg transition-colors hover:border-black/18 hover:bg-white dark:border-white/[0.1] dark:bg-white/[0.04] dark:hover:border-white/20 dark:hover:bg-white/[0.08]"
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
                        <span className="text-xs font-semibold tabular-nums text-fg-3">
                          {activeMigrationStats.migrated}/{activeMigrationStats.total}
                        </span>
                      )}
                    </button>
                  </div>
                  </div>
                </div>
              ) : (
                /* ======================== MOBILE (< lg): REVOLUT / APPLE PAY ACTION HUB ======================== */
                <div className="space-y-2.5">
                  {/* Clear Scope Eyebrow: This Card % vs Elevated Global Total Pill */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="min-w-0 truncate text-xs font-medium text-fg-3">
                      {cardSpendScopeLabel}
                    </span>
                    {globalSpendSummaryButton}
                  </div>

                  {/* Verdict Spend Strip: Large Tabular Spend + Nearest Renewal + Bank-Only Last-4 + Compact Stat */}
                  <div
                    data-testid="mobile-verdict-strip"
                    className="flex items-end justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        {activeTotals.length > 0 ? (
                          <h2 className="text-[22px] font-semibold leading-tight tracking-tight tabular-nums text-fg">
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
                                    text={formatAmount(val)}
                                    memoryKey={`card-total:${sub.currency}`}
                                  />
                                  {sub.monthlyTotal > 0 &&
                                    idx === activeTotals.length - 1 && (
                                      <span className="ml-0.5 font-sans text-xs font-normal text-fg-3">
                                        {language === 'zh' ? '/月' : '/mo'}
                                      </span>
                                    )}
                                </span>
                              );
                            })}
                          </h2>
                        ) : (
                          <h2 className="text-lg font-semibold leading-tight tracking-tight text-fg">
                            {t('noSpendMonthly')}
                          </h2>
                        )}

                        {isBankActive ? (
                          <span
                            data-testid="active-identity-identifier"
                            className={`inline-flex items-center rounded-md bg-black/[0.05] px-1.5 py-0.5 text-xs font-medium text-[#52525B] dark:bg-white/[0.08] dark:text-[#A1A1AA] ${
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

                      <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-fg-3">
                        {nearestRenewal ? (
                          <>
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                getRenewalTone(nearestRenewal.info.urgency).dot
                              } ${nearestRenewal.info.urgency === 'safe' ? '' : 'live-dot'}`}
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

                    <div className="shrink-0 text-right text-xs tabular-nums text-fg-2">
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
                            : 'border-black/[0.08] bg-white/85 text-fg hover:border-black/16 hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.05] dark:hover:border-white/18 dark:hover:bg-white/[0.09]'
                        }`}
                      >
                        {copiedId === activeIdentity.id ? (
                          <>
                            <Check className="icon-pop h-4 w-4 shrink-0" />
                            <span className="whitespace-nowrap leading-4">
                              {t('copied')}
                            </span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4 shrink-0 text-fg-2" />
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
                        className="tactile-press flex flex-col items-center justify-center gap-1 rounded-2xl border border-black/[0.08] bg-white/85 px-1 py-2 text-xs font-medium text-fg transition-colors hover:border-black/16 hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.05] dark:hover:border-white/18 dark:hover:bg-white/[0.09]"
                      >
                        <Pencil className="h-4 w-4 shrink-0 text-fg-2" />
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
                      className="tactile-press relative flex flex-col items-center justify-center gap-1 rounded-2xl border border-black/[0.08] bg-white/85 px-1 py-2 text-xs font-medium text-fg transition-colors hover:border-black/16 hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.05] dark:hover:border-white/18 dark:hover:bg-white/[0.09]"
                    >
                      {activeMigrationStats && activeMigrationStats.migrated > 0 && (
                        <span
                          aria-hidden="true"
                          className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-emerald-500"
                        />
                      )}
                      <ArrowRightLeft className="h-4 w-4 shrink-0 text-fg-2" />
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
                            : 'border-black/[0.08] bg-white/85 text-fg hover:border-black/16 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.035] dark:hover:border-white/16 dark:hover:bg-white/[0.07]'
                        }`}
                      >
                        <MoreHorizontal
                          className={`h-4 w-4 shrink-0 ${
                            isMobileMoreOpen ? '' : 'text-fg-2'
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
                              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-fg transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
                            >
                              <Pencil className="h-3.5 w-3.5 text-fg-2" />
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
                                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-fg transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
                              >
                                <ReceiptText className="h-3.5 w-3.5 text-fg-2" />
                                <span>{t('sidebarSubscriptions')}</span>
                              </button>
                            )}

                            <div className="my-1 border-t border-black/[0.06] dark:border-white/[0.08]" />

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setIsMobileMoreOpen(false);
                                haptic('warn');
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
                <SpendProportionBar
                  segments={spendBreakdown}
                  hoveredId={hoveredSpendId}
                  onHoverChange={setHoveredSpendId}
                  onSelectSegment={handleFocusSpendBinding}
                  selectedId={expandedBindingId}
                />
              )}

              {/* Quiet Section Header + Minimal Text Filter */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                {/* Narrow phones: the title may wrap, the controls on the right never do. */}
                <div className="flex min-w-0 items-center gap-2">
                  <h3 className="min-w-0 text-xs font-semibold leading-snug tracking-wide text-fg-2 uppercase">
                    {isBankActive ? t('bankBoundSubsSection') : t('boundAppsSection')}
                  </h3>
                  <span className="shrink-0 text-xs tabular-nums text-fg-3">
                    {filteredBindingLinks.length}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-3 whitespace-nowrap">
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
                          aria-pressed={active}
                          onClick={() => setFilterMode(id)}
                          className={`hit-area relative pb-1 font-medium transition-colors ${
                            active ? 'text-fg' : 'text-fg-3 hover:text-fg'
                          }`}
                        >
                          {label}
                          {active && (
                            <motion.span
                              layoutId={prefersReducedMotion ? undefined : 'wallet-filter-underline'}
                              transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                              className="absolute inset-x-0 bottom-0 h-[1.5px] rounded-full bg-fg"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
                {activeBindingLinks.length >= 2 && (
                  <SortMenu value={sortMode} onChange={handleSortChange} reduceMotion={prefersReducedMotion} />
                )}
                </div>
              </div>

              {/* Apple Grouped List (1px Hairline Dividers, Zero Colored Capsules, Expandable Micro-Drawer) */}
              {filteredBindingLinks.length === 0 ? (
                <div className="rounded-2xl border border-black/[0.07] bg-white/75 px-6 py-10 text-center dark:border-white/[0.08] dark:bg-[#111116]/75">
                  <p className="text-sm font-semibold text-fg">
                    {isBankActive
                      ? t('bankEmptyBindingsTitle')
                      : filterMode === 'paid'
                        ? t('noPaidSubs')
                        : t('emptyBindingsTitle')}
                  </p>
                  <p className="mx-auto mt-1.5 max-w-md text-xs text-fg-2">
                    {isBankActive
                      ? t('bankEmptyBindingsDesc')
                      : t('emptyBindingsDesc')}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenQuickPick(activeIdentity.id)}
                    className="mt-4 inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl bg-fg px-4 text-xs font-medium text-white transition-colors hover:bg-[#27272A] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t('quickPickAddApp')}</span>
                  </button>
                </div>
              ) : (
                <div
                  ref={rowListRef}
                  data-testid="apple-grouped-list"
                  className="overflow-hidden rounded-2xl border border-black/[0.08] bg-white/85 divide-y divide-black/[0.06] shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-white/[0.09] dark:bg-[#111116]/85 dark:divide-white/[0.07]"
                >
                  {filteredBindingLinks.map(({ binding }, rowIndex) => (
                    <motion.div
                      key={`${activeIdentity.id}:${filterMode}:${binding.id}`}
                      {...flipKeyProps(`${activeIdentity.id}:${filterMode}:${binding.id}`)}
                      initial={prefersReducedMotion ? false : { opacity: 0.01, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : {
                              duration: 0.28,
                              ease: [0.32, 0.72, 0, 1],
                              delay: 0.02 + Math.min(rowIndex, 6) * 0.024,
                            }
                      }
                    >
                    <BindingRow
                      binding={binding}
                      activeIdentity={activeIdentity}
                      identityById={identityById}
                      isBankActive={isBankActive}
                      isExpanded={expandedBindingId === binding.id}
                      isHighlighted={highlightedBindingId === binding.id}
                      isCopied={copiedBindingId === binding.id}
                      isSpendHovered={hoveredSpendId === binding.id}
                      onToggle={() =>
                        setExpandedBindingId((prev) => (prev === binding.id ? null : binding.id))
                      }
                      onCopy={handleCopyBinding}
                      onSelectCard={selectCard}
                      onEdit={onEditBinding}
                      onDelete={() => {
                        haptic('warn');
                        removeRow(binding);
                      }}
                      swipeEnabled={isCoarsePointer}
                      isSwipeOpen={openSwipeId === binding.id}
                      onSwipeOpenChange={(open) =>
                        setOpenSwipeId((prev) => (open ? binding.id : prev === binding.id ? null : prev))
                      }
                      onRequestMenu={(b, x, y) => setRowMenu({ binding: b, x, y })}
                    />
                    </motion.div>
                  ))}
                </div>
              )}
          </motion.section>
        </div>
      </div>

      {/* Desktop only: the space under the wallet shows what's about to be charged, across all cards. */}
      {isDesktop && onJumpToBinding && (
        <div className="mt-8">
          <RenewalTimeline
            bindings={bindings}
            identities={identities}
            language={language}
            onJump={onJumpToBinding}
          />
        </div>
      )}

      {rowMenu && (
        <RowContextMenu
          x={rowMenu.x}
          y={rowMenu.y}
          title={getBindingDisplayName(rowMenu.binding, language)}
          reduceMotion={prefersReducedMotion}
          onClose={() => setRowMenu(null)}
          items={((): ContextMenuItem[] => {
            const b = rowMenu.binding;
            const zh = language === 'zh';
            const fallbackId =
              identityById.get(b.identityId)?.identifier ?? activeIdentity.identifier;
            const items: ContextMenuItem[] = [];
            if (!privacyMode) {
              items.push({
                id: 'copy',
                label: zh ? '复制账号' : 'Copy account',
                icon: <Copy className="h-3.5 w-3.5" />,
                onSelect: () => void handleCopyBinding(b, fallbackId),
              });
            }
            items.push(
              {
                id: 'toggle',
                label:
                  expandedBindingId === b.id
                    ? zh ? '收起详情' : 'Collapse details'
                    : zh ? '展开详情' : 'Show details',
                icon: <ChevronDown className="h-3.5 w-3.5" />,
                onSelect: () => setExpandedBindingId((prev) => (prev === b.id ? null : b.id)),
              },
              {
                id: 'edit',
                label: zh ? '编辑' : 'Edit',
                icon: <Pencil className="h-3.5 w-3.5" />,
                onSelect: () => onEditBinding(b),
              },
            );
            if (onViewInGraph) {
              items.push({
                id: 'graph',
                label: zh ? '在关系图中查看' : 'View in graph',
                icon: <Network className="h-3.5 w-3.5" />,
                onSelect: () => onViewInGraph(b.serviceId),
              });
            }
            const billingOnly = isBillingRow(b);
            items.push({
              id: 'delete',
              label: billingOnly
                ? zh ? '移除扣款（可撤销）' : 'Unlink card (undoable)'
                : zh ? '删除（可撤销）' : 'Delete (undoable)',
              icon: <Trash2 className="h-3.5 w-3.5" />,
              tone: 'danger',
              onSelect: () => {
                haptic('warn');
                removeRow(b);
              },
            });
            return items;
          })()}
        />
      )}
    </div>
  );
}
