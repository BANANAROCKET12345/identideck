import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  CreditCard,
  Filter,
  GitBranch,
  Network,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import {
  getServiceById,
  SERVICE_CATEGORIES,
} from '../data/serviceCatalog';
import {
  getAuthMethodLabel,
  getBillingCycleLabel,
  getCategoryLabel,
  useT,
} from '../i18n/translations';
import { getBindingsForIdentity, useVaultStore } from '../store/useVaultStore';
import {
  type AppBinding,
  type CardTheme,
  type IdentityCard,
  type ServiceCategory,
} from '../types/vault';
import { formatIdentityIdentifier } from '../utils/mask';
import {
  formatRenewalRelative,
  getRenewalCountdown,
  type RenewalCountdownInfo,
} from '../utils/renewal';
import { ScrambleText } from './MotionPrimitives';
import { IdentityLogoBadge, ServiceBadge } from './ServiceBadge';

export type GraphFocusTarget =
  | { kind: 'identity'; id: string }
  | { kind: 'service'; serviceId: string }
  | null;

type GraphMode = 'all' | 'login' | 'billing';

export interface RelationshipGraphProps {
  externalFocus?: GraphFocusTarget;
  onClearExternalFocus?: () => void;
  onJumpToWallet?: (identityId: string, bindingId?: string) => void;
  onOpenMigration?: (identityId: string) => void;
  onEditBinding?: (binding: AppBinding) => void;
  onOpenQuickPick?: (identityId?: string) => void;
}

interface ServiceNodeGroup {
  serviceId: string;
  serviceName: string;
  serviceDomain?: string;
  category: ServiceCategory;
  bindings: AppBinding[];
  identityIds: Set<string>;
  paymentCardIds: Set<string>;
  hasPaid: boolean;
  hasOAuth: boolean;
  soonestRenewal: RenewalCountdownInfo | null;
}

interface GraphEdge {
  id: string;
  binding: AppBinding;
  identityId: string;
  serviceId: string;
  edgeKind: 'login' | 'billing';
  isOAuth: boolean;
  isPaid: boolean;
  isSecondaryOAuthLink?: boolean;
}

interface MeasuredEdge extends GraphEdge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  path: string;
  labelX: number;
  labelY: number;
  strokeColor: string;
}

const SPRING_FAST = { type: 'spring', stiffness: 420, damping: 32 } as const;

function getEdgeColor(theme: CardTheme, isDark: boolean): string {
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

function getBillingStrokeColor(isDark: boolean): string {
  return isDark ? '#F59E0B' : '#D97706';
}

function formatPriceOnly(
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

export function RelationshipGraph({
  externalFocus,
  onClearExternalFocus,
  onJumpToWallet,
  onOpenMigration,
  onEditBinding,
  onOpenQuickPick,
}: RelationshipGraphProps) {
  const { t, language } = useT();
  const prefersReducedMotion = useReducedMotion();
  const identities = useVaultStore((s) => s.identities);
  const bindings = useVaultStore((s) => s.bindings);
  const privacyMode = useVaultStore((s) => s.privacyMode);
  const theme = useVaultStore((s) => s.theme);
  const isDark = theme === 'dark';

  const [graphMode, setGraphMode] = useState<GraphMode>('all');
  const [paidOnly, setPaidOnly] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<ServiceCategory | 'all'>('all');
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);
  const [focused, setFocused] = useState<GraphFocusTarget>(null);
  const [hovered, setHovered] = useState<GraphFocusTarget>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [measuredEdges, setMeasuredEdges] = useState<MeasuredEdge[]>([]);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const categoryDropdownRef = useRef<HTMLDivElement | null>(null);
  const leftAnchorRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const rightAnchorRefs = useRef<Map<string, HTMLSpanElement>>(new Map());

  // Apply external jump focus (e.g., from Cmd+K Spotlight)
  useEffect(() => {
    if (!externalFocus) return;
    setGraphMode('all');
    setPaidOnly(false);
    setSelectedCategory('all');
    setFocused(externalFocus);
  }, [externalFocus]);

  // Close custom category dropdown on outside pointer click
  useEffect(() => {
    if (!isCategoryMenuOpen) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        categoryDropdownRef.current &&
        !categoryDropdownRef.current.contains(e.target as Node)
      ) {
        setIsCategoryMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [isCategoryMenuOpen]);

  // Press Escape to close category dropdown first, or reset graph isolation
  useEffect(() => {
    if (!focused && !isCategoryMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isCategoryMenuOpen) {
          setIsCategoryMenuOpen(false);
        } else if (focused) {
          setFocused(null);
          onClearExternalFocus?.();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focused, isCategoryMenuOpen, onClearExternalFocus]);

  const identityMap = useMemo(
    () => new Map(identities.map((card) => [card.id, card])),
    [identities],
  );

  const hasBankCards = useMemo(
    () => identities.some((c) => c.type === 'bank'),
    [identities],
  );

  // Filter Left-column identities based on graphMode (All / Login Identities / Bank Billing)
  const visibleIdentities = useMemo(() => {
    if (graphMode === 'login') {
      return identities.filter((c) => c.type !== 'bank');
    }
    if (graphMode === 'billing') {
      return identities.filter((c) => c.type === 'bank');
    }
    return identities;
  }, [identities, graphMode]);

  const visibleIdentityIds = useMemo(
    () => new Set(visibleIdentities.map((c) => c.id)),
    [visibleIdentities],
  );

  // Categories actually present in current bindings
  const availableCategories = useMemo(() => {
    const present = new Set<ServiceCategory>();
    for (const b of bindings) {
      const meta = getServiceById(b.serviceId, b.serviceName, b.serviceDomain);
      present.add(meta.category);
    }
    return SERVICE_CATEGORIES.filter((cat) => present.has(cat.id));
  }, [bindings]);

  // Filter bindings by Paid Only, Category, and GraphMode
  const filteredBindings = useMemo(() => {
    return bindings.filter((b) => {
      if (paidOnly && !b.subscription?.isPaid) return false;
      if (selectedCategory !== 'all') {
        const meta = getServiceById(b.serviceId, b.serviceName, b.serviceDomain);
        if (meta.category !== selectedCategory) return false;
      }

      const owner = identityMap.get(b.identityId);
      const payCardId = b.subscription?.paymentCardId;
      const payCard = payCardId ? identityMap.get(payCardId) : undefined;

      if (graphMode === 'billing') {
        const isDirectBank = owner?.type === 'bank' && visibleIdentityIds.has(owner.id);
        const hasBillingBank = Boolean(
          payCard && payCard.type === 'bank' && visibleIdentityIds.has(payCard.id),
        );
        return isDirectBank || hasBillingBank;
      }

      if (graphMode === 'login') {
        return Boolean(owner && owner.type !== 'bank' && visibleIdentityIds.has(owner.id));
      }

      const hasOwner = Boolean(owner && visibleIdentityIds.has(owner.id));
      const hasBilling = Boolean(payCard && visibleIdentityIds.has(payCard.id));
      return hasOwner || hasBilling;
    });
  }, [bindings, paidOnly, selectedCategory, graphMode, identityMap, visibleIdentityIds]);

  // Build dual-link edges (Login/OAuth + Bank Billing auto-debit)
  const edges = useMemo<GraphEdge[]>(() => {
    const list: GraphEdge[] = [];
    for (const b of filteredBindings) {
      const owner = identityMap.get(b.identityId);
      const isOAuth = b.authMethod !== 'direct' && b.authMethod !== 'phone_otp';
      const isPaid = Boolean(b.subscription?.isPaid);

      if (owner && visibleIdentityIds.has(owner.id)) {
        const isOwnerBank = owner.type === 'bank';
        if (
          graphMode === 'all' ||
          (graphMode === 'login' && !isOwnerBank) ||
          (graphMode === 'billing' && isOwnerBank)
        ) {
          list.push({
            id: b.id,
            binding: b,
            identityId: b.identityId,
            serviceId: b.serviceId,
            edgeKind: isOwnerBank ? 'billing' : 'login',
            isOAuth: !isOwnerBank && isOAuth,
            isPaid,
          });
        }
      }

      if (
        graphMode !== 'billing' &&
        b.oauthProviderId &&
        b.oauthProviderId !== b.identityId &&
        visibleIdentityIds.has(b.oauthProviderId)
      ) {
        list.push({
          id: `${b.id}-oauth`,
          binding: b,
          identityId: b.oauthProviderId,
          serviceId: b.serviceId,
          edgeKind: 'login',
          isOAuth: true,
          isPaid: false,
          isSecondaryOAuthLink: true,
        });
      }

      const paymentCardId = b.subscription?.paymentCardId;
      if (
        graphMode !== 'login' &&
        paymentCardId &&
        paymentCardId !== b.identityId &&
        visibleIdentityIds.has(paymentCardId)
      ) {
        list.push({
          id: `${b.id}-billing`,
          binding: b,
          identityId: paymentCardId,
          serviceId: b.serviceId,
          edgeKind: 'billing',
          isOAuth: false,
          isPaid: true,
        });
      }
    }
    return list;
  }, [filteredBindings, identityMap, visibleIdentityIds, graphMode]);

  // Group filtered bindings into right-column compact service strips
  const serviceGroups = useMemo<ServiceNodeGroup[]>(() => {
    const map = new Map<string, ServiceNodeGroup>();
    for (const b of filteredBindings) {
      const meta = getServiceById(b.serviceId, b.serviceName, b.serviceDomain);
      const existing = map.get(b.serviceId);
      const isOAuth = b.authMethod !== 'direct' && b.authMethod !== 'phone_otp';
      const payId = b.subscription?.paymentCardId;
      const renewalInfo =
        b.subscription?.isPaid &&
        b.subscription.cycle !== 'lifetime' &&
        b.subscription.renewalDay
          ? getRenewalCountdown(b.subscription.renewalDay)
          : null;
      if (existing) {
        existing.bindings.push(b);
        existing.identityIds.add(b.identityId);
        if (payId && identityMap.has(payId)) existing.paymentCardIds.add(payId);
        if (b.subscription?.isPaid) existing.hasPaid = true;
        if (isOAuth) existing.hasOAuth = true;
        if (
          renewalInfo &&
          (!existing.soonestRenewal ||
            renewalInfo.daysUntil < existing.soonestRenewal.daysUntil)
        ) {
          existing.soonestRenewal = renewalInfo;
        }
      } else {
        const paymentCardIds = new Set<string>();
        if (payId && identityMap.has(payId)) paymentCardIds.add(payId);
        map.set(b.serviceId, {
          serviceId: b.serviceId,
          serviceName: b.serviceName || (language === 'zh' ? meta.nameZh : meta.name),
          serviceDomain: b.serviceDomain ?? meta.domain,
          category: meta.category,
          bindings: [b],
          identityIds: new Set([b.identityId]),
          paymentCardIds,
          hasPaid: Boolean(b.subscription?.isPaid),
          hasOAuth: isOAuth,
          soonestRenewal: renewalInfo,
        });
      }
    }

    const identityOrder = new Map(visibleIdentities.map((id, idx) => [id.id, idx]));
    return Array.from(map.values()).sort((a, b) => {
      const aIndices = a.bindings.map((x) => {
        const idIdx =
          graphMode === 'billing'
            ? identityOrder.get(x.subscription?.paymentCardId ?? x.identityId)
            : identityOrder.get(x.identityId);
        return idIdx ?? 99;
      });
      const bIndices = b.bindings.map((x) => {
        const idIdx =
          graphMode === 'billing'
            ? identityOrder.get(x.subscription?.paymentCardId ?? x.identityId)
            : identityOrder.get(x.identityId);
        return idIdx ?? 99;
      });
      const aMin = Math.min(...aIndices);
      const bMin = Math.min(...bIndices);
      if (aMin !== bMin) return aMin - bMin;
      if (a.hasPaid !== b.hasPaid) return Number(b.hasPaid) - Number(a.hasPaid);
      return a.serviceName.localeCompare(b.serviceName);
    });
  }, [filteredBindings, visibleIdentities, identityMap, graphMode, language]);

  const identityBindingCounts = useMemo(() => {
    const counts = new Map<string, { total: number; paid: number }>();
    for (const card of visibleIdentities) {
      const linked = getBindingsForIdentity(filteredBindings, card);
      counts.set(card.id, {
        total: linked.length,
        paid: linked.filter((item) => Boolean(item.binding.subscription?.isPaid)).length,
      });
    }
    return counts;
  }, [visibleIdentities, filteredBindings]);

  const isolation = useMemo(() => {
    if (!focused) {
      return {
        active: false,
        identityIds: new Set<string>(),
        serviceIds: new Set<string>(),
        edgeIds: new Set<string>(),
      };
    }

    const identityIds = new Set<string>();
    const serviceIds = new Set<string>();
    const edgeIds = new Set<string>();

    if (focused.kind === 'identity') {
      identityIds.add(focused.id);
      for (const edge of edges) {
        if (edge.identityId === focused.id) {
          edgeIds.add(edge.id);
          serviceIds.add(edge.serviceId);
        }
      }
    } else {
      serviceIds.add(focused.serviceId);
      for (const edge of edges) {
        if (edge.serviceId === focused.serviceId) {
          edgeIds.add(edge.id);
          identityIds.add(edge.identityId);
        }
      }
    }

    return { active: true, identityIds, serviceIds, edgeIds };
  }, [focused, edges]);

  const hoverPreview = useMemo(() => {
    if (isolation.active || !hovered) {
      return {
        active: false,
        identityIds: new Set<string>(),
        serviceIds: new Set<string>(),
        edgeIds: new Set<string>(),
      };
    }

    const identityIds = new Set<string>();
    const serviceIds = new Set<string>();
    const edgeIds = new Set<string>();

    if (hovered.kind === 'identity') {
      identityIds.add(hovered.id);
      for (const edge of edges) {
        if (edge.identityId === hovered.id) {
          edgeIds.add(edge.id);
          serviceIds.add(edge.serviceId);
        }
      }
    } else {
      serviceIds.add(hovered.serviceId);
      for (const edge of edges) {
        if (edge.serviceId === hovered.serviceId) {
          edgeIds.add(edge.id);
          identityIds.add(edge.identityId);
        }
      }
    }

    return { active: true, identityIds, serviceIds, edgeIds };
  }, [isolation.active, hovered, edges]);

  useEffect(() => {
    if (!focused) return;
    if (focused.kind === 'identity' && !visibleIdentityIds.has(focused.id)) {
      setFocused(null);
    } else if (
      focused.kind === 'service' &&
      !serviceGroups.some((g) => g.serviceId === focused.serviceId)
    ) {
      setFocused(null);
    }
  }, [focused, visibleIdentityIds, serviceGroups]);

  const recomputeEdges = useCallback(() => {
    const container = canvasRef.current;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const width = containerRect.width;
    const height = containerRect.height;

    setCanvasSize((prev) =>
      Math.abs(prev.width - width) < 0.5 && Math.abs(prev.height - height) < 0.5
        ? prev
        : { width, height },
    );

    const nextMeasured: MeasuredEdge[] = [];
    const totalCount = edges.length;

    edges.forEach((edge, idx) => {
      const leftEl = leftAnchorRefs.current.get(edge.identityId);
      const rightEl = rightAnchorRefs.current.get(edge.serviceId);
      if (!leftEl || !rightEl) return;

      const lRect = leftEl.getBoundingClientRect();
      const rRect = rightEl.getBoundingClientRect();

      const x1 = lRect.left + lRect.width / 2 - containerRect.left;
      const y1 = lRect.top + lRect.height / 2 - containerRect.top;
      const x2 = rRect.left + rRect.width / 2 - containerRect.left;
      const y2 = rRect.top + rRect.height / 2 - containerRect.top;

      const spanX = Math.max(12, x2 - x1);
      const handle = spanX < 64 ? spanX * 0.52 : Math.max(28, spanX * 0.46);
      const path = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + handle).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - handle).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;

      const tPos =
        focused?.kind === 'service'
          ? edge.edgeKind === 'billing'
            ? 0.37
            : totalCount > 1 && idx % 2 === 1
              ? 0.41
              : 0.38
          : totalCount > 1 && idx % 2 === 1
            ? 0.65
            : 0.61;
      const inv = 1 - tPos;
      const c1x = x1 + handle;
      const c2x = x2 - handle;
      const labelX =
        inv * inv * inv * x1 +
        3 * inv * inv * tPos * c1x +
        3 * inv * tPos * tPos * c2x +
        tPos * tPos * tPos * x2;
      const labelY =
        inv * inv * inv * y1 +
        3 * inv * inv * tPos * y1 +
        3 * inv * tPos * tPos * y2 +
        tPos * tPos * tPos * y2;

      const identity = identityMap.get(edge.identityId);
      const strokeColor =
        edge.edgeKind === 'billing'
          ? getBillingStrokeColor(isDark)
          : getEdgeColor(identity?.cardTheme ?? 'titanium', isDark);

      nextMeasured.push({
        ...edge,
        x1,
        y1,
        x2,
        y2,
        path,
        labelX,
        labelY,
        strokeColor,
      });
    });

    setMeasuredEdges(nextMeasured);
  }, [edges, identityMap, isDark, focused?.kind]);

  useLayoutEffect(() => {
    let raf1 = 0;
    let raf2 = 0;

    const scheduleMeasure = () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      raf1 = requestAnimationFrame(() => {
        recomputeEdges();
        raf2 = requestAnimationFrame(recomputeEdges);
      });
    };

    scheduleMeasure();

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => scheduleMeasure())
        : null;

    if (observer && canvasRef.current) {
      observer.observe(canvasRef.current);
    }

    const onViewportChange = () => scheduleMeasure();
    window.addEventListener('resize', onViewportChange, { passive: true });
    window.addEventListener('scroll', onViewportChange, { passive: true });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      observer?.disconnect();
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange);
    };
  }, [
    recomputeEdges,
    visibleIdentities.length,
    serviceGroups.length,
    privacyMode,
    language,
    graphMode,
    paidOnly,
    selectedCategory,
  ]);

  const handleToggleIdentityFocus = (id: string) => {
    onClearExternalFocus?.();
    setFocused((prev) =>
      prev?.kind === 'identity' && prev.id === id ? null : { kind: 'identity', id },
    );
  };

  const handleToggleServiceFocus = (serviceId: string) => {
    onClearExternalFocus?.();
    setFocused((prev) =>
      prev?.kind === 'service' && prev.serviceId === serviceId
        ? null
        : { kind: 'service', serviceId },
    );
  };

  const handleResetFocus = () => {
    setFocused(null);
    onClearExternalFocus?.();
  };

  const focusedIdentity: IdentityCard | null =
    focused?.kind === 'identity' ? (identityMap.get(focused.id) ?? null) : null;

  const focusedService: ServiceNodeGroup | null =
    focused?.kind === 'service'
      ? (serviceGroups.find((g) => g.serviceId === focused.serviceId) ?? null)
      : null;

  const hasSufficientCorridorForPills = canvasSize.width >= 660;

  if (identities.length === 0 || bindings.length === 0) {
    return (
      <section className="mx-auto max-w-[1120px] px-4 pb-28 pt-5 sm:px-6 sm:pb-12 sm:pt-6">
        <div className="liquid-glass rounded-[24px] border border-black/[0.07] bg-white/82 p-10 text-center dark:border-white/[0.08] dark:bg-[#121216]/78">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-black/[0.045] text-[#111113] dark:bg-white/[0.06] dark:text-[#FAFAFA]">
            <Network className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <h2 className="text-lg font-semibold tracking-tight text-[#111113] dark:text-[#FAFAFA]">
            {t('graphEmptyTitle')}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs text-zinc-500 dark:text-zinc-400">
            {t('graphEmptyDesc')}
          </p>
          {identities.length > 0 && onOpenQuickPick && (
            <button
              type="button"
              onClick={() => onOpenQuickPick(identities[0]?.id)}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#111113] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-zinc-200"
            >
              <Sparkles className="h-4 w-4" />
              {t('quickPickAddApp')}
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[1120px] px-3 pb-32 pt-3 sm:px-6 sm:pb-8 sm:pt-5">
      {/* Compact Single-Screen Header & Balanced Mobile/Desktop Filters */}
      <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-xl sm:text-[22px] font-semibold tracking-[-0.025em] text-[#111113] dark:text-[#FAFAFA]">
              {t('graphTitle')}
            </h1>
            <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#8E8E98]">
              {edges.length} {language === 'zh' ? '条链路' : 'links'}
            </span>
          </div>

          {isolation.active && (
            <button
              type="button"
              onClick={handleResetFocus}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#111113] px-2.5 text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-colors hover:bg-zinc-800 sm:hidden dark:border dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-[#FAFAFA] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] dark:hover:bg-white/[0.18]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('graphResetFocus')}
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {/* Graph Mode Switcher: Full-width 3-column pill on mobile, inline on sm+ */}
          {hasBankCards && (
            <div
              role="group"
              aria-label={language === 'zh' ? '图谱视图模式' : 'Graph link mode'}
              data-testid="graph-mode-switcher"
              className="grid w-full grid-cols-3 h-8.5 items-center rounded-xl bg-black/[0.045] p-0.5 sm:inline-flex sm:w-auto dark:bg-white/[0.05]"
            >
              {(
                [
                  { id: 'all' as const, label: t('graphModeAll') },
                  { id: 'login' as const, label: t('graphModeLogin') },
                  { id: 'billing' as const, label: t('graphModeBilling') },
                ]
              ).map((mode) => {
                const active = graphMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    data-testid={`graph-mode-${mode.id}`}
                    onClick={() => setGraphMode(mode.id)}
                    className={`relative inline-flex h-7.5 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'text-white dark:text-[#FAFAFA]'
                        : 'text-[#52525B] hover:text-[#111113] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="graph-mode-pill"
                        transition={prefersReducedMotion ? { duration: 0 } : SPRING_FAST}
                        className="absolute inset-0 rounded-lg bg-[#111113] shadow-2xs dark:bg-white/[0.14] dark:ring-1 dark:ring-inset dark:ring-white/[0.14]"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      {mode.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Balanced Row 2 on Mobile: Paid Only Toggle + Category Dropdown */}
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            {/* Paid Only Toggle */}
            <div
              role="group"
              aria-label={language === 'zh' ? '订阅筛选' : 'Subscription filter'}
              className="inline-flex h-8.5 items-center rounded-xl bg-black/[0.045] p-0.5 dark:bg-white/[0.06]"
            >
              <button
                type="button"
                onClick={() => setPaidOnly(false)}
                className={`relative inline-flex h-7.5 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors ${
                  !paidOnly
                    ? 'text-[#111113] dark:text-[#FAFAFA]'
                    : 'text-[#52525B] hover:text-[#111113] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                }`}
              >
                {!paidOnly && (
                  <motion.span
                    layoutId="graph-paid-filter-pill"
                    transition={prefersReducedMotion ? { duration: 0 } : SPRING_FAST}
                    className="absolute inset-0 rounded-lg bg-white shadow-2xs dark:bg-white/[0.14]"
                  />
                )}
                <span className="relative z-10">{t('filterAll')}</span>
              </button>

              <button
                type="button"
                onClick={() => setPaidOnly(true)}
                className={`relative inline-flex h-7.5 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors ${
                  paidOnly
                    ? 'text-[#111113] dark:text-[#FAFAFA]'
                    : 'text-[#52525B] hover:text-[#111113] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                }`}
              >
                {paidOnly && (
                  <motion.span
                    layoutId="graph-paid-filter-pill"
                    transition={prefersReducedMotion ? { duration: 0 } : SPRING_FAST}
                    className="absolute inset-0 rounded-lg bg-white shadow-2xs dark:bg-white/[0.14]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  {t('filterPaidOnly')}
                </span>
              </button>
            </div>

            {/* Category Popover Dropdown */}
            {availableCategories.length > 1 && (
              <div ref={categoryDropdownRef} className="relative">
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={isCategoryMenuOpen}
                  aria-label={t('cat_all')}
                  data-testid="graph-category-trigger"
                  onClick={() => setIsCategoryMenuOpen((open) => !open)}
                  className={`inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-all ${
                    selectedCategory !== 'all' || isCategoryMenuOpen
                      ? 'border-black/22 bg-white text-[#111113] dark:border-white/25 dark:bg-[#1A1A21] dark:text-[#FAFAFA]'
                      : 'border-black/[0.08] bg-white/80 text-[#52525B] hover:border-black/18 hover:text-[#111113] dark:border-white/[0.09] dark:bg-[#121216]/85 dark:text-[#A1A1AA] dark:hover:border-white/18 dark:hover:text-[#FAFAFA]'
                  }`}
                >
                  <Filter className="h-3.5 w-3.5 opacity-75" />
                  <span className="max-w-[110px] truncate">
                    {selectedCategory === 'all'
                      ? t('cat_all')
                      : getCategoryLabel(language, selectedCategory)}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 opacity-65 transition-transform duration-200 ${
                      isCategoryMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {isCategoryMenuOpen && (
                    <motion.div
                      role="listbox"
                      aria-label={t('cat_all')}
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                      transition={prefersReducedMotion ? { duration: 0 } : SPRING_FAST}
                      className="glass-pop absolute right-0 top-10 z-40 min-w-[180px] origin-top-right overflow-hidden rounded-2xl p-1.5"
                    >
                      {(
                        [
                          { id: 'all' as const, label: t('cat_all') },
                          ...availableCategories.map((cat) => ({
                            id: cat.id,
                            label: getCategoryLabel(language, cat.id),
                          })),
                        ]
                      ).map((option) => {
                        const isOptionSelected = selectedCategory === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            role="option"
                            aria-selected={isOptionSelected}
                            onClick={() => {
                              setSelectedCategory(option.id);
                              setIsCategoryMenuOpen(false);
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                              isOptionSelected
                                ? 'bg-black/[0.06] font-semibold text-[#111113] dark:bg-white/[0.1] dark:text-[#FAFAFA]'
                                : 'text-zinc-600 hover:bg-black/[0.04] hover:text-[#111113] dark:text-zinc-300 dark:hover:bg-white/[0.06] dark:hover:text-[#FAFAFA]'
                            }`}
                          >
                            <span className="truncate">{option.label}</span>
                            {isOptionSelected && (
                              <Check className="h-3.5 w-3.5 shrink-0 text-[#111113] dark:text-[#FAFAFA]" />
                            )}
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {isolation.active && (
              <button
                type="button"
                onClick={handleResetFocus}
                className="hidden sm:inline-flex h-8.5 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#111113] px-3 text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-colors hover:bg-zinc-800 dark:border dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-[#FAFAFA] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] dark:hover:bg-white/[0.18]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t('graphResetFocus')}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Contextual Floating Focus Strip when a Node is Isolated */}
      <AnimatePresence initial={false}>
        {isolation.active && (focusedIdentity || focusedService) && (
          <motion.div
            key="graph-focus-strip"
            initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={prefersReducedMotion ? { duration: 0 } : SPRING_FAST}
            className="mb-3 flex flex-col gap-2 rounded-2xl border border-black/[0.08] bg-white/90 px-3 py-2.5 shadow-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2.5 sm:px-3.5 sm:py-2 dark:border-white/[0.1] dark:bg-[#14141A]/90"
          >
            <div className="flex min-w-0 items-center justify-between gap-2 sm:justify-start">
              <div className="flex min-w-0 items-center gap-2.5">
                {focusedIdentity ? (
                  <>
                    <IdentityLogoBadge identity={focusedIdentity} size="xs" />
                    <div className="min-w-0 flex flex-wrap items-baseline gap-x-2">
                      <span className="truncate text-sm font-semibold text-[#111113] dark:text-[#FAFAFA]">
                        {focusedIdentity.label}
                      </span>
                      <span className="truncate font-mono text-xs text-[#71717A] dark:text-[#8E8E98]">
                        <ScrambleText
                          text={formatIdentityIdentifier(
                            focusedIdentity.identifier,
                            focusedIdentity.type,
                            privacyMode,
                            { last4: focusedIdentity.cardLast4, compact: true },
                          )}
                          triggerKey={privacyMode}
                        />
                      </span>
                      <span className="text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
                        ·{' '}
                        {focusedIdentity.type === 'bank'
                          ? t('bankBoundSubsCount', { count: isolation.serviceIds.size })
                          : t('graphConnectedCount', { count: isolation.serviceIds.size })}
                      </span>
                    </div>
                  </>
                ) : focusedService ? (
                  <>
                    <ServiceBadge
                      serviceId={focusedService.serviceId}
                      serviceName={focusedService.serviceName}
                      serviceDomain={focusedService.serviceDomain}
                      size="xs"
                    />
                    <div className="min-w-0 flex flex-wrap items-baseline gap-x-2">
                      <span className="truncate text-sm font-semibold text-[#111113] dark:text-[#FAFAFA]">
                        {focusedService.serviceName}
                      </span>
                      <span className="truncate text-xs text-[#52525B] dark:text-[#A1A1AA]">
                        {focusedService.bindings
                          .map((b) => {
                            const owner = identityMap.get(b.identityId);
                            const payCard = b.subscription?.paymentCardId
                              ? identityMap.get(b.subscription.paymentCardId)
                              : undefined;
                            const parts: string[] = [];
                            if (owner) {
                              parts.push(
                                `${owner.label} (${getAuthMethodLabel(language, b.authMethod)})`,
                              );
                            }
                            if (payCard) {
                              parts.push(
                                `${t('billingChipPrefix')}: ${payCard.bankName || payCard.label}`,
                              );
                            }
                            return parts.join(' → ');
                          })
                          .filter(Boolean)
                          .join(' / ')}
                      </span>
                    </div>
                  </>
                ) : null}
              </div>

              <button
                type="button"
                onClick={handleResetFocus}
                aria-label={t('graphResetFocus')}
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-black/[0.06] hover:text-[#111113] sm:hidden dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {focusedIdentity && onJumpToWallet && (
                <button
                  type="button"
                  onClick={() => onJumpToWallet(focusedIdentity.id)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-black/[0.05] px-2.5 text-xs font-medium text-[#111113] transition-colors hover:bg-black/[0.09] dark:bg-white/[0.07] dark:text-[#FAFAFA] dark:hover:bg-white/[0.12]"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  {language === 'zh' ? '在卡包查看' : 'Open Wallet'}
                </button>
              )}
              {focusedIdentity && onOpenMigration && (
                <button
                  type="button"
                  onClick={() => onOpenMigration(focusedIdentity.id)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-500/18 dark:border-amber-400/25 dark:bg-amber-400/12 dark:text-amber-300"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {focusedIdentity.type === 'bank'
                    ? t('bankMigrationTitle')
                    : t('migrationChecklist')}
                </button>
              )}
              {focusedService && focusedService.bindings[0] && onJumpToWallet && (
                <button
                  type="button"
                  onClick={() =>
                    onJumpToWallet(
                      focusedService.bindings[0].identityId,
                      focusedService.bindings[0].id,
                    )
                  }
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-black/[0.05] px-2.5 text-xs font-medium text-[#111113] transition-colors hover:bg-black/[0.09] dark:bg-white/[0.07] dark:text-[#FAFAFA] dark:hover:bg-white/[0.12]"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  {language === 'zh' ? '定位详情' : 'Inspect'}
                </button>
              )}
              <button
                type="button"
                onClick={handleResetFocus}
                aria-label={t('graphResetFocus')}
                className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-black/[0.06] hover:text-[#111113] sm:flex dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Single-Screen Bipartite Canvas */}
      <div
        ref={canvasRef}
        onClick={(e) => {
          if (e.target === e.currentTarget && isolation.active) {
            handleResetFocus();
          }
        }}
        className="dot-matrix-bg relative overflow-hidden rounded-[24px] border border-black/[0.07] bg-white/78 p-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_18px_44px_-28px_rgba(0,0,0,0.12)] backdrop-blur-xl sm:p-5 dark:border-white/[0.08] dark:bg-[#0B0B0F]/84 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_24px_60px_-28px_rgba(0,0,0,0.85)]"
      >
        {/* Prominent Top Legend Bar (Compact 1-row on mobile, full descriptive on sm+) */}
        <div
          data-testid="graph-top-legend"
          className="relative z-20 mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] pb-2 text-xs text-[#52525B] sm:mb-3.5 sm:pb-2.5 dark:border-white/[0.07] dark:text-[#A1A1AA]"
        >
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 sm:gap-x-5 sm:gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 sm:gap-2">
              <span className="inline-block h-0.5 w-4 rounded-full bg-[#27272A] sm:w-5 dark:bg-[#E4E4E7]" />
              <span className="sm:hidden">{language === 'zh' ? '直注' : 'Direct'}</span>
              <span className="hidden sm:inline">
                {language === 'zh' ? '实线 = 直注 / 手机验证' : 'Solid = Direct / SMS'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 sm:gap-2">
              <span className="inline-block h-0 w-4 border-t-2 border-dashed border-zinc-400 sm:w-5 dark:border-zinc-400" />
              <GitBranch className="hidden h-3.5 w-3.5 opacity-75 sm:inline" />
              <span className="sm:hidden">OAuth</span>
              <span className="hidden sm:inline">
                {language === 'zh' ? '灰虚线 = OAuth 授权' : 'Gray Dashed = OAuth'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 sm:gap-2">
              <span className="inline-block h-0 w-4 border-t-2 border-dashed border-amber-500 sm:w-5" />
              <CreditCard className="hidden h-3.5 w-3.5 text-amber-600 sm:inline dark:text-amber-400" />
              <span className="sm:hidden">{language === 'zh' ? '银行扣款' : 'Auto-Debit'}</span>
              <span className="hidden sm:inline">
                {language === 'zh' ? '金虚线 = 银行自动扣款' : 'Gold Dashed = Auto-Debit'}
              </span>
            </span>
          </div>
          <span className="hidden md:inline text-xs text-[#71717A] dark:text-[#8E8E98]">
            {language === 'zh'
              ? '点击任意节点隔离路径 · ESC 恢复'
              : 'Click any node to isolate · ESC resets'}
          </span>
        </div>

        {/* SVG Real-Time Cubic Bezier Energy-Flow Layer */}
        {canvasSize.width > 0 && canvasSize.height > 0 && (
          <svg
            width={canvasSize.width}
            height={canvasSize.height}
            viewBox={`0 0 ${canvasSize.width} ${canvasSize.height}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 overflow-visible"
          >
            <defs>
              <style>{`
                @keyframes dash-flow {
                  from { stroke-dashoffset: 32; }
                  to { stroke-dashoffset: 0; }
                }
                .identideck-energy-flow {
                  animation: dash-flow 1.15s linear infinite;
                }
                @media (prefers-reduced-motion: reduce) {
                  .identideck-energy-flow {
                    animation: none;
                  }
                }
              `}</style>
            </defs>

            {measuredEdges.map((edge) => {
              const isHighlighted = !isolation.active || isolation.edgeIds.has(edge.id);
              if (isolation.active && isHighlighted) return null;
              if (hoverPreview.active && hoverPreview.edgeIds.has(edge.id)) return null;

              const isBilling = edge.edgeKind === 'billing';
              const baseOpacity = isolation.active
                ? 0.08
                : hoverPreview.active
                  ? 0.13
                  : isBilling
                    ? isDark
                      ? 0.52
                      : 0.48
                    : edge.isPaid
                      ? isDark
                        ? 0.46
                        : 0.38
                      : isDark
                        ? 0.28
                        : 0.25;

              return (
                <path
                  key={edge.id}
                  d={edge.path}
                  fill="none"
                  stroke={edge.strokeColor}
                  strokeWidth={isBilling ? 1.85 : edge.isPaid ? 1.75 : 1.45}
                  strokeDasharray={
                    isBilling ? '6 4' : edge.isOAuth ? '3 5' : undefined
                  }
                  strokeLinecap="round"
                  opacity={baseOpacity}
                  style={{ transition: 'opacity 180ms ease, stroke-width 180ms ease' }}
                />
              );
            })}

            {hoverPreview.active &&
              measuredEdges
                .filter((edge) => hoverPreview.edgeIds.has(edge.id))
                .map((edge) => {
                  const isBilling = edge.edgeKind === 'billing';
                  return (
                    <g key={`hover-${edge.id}`}>
                      <path
                        d={edge.path}
                        fill="none"
                        stroke={edge.strokeColor}
                        strokeWidth={5.5}
                        strokeLinecap="round"
                        opacity={isDark ? 0.18 : 0.12}
                      />
                      <path
                        d={edge.path}
                        fill="none"
                        stroke={edge.strokeColor}
                        strokeWidth={2.2}
                        strokeDasharray={
                          isBilling ? '6 4' : edge.isOAuth ? '4 4' : undefined
                        }
                        strokeLinecap="round"
                        opacity={0.92}
                      />
                    </g>
                  );
                })}

            {isolation.active &&
              measuredEdges
                .filter((edge) => isolation.edgeIds.has(edge.id))
                .map((edge) => {
                  const isBilling = edge.edgeKind === 'billing';
                  return (
                    <g key={`active-${edge.id}`}>
                      <path
                        d={edge.path}
                        fill="none"
                        stroke={isBilling ? '#10B981' : edge.strokeColor}
                        strokeWidth={8}
                        strokeLinecap="round"
                        opacity={isDark ? 0.24 : 0.16}
                      />
                      <path
                        d={edge.path}
                        fill="none"
                        stroke={edge.strokeColor}
                        strokeWidth={2.4}
                        strokeLinecap="round"
                        opacity={0.95}
                      />
                      <path
                        d={edge.path}
                        fill="none"
                        stroke={isBilling ? '#34D399' : '#FFFFFF'}
                        strokeWidth={1.7}
                        strokeDasharray="6 10"
                        strokeLinecap="round"
                        opacity={isDark ? 0.92 : 0.82}
                        className="identideck-energy-flow"
                      />
                      <circle
                        cx={edge.x1}
                        cy={edge.y1}
                        r={3.5}
                        fill={edge.strokeColor}
                        stroke={isDark ? '#0B0B0F' : '#FFFFFF'}
                        strokeWidth={1.5}
                      />
                      <circle
                        cx={edge.x2}
                        cy={edge.y2}
                        r={3.5}
                        fill={isBilling ? '#10B981' : edge.strokeColor}
                        stroke={isDark ? '#0B0B0F' : '#FFFFFF'}
                        strokeWidth={1.5}
                      />
                    </g>
                  );
                })}
          </svg>
        )}

        {/* Inline Floating Edge Labels when Isolated */}
        {isolation.active && hasSufficientCorridorForPills && (
          <div className="pointer-events-none absolute inset-0 z-30">
            {measuredEdges
              .filter((edge) => isolation.edgeIds.has(edge.id))
              .map((edge) => {
                const isBilling = edge.edgeKind === 'billing';
                const authLabel =
                  edge.binding.authMethod === 'direct'
                    ? language === 'zh'
                      ? '直注'
                      : 'Direct'
                    : edge.binding.authMethod === 'phone_otp'
                      ? 'SMS OTP'
                      : edge.binding.authMethod === 'google'
                        ? 'Google OAuth'
                        : edge.binding.authMethod === 'apple'
                          ? 'Apple ID'
                          : edge.binding.authMethod === 'github'
                            ? 'GitHub OAuth'
                            : language === 'zh'
                              ? '微信登录'
                              : 'WeChat';
                const priceTag = formatPriceOnly(edge.binding, language);

                return (
                  <div
                    key={`pill-${edge.id}`}
                    style={{
                      left: `${edge.labelX}px`,
                      top: `${edge.labelY}px`,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                  >
                    <div
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-0.5 text-xs font-medium shadow-xs backdrop-blur-md ${
                        isBilling
                          ? 'border-amber-500/35 bg-white/95 text-amber-900 dark:border-amber-400/35 dark:bg-[#161411]/95 dark:text-amber-200'
                          : 'border-black/[0.08] bg-white/95 text-[#111113] dark:border-white/[0.12] dark:bg-[#141419]/95 dark:text-[#FAFAFA]'
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: isBilling ? '#F59E0B' : edge.strokeColor,
                        }}
                      />
                      <span>{isBilling ? t('billingChipPrefix') : authLabel}</span>
                      {isBilling && priceTag && (
                        <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                          {priceTag}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {/* Column Headers */}
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && isolation.active) handleResetFocus();
          }}
          className="relative z-20 mb-2 grid grid-cols-[64px_minmax(0,1fr)] gap-x-10 sm:grid-cols-[minmax(0,0.92fr)_minmax(0,1.18fr)] sm:gap-x-16 md:gap-x-28 lg:gap-x-40"
        >
          <span className="whitespace-nowrap px-1 text-xs font-semibold tracking-wide text-[#71717A] uppercase dark:text-[#8E8E98]">
            {graphMode === 'billing'
              ? `${t('bankCardType')} (${visibleIdentities.length})`
              : t('graphIdentitiesCol', { count: visibleIdentities.length })}
          </span>
          <span className="px-1 text-xs font-semibold tracking-wide text-[#71717A] uppercase dark:text-[#8E8E98]">
            {t('graphAppsCol', { count: serviceGroups.length })}
          </span>
        </div>

        {/* Empty Filter Result */}
        {serviceGroups.length === 0 || visibleIdentities.length === 0 ? (
          <div className="relative z-20 py-12 text-center">
            <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
              {language === 'zh'
                ? '当前筛选条件下暂无匹配的绑定服务'
                : 'No bound apps match the current filter'}
            </p>
            <button
              type="button"
              onClick={() => {
                setGraphMode('all');
                setPaidOnly(false);
                setSelectedCategory('all');
              }}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#111113] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-zinc-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {language === 'zh' ? '清除筛选' : 'Clear Filters'}
            </button>
          </div>
        ) : (
          /* Single-Screen Bipartite Columns (Zero-Truncation 136px+1fr on Mobile, 0.92fr+1.18fr on sm+) */
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget && isolation.active) handleResetFocus();
            }}
            className="relative z-20 grid grid-cols-[64px_minmax(0,1fr)] items-start gap-x-10 sm:grid-cols-[minmax(0,0.92fr)_minmax(0,1.18fr)] sm:gap-x-16 md:gap-x-28 lg:gap-x-40"
          >
            {/* LEFT COLUMN: Compact Identity & Bank Nodes */}
            <div className="flex min-w-0 flex-col gap-2 sm:gap-2.5">
              {visibleIdentities.map((card) => {
                const isBank = card.type === 'bank';
                const stats = identityBindingCounts.get(card.id) ?? { total: 0, paid: 0 };
                const isSelected =
                  focused?.kind === 'identity' && focused.id === card.id;
                const isConnected =
                  !isolation.active || isolation.identityIds.has(card.id);
                const isHoverLinked =
                  hoverPreview.active && hoverPreview.identityIds.has(card.id);
                const cardOpacity = isolation.active
                  ? isConnected
                    ? 1
                    : 0.32
                  : hoverPreview.active
                    ? isHoverLinked
                      ? 1
                      : 0.58
                    : 1;
                const formattedId = formatIdentityIdentifier(
                  card.identifier,
                  card.type,
                  privacyMode,
                  { last4: card.cardLast4, compact: true },
                );
                const accentStroke = isBank
                  ? getBillingStrokeColor(isDark)
                  : getEdgeColor(card.cardTheme, isDark);

                return (
                  <button
                    key={card.id}
                    type="button"
                    data-graph-identity={card.id}
                    data-identity-type={card.type}
                    onClick={() => handleToggleIdentityFocus(card.id)}
                    onMouseEnter={() => setHovered({ kind: 'identity', id: card.id })}
                    onMouseLeave={() =>
                      setHovered((prev) =>
                        prev?.kind === 'identity' && prev.id === card.id ? null : prev,
                      )
                    }
                    style={{ opacity: cardOpacity }}
                    className={`group relative flex w-full cursor-pointer flex-col rounded-xl border px-1 py-2 text-left backdrop-blur-xl transition-all duration-200 sm:px-3 sm:py-2.5 ${
                      isSelected
                        ? isBank
                          ? 'border-amber-500/45 bg-white shadow-sm ring-1 ring-amber-500/20 dark:border-amber-400/45 dark:bg-[#171614] dark:ring-amber-400/20'
                          : 'border-black/25 bg-white shadow-sm ring-1 ring-black/10 dark:border-white/30 dark:bg-[#17171C] dark:ring-white/15'
                        : isHoverLinked
                          ? 'border-black/20 bg-white dark:border-white/24 dark:bg-[#16161B]'
                          : 'border-black/[0.07] bg-white/88 hover:border-black/15 hover:bg-white dark:border-white/[0.08] dark:bg-[#121216]/88 dark:hover:border-white/18 dark:hover:bg-[#16161B]'
                    }`}
                  >
                    <div className="flex flex-col items-center gap-1 sm:flex-row sm:gap-2.5">
                      <IdentityLogoBadge identity={card} size="xs" />

                      <div className="w-full min-w-0 flex-1">
                        <div className="flex items-center justify-center gap-1.5 sm:justify-between">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span
                              className="hidden sm:inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: accentStroke }}
                            />
                            <span className="line-clamp-2 [overflow-wrap:anywhere] text-center text-[10.5px] leading-[1.25] font-semibold tracking-tight text-[#111113] sm:line-clamp-none sm:truncate sm:[overflow-wrap:normal] sm:text-left sm:text-[13px] sm:leading-snug dark:text-[#FAFAFA]">
                              {card.label}
                            </span>
                          </div>
                          <span className="hidden sm:inline shrink-0 font-mono text-xs tabular-nums text-[#71717A] dark:text-[#8E8E98]">
                            {stats.total}
                          </span>
                        </div>

                        <p className="hidden sm:block mt-0.5 truncate font-mono text-xs text-[#71717A] dark:text-[#8E8E98]">
                          <ScrambleText text={formattedId} triggerKey={privacyMode} />
                        </p>
                      </div>
                    </div>

                    {/* Right-Edge Precision Anchor Dot */}
                    <span
                      ref={(el) => {
                        if (el) leftAnchorRefs.current.set(card.id, el);
                        else leftAnchorRefs.current.delete(card.id);
                      }}
                      className="pointer-events-none absolute top-1/2 -right-[5px] h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 border-white transition-transform duration-200 dark:border-[#0B0B0F]"
                      style={{
                        backgroundColor: accentStroke,
                        transform: isSelected
                          ? 'translateY(-50%) scale(1.28)'
                          : 'translateY(-50%)',
                      }}
                    />
                  </button>
                );
              })}
            </div>

            {/* RIGHT COLUMN: Single-Row Compact Service Strips (Zero-Truncation on 430px & 10+ Nodes in 1 Desktop Screen!) */}
            <div className="flex min-w-0 flex-col gap-1.5">
              {serviceGroups.map((group) => {
                const isSelected =
                  focused?.kind === 'service' && focused.serviceId === group.serviceId;
                const isConnected =
                  !isolation.active || isolation.serviceIds.has(group.serviceId);
                const isHoverLinked =
                  hoverPreview.active && hoverPreview.serviceIds.has(group.serviceId);
                const nodeOpacity = isolation.active
                  ? isConnected
                    ? 1
                    : 0.32
                  : hoverPreview.active
                    ? isHoverLinked
                      ? 1
                      : 0.58
                    : 1;
                const primaryBinding = group.bindings[0];
                const priceTagDesktop = primaryBinding
                  ? formatPriceOnly(primaryBinding, language, true)
                  : null;
                const priceTagMobile = primaryBinding
                  ? formatPriceOnly(primaryBinding, language, false)
                  : null;
                const isMultiAccount = group.bindings.length > 1;
                const primaryAuth = primaryBinding?.authMethod ?? 'direct';
                const authShort =
                  primaryAuth === 'google'
                    ? 'Google'
                    : primaryAuth === 'apple'
                      ? 'Apple ID'
                      : primaryAuth === 'github'
                        ? 'GitHub'
                        : primaryAuth === 'wechat'
                          ? language === 'zh'
                            ? '微信'
                            : 'WeChat'
                          : primaryAuth === 'phone_otp'
                            ? 'SMS'
                            : language === 'zh'
                              ? '直注'
                              : 'Direct';

                return (
                  <div
                    key={group.serviceId}
                    data-graph-service={group.serviceId}
                    onMouseEnter={() =>
                      setHovered({ kind: 'service', serviceId: group.serviceId })
                    }
                    onMouseLeave={() =>
                      setHovered((prev) =>
                        prev?.kind === 'service' && prev.serviceId === group.serviceId
                          ? null
                          : prev,
                      )
                    }
                    style={{ opacity: nodeOpacity }}
                    className={`group relative rounded-xl border backdrop-blur-xl transition-all duration-200 ${
                      isSelected
                        ? 'border-black/25 bg-white shadow-sm ring-1 ring-black/10 dark:border-white/30 dark:bg-[#17171C] dark:ring-white/15'
                        : isHoverLinked
                          ? 'border-black/20 bg-white dark:border-white/24 dark:bg-[#16161B]'
                          : 'border-black/[0.07] bg-white/88 hover:border-black/15 hover:bg-white dark:border-white/[0.08] dark:bg-[#121216]/88 dark:hover:border-white/18 dark:hover:bg-[#16161B]'
                    }`}
                  >
                    {/* Subtle GPU Perimeter Beam for Urgent Renewals (<= 2d) */}
                    {group.soonestRenewal?.urgency === 'urgent' && (
                      <span aria-hidden="true" className="urgent-border-beam" />
                    )}

                    {/* Left-Edge Precision Anchor Dot */}
                    <span
                      ref={(el) => {
                        if (el) rightAnchorRefs.current.set(group.serviceId, el);
                        else rightAnchorRefs.current.delete(group.serviceId);
                      }}
                      className="pointer-events-none absolute top-1/2 -left-[5px] h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 border-white bg-zinc-400 transition-colors dark:border-[#0B0B0F] dark:bg-zinc-500"
                      style={{
                        backgroundColor:
                          isSelected || (isolation.active && isConnected)
                            ? isDark
                              ? '#FAFAFA'
                              : '#111113'
                            : undefined,
                      }}
                    />

                    {/* Compact Single-Row Strip (44px mobile touch height / 42px desktop) */}
                    <button
                      type="button"
                      onClick={() => handleToggleServiceFocus(group.serviceId)}
                      className="flex h-[44px] sm:h-[42px] w-full cursor-pointer items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111113] dark:focus-visible:ring-[#FAFAFA]"
                    >
                      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                        <ServiceBadge
                          serviceId={group.serviceId}
                          serviceName={group.serviceName}
                          serviceDomain={group.serviceDomain}
                          size="xs"
                        />
                        <span className="truncate text-xs sm:text-[13px] font-semibold tracking-tight text-[#111113] dark:text-[#FAFAFA]">
                          {group.serviceName}
                        </span>
                        {isMultiAccount && (
                          <span className="shrink-0 font-mono text-xs font-semibold text-amber-700 dark:text-amber-300">
                            ×{group.bindings.length}
                          </span>
                        )}
                        <span className="hidden md:inline shrink-0 text-xs text-[#71717A] dark:text-[#8E8E98]">
                          · {authShort}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 pr-0 sm:pr-5">
                        {group.soonestRenewal &&
                          (group.soonestRenewal.urgency === 'urgent' ||
                            group.soonestRenewal.urgency === 'soon') && (
                            <span
                              data-testid={`graph-renewal-chip-${group.serviceId}`}
                              className={`hidden sm:inline font-mono text-xs font-medium ${
                                group.soonestRenewal.urgency === 'urgent'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {formatRenewalRelative(
                                group.soonestRenewal,
                                language,
                                true,
                              )}
                            </span>
                          )}

                        {priceTagMobile && (
                          <span className="sm:hidden text-xs font-semibold tracking-tight tabular-nums text-emerald-700 dark:text-emerald-300">
                            {priceTagMobile}
                          </span>
                        )}
                        {priceTagDesktop && (
                          <span className="hidden sm:inline font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                            {priceTagDesktop}
                          </span>
                        )}
                      </div>
                    </button>

                    {/* Subtle Hover Quick-Edit Action */}
                    {onEditBinding && primaryBinding && !isMultiAccount && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditBinding(primaryBinding);
                        }}
                        aria-label={t('editBinding')}
                        title={t('editBinding')}
                        className="absolute top-1/2 right-1.5 hidden h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-zinc-400 opacity-0 transition-all hover:bg-black/[0.06] hover:text-[#111113] group-hover:opacity-100 focus:opacity-100 sm:flex dark:hover:bg-white/[0.1] dark:hover:text-[#FAFAFA]"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
