import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
} from 'framer-motion';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Database,
  Eye,
  EyeOff,
  Globe,
  Landmark,
  Menu,
  Moon,
  Network,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  WalletCards,
  X,
} from 'lucide-react';
import { useT } from '../i18n/translations';
import {
  computeSubscriptionTotals,
  getBindingsForIdentity,
  useVaultStore,
} from '../store/useVaultStore';
import type { IdentityCard, ThemeMode } from '../types/vault';
import { formatIdentityIdentifier } from '../utils/mask';
import { formatAmount } from '../utils/money';
import { usePrefersReducedMotion } from './MotionPrimitives';
import { VariableWeightWave } from './MicroMechanical';
import { IdentityLogoBadge } from './ServiceBadge';

export interface TopBarProps {
  onOpenSearch: () => void;
  onOpenSync: () => void;
  onOpenMobileSidebar: () => void;
  onReplayIntro?: () => void;
  onSelectCard?: (card: IdentityCard) => void;
  onSelectView?: (viewId: 'wallet' | 'graph' | 'subscriptions') => void;
  onAddBank?: (bankId?: string) => void;
  onOpenEcosystem?: () => void;
  isOffline?: boolean;
  offlineReady?: boolean;
}

type HoverMenuId = 'wallet' | 'banks';

const SHOWCASE_BANKS = [
  { id: 'maybank', name: 'Maybank', logo: '/bank-logos/maybank.webp' },
  { id: 'gxbank', name: 'GXBank', logo: '/bank-logos/gxbank.webp' },
  { id: 'rytbank', name: 'Ryt Bank', logo: '/bank-logos/rytbank.webp' },
  { id: 'kafbank', name: 'KAF Digital', logo: '/bank-logos/kafbank.webp' },
  { id: 'cimb', name: 'CIMB', logo: '/bank-logos/cimb.webp' },
  { id: 'wise', name: 'Wise', logo: '/bank-logos/wise.webp' },
  { id: 'boostbank', name: 'Boost Bank', logo: '/bank-logos/boostbank.webp' },
  { id: 'aeonbank', name: 'AEON Bank', logo: '/bank-logos/aeonbank.webp' },
] as const;

interface ViewTransitionLike {
  ready: Promise<void>;
  finished?: Promise<void>;
}

type DocumentWithTransition = Document & {
  startViewTransition?: (callback: () => void) => ViewTransitionLike;
};

const SPRING_TAB = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
};

export function TopBar({
  onOpenSearch,
  onOpenSync,
  onOpenMobileSidebar,
  onReplayIntro,
  onSelectCard,
  onSelectView,
  onAddBank,
  onOpenEcosystem,
  isOffline = false,
  offlineReady = false,
}: TopBarProps) {
  const { t, language } = useT();
  const prefersReducedMotion = usePrefersReducedMotion();

  const activeView = useVaultStore((s) => s.activeView);
  const setActiveView = useVaultStore((s) => s.setActiveView);
  const identities = useVaultStore((s) => s.identities);
  const bindings = useVaultStore((s) => s.bindings);
  const selectedIdentityId = useVaultStore((s) => s.selectedIdentityId);
  const setSelectedIdentityId = useVaultStore((s) => s.setSelectedIdentityId);
  const privacyMode = useVaultStore((s) => s.privacyMode);
  const togglePrivacyMode = useVaultStore((s) => s.togglePrivacyMode);
  const theme = useVaultStore((s) => s.theme);
  const setTheme = useVaultStore((s) => s.setTheme);
  const setLanguage = useVaultStore((s) => s.setLanguage);
  const isDemoData = useVaultStore((s) => s.isDemoData);
  const clearDemoData = useVaultStore((s) => s.clearDemoData);
  const resetDemoData = useVaultStore((s) => s.resetDemoData);
  const syncStatus = useVaultStore((s) => s.syncStatus);
  const syncConfig = useVaultStore((s) => s.syncConfig);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [confirmLoadDemo, setConfirmLoadDemo] = useState(false);
  useEffect(() => {
    if (!isSettingsOpen) setConfirmLoadDemo(false);
  }, [isSettingsOpen]);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const settingsRef = useRef<HTMLDivElement | null>(null);

  // Scroll-Reactive Sticky Glass Header state
  const { scrollY, scrollYProgress } = useScroll();
  const smoothScrollProgress = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 34,
    restDelta: 0.001,
  });
  const [isScrolled, setIsScrolled] = useState(false);
  const [showStickyCard, setShowStickyCard] = useState(false);
  const [isScrollable, setIsScrollable] = useState(false);

  // Desktop Spring Hover Quick-Jump Menu state (with 140ms diagonal leave grace)
  const [openHoverMenu, setOpenHoverMenu] = useState<HoverMenuId | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const suppressHoverUntilRef = useRef<number>(0);
  const hoverMenuRef = useRef<HTMLDivElement | null>(null);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const nextScrolled = latest > 24;
    const nextStickyCard = latest > 210;
    setIsScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
    setShowStickyCard((prev) => (prev === nextStickyCard ? prev : nextStickyCard));
  });

  useEffect(() => {
    const syncScrollState = () => {
      const y = window.scrollY || 0;
      setIsScrolled(y > 24);
      setShowStickyCard(y > 210);
      setIsScrollable(
        document.documentElement.scrollHeight - window.innerHeight > 32,
      );
    };

    // ResizeObserver reports once right after the browser lays the page out, so the
    // first sync costs nothing; calling it here directly forced a layout of the
    // freshly rendered view (e.g. the whole graph) in the middle of the switch.
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(syncScrollState)
        : null;
    if (!ro) syncScrollState();
    ro?.observe(document.documentElement);
    window.addEventListener('resize', syncScrollState, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncScrollState);
    };
  }, [activeView, identities.length, bindings.length]);

  const cancelHoverClose = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  const dismissHoverMenu = (suppressMs = 280) => {
    cancelHoverClose();
    suppressHoverUntilRef.current = performance.now() + suppressMs;
    setOpenHoverMenu(null);
    if (
      typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement &&
      hoverMenuRef.current?.contains(document.activeElement)
    ) {
      document.activeElement.blur();
    }
  };

  const handleHoverEnter = (id: HoverMenuId) => {
    if (performance.now() < suppressHoverUntilRef.current) return;
    cancelHoverClose();
    setIsSettingsOpen(false);
    setOpenHoverMenu(id);
  };

  const handleHoverLeave = () => {
    cancelHoverClose();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setOpenHoverMenu(null);
      hoverCloseTimerRef.current = null;
    }, 140);
  };

  useEffect(() => {
    setOpenHoverMenu(null);
  }, [activeView]);

  useEffect(() => {
    return () => {
      if (hoverCloseTimerRef.current !== null) {
        window.clearTimeout(hoverCloseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!openHoverMenu) return;
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpenHoverMenu(null);
    };
    const handlePointerDown = (ev: globalThis.MouseEvent) => {
      if (hoverMenuRef.current && !hoverMenuRef.current.contains(ev.target as Node)) {
        setOpenHoverMenu(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [openHoverMenu]);

  const activeIdentity = useMemo(
    () =>
      identities.find((c) => c.id === selectedIdentityId) ??
      identities[0] ??
      null,
    [identities, selectedIdentityId],
  );

  const activeStickySpendLabel = useMemo(() => {
    if (!activeIdentity) return '';
    const subtotals = computeSubscriptionTotals(bindings, activeIdentity.id, identities);
    // Pick the currency with the largest monthly spend (not just the first in
    // MYR/USD/CNY/SGD order), and hint when more currencies are hidden.
    const recurring = subtotals.filter((s) => s.monthlyTotal > 0);
    const primary = [...recurring].sort((a, b) => b.monthlyTotal - a.monthlyTotal)[0];
    if (primary) {
      const cycleSuffix = language === 'zh' ? '/月' : '/mo';
      const more = recurring.length > 1 ? ` +${recurring.length - 1}` : '';
      return `${primary.currency} ${formatAmount(primary.monthlyTotal, { fixed: true })}${cycleSuffix}${more}`;
    }
    return activeIdentity.label;
  }, [activeIdentity, bindings, identities, language]);

  const identityLinkCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const card of identities) {
      map.set(card.id, getBindingsForIdentity(bindings, card).length);
    }
    return map;
  }, [identities, bindings]);

  const navigateView = (viewId: 'wallet' | 'graph' | 'subscriptions') => {
    dismissHoverMenu();
    if (onSelectView) {
      onSelectView(viewId);
    } else if (viewId === 'wallet' || viewId === 'graph') {
      setActiveView(viewId);
    }
  };

  const selectCardFromMenu = (card: IdentityCard) => {
    dismissHoverMenu();
    if (onSelectCard) {
      onSelectCard(card);
    } else {
      setSelectedIdentityId(card.id);
      setActiveView('wallet');
    }
  };

  const handleAddBankFromMenu = (bankId?: string) => {
    dismissHoverMenu();
    onAddBank?.(bankId);
  };

  const handleOpenEcosystemFromMenu = () => {
    dismissHoverMenu();
    onOpenEcosystem?.();
  };

  const showMobileStickyPill = Boolean(
    showStickyCard && activeView === 'wallet' && activeIdentity,
  );

  useEffect(() => {
    if (!confirmClearDemo) return;
    const timer = window.setTimeout(() => setConfirmClearDemo(false), 3200);
    return () => window.clearTimeout(timer);
  }, [confirmClearDemo]);

  useEffect(() => {
    if (!isSettingsOpen) return;
    const handlePointerDown = (ev: globalThis.MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(ev.target as Node)) {
        setIsSettingsOpen(false);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setIsSettingsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSettingsOpen]);

  const applyThemeWithTransition = (
    nextTheme: ThemeMode,
    e: MouseEvent<HTMLButtonElement>,
  ) => {
    if (nextTheme === theme) return;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const doc = document as DocumentWithTransition;
    if (reducedMotion || typeof doc.startViewTransition !== 'function') {
      document.documentElement.classList.add('theme-fallback-transition');
      setTheme(nextTheme);
      window.setTimeout(() => {
        document.documentElement.classList.remove('theme-fallback-transition');
      }, 280);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
    const y = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    document.documentElement.classList.add('theme-circle-transition');
    const transition = doc.startViewTransition(() => {
      flushSync(() => {
        setTheme(nextTheme);
      });
    });

    const cleanupThemeClass = () => {
      document.documentElement.classList.remove('theme-circle-transition');
    };

    transition.ready
      .then(() => {
        const anim = document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 380,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        );
        anim.finished.finally(cleanupThemeClass);
      })
      .catch(cleanupThemeClass);

    transition.finished?.finally(cleanupThemeClass);
  };

  const handleThemeToggle = (e: MouseEvent<HTMLButtonElement>) => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    applyThemeWithTransition(nextTheme, e);
  };

  const hasCloudConfig = Boolean(syncConfig.token.trim());
  const statusDot = (() => {
    if (isOffline) {
      return {
        dotClass: 'bg-amber-500',
        title: language === 'zh' ? '离线运行中 · 本地存储可用' : 'Offline · Local Vault Active',
      };
    }
    if (syncStatus === 'conflict' || syncStatus === 'error') {
      return {
        dotClass: 'bg-amber-500',
        title: syncStatus === 'conflict' ? t('syncConflict') : t('syncError'),
      };
    }
    if (syncStatus === 'syncing') {
      return {
        dotClass: 'bg-fg animate-pulse',
        title: t('syncSyncing'),
      };
    }
    if (syncStatus === 'synced' || (hasCloudConfig && syncConfig.lastSyncedAt)) {
      return {
        dotClass: 'bg-emerald-500',
        title: t('syncSynced'),
      };
    }
    return {
      dotClass: offlineReady ? 'bg-emerald-500' : 'bg-emerald-500/75',
      title: language === 'zh' ? '本地离线可用 · 点击配置加密同步' : 'Offline Ready · Click for E2EE Sync',
    };
  })();

  return (
    <>
      {/* Scroll-Reactive Sticky Liquid Glass Header */}
      <header
        data-scrolled={isScrolled ? 'true' : 'false'}
        className={`sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-200 safe-pt ${
          isScrolled
            ? 'border-black/[0.1] bg-[#F5F5F7]/80 glass-host [--glass-host-blur:28px] shadow-[0_8px_28px_-14px_rgba(0,0,0,0.16)] dark:border-white/[0.12] dark:bg-[#09090D]/78 dark:shadow-[0_12px_32px_-12px_rgba(0,0,0,0.85)]'
            : 'border-black/[0.06] bg-[#F5F5F7]/85 glass-host dark:border-white/[0.07] dark:bg-[#050507]/85'
        }`}
      >
        <div className="relative flex h-13 sm:h-14 items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-5">
          {/* Left: Mobile Drawer Trigger + Minimalist Brand Emblem + Quiet Inline Demo Badge */}
          <div className="flex min-w-0 items-center gap-1 sm:gap-2.5">
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              aria-label={language === 'zh' ? '打开导航侧边栏' : 'Open sidebar navigation'}
              data-testid="mobile-menu-trigger"
              className="hit-area inline-flex lg:hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-fg-2 transition-colors hover:bg-black/[0.06] hover:text-fg dark:hover:bg-white/[0.08]"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>

            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <div className="relative flex h-7 w-7 sm:h-7.5 sm:w-7.5 shrink-0 items-center justify-center rounded-[26%] bg-fg text-white shadow-2xs ring-1 ring-inset ring-white/15 dark:text-[#09090B] dark:ring-black/10">
                <svg
                  viewBox="0 0 28 28"
                  fill="none"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <rect
                    x="6"
                    y="5.5"
                    width="16"
                    height="9.5"
                    rx="2.6"
                    fill="currentColor"
                    fillOpacity="0.28"
                  />
                  <path
                    d="M6.8 11.2H18.9L22.5 14.8V20.2C22.5 21.4 21.5 22.4 20.3 22.4H7.2C6 22.4 5 21.4 5 20.2V13C5 12 5.8 11.2 6.8 11.2Z"
                    fill="currentColor"
                  />
                  <rect
                    x="8.2"
                    y="14.9"
                    width="4.6"
                    height="3.6"
                    rx="0.9"
                    fill="#F59E0B"
                  />
                </svg>
              </div>
              <span className="shrink-0 whitespace-nowrap text-[14px] sm:text-[15px] font-semibold tracking-tight text-fg">
                <VariableWeightWave text={t('appName')} trigger="hover" />
              </span>

              {/* Whisper-Quiet Monochrome Demo Tag w/ Safe 2-Tap Clear Confirmation */}
              {isDemoData && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirmClearDemo) {
                      setConfirmClearDemo(false);
                      clearDemoData();
                    } else {
                      setConfirmClearDemo(true);
                    }
                  }}
                  data-testid="clear-demo-btn"
                  title={
                    confirmClearDemo
                      ? language === 'zh'
                        ? '再次点击清空示例数据'
                        : 'Click again to clear demo data'
                      : t('demoBannerText')
                  }
                  className={`hit-area ${
                    showMobileStickyPill ? 'hidden sm:inline-flex' : 'inline-flex'
                  } h-5.5 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-1.5 text-xs font-medium transition-colors ${
                    confirmClearDemo
                      ? 'border-amber-500/40 bg-amber-500/12 text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/14 dark:text-amber-200'
                      : 'border-black/[0.07] bg-transparent text-[#71717A] hover:border-black/16 hover:bg-black/[0.04] hover:text-[#111113] dark:border-white/[0.08] dark:bg-transparent dark:text-[#71717A] dark:hover:border-white/18 dark:hover:bg-white/[0.06] dark:hover:text-[#D4D4D8]'
                  }`}
                >
                  <span>
                    {confirmClearDemo
                      ? language === 'zh'
                        ? '确认清空?'
                        : 'Clear?'
                      : t('demoBadgeShort')}
                  </span>
                  {!confirmClearDemo && <X className="h-2.5 w-2.5 opacity-55" />}
                </button>
              )}
            </div>
          </div>

          {/* Center (< lg): Scroll-Reactive Active Card Context Pill (Tap to Smooth-Scroll Top) */}
          <div className="flex min-w-0 flex-1 items-center justify-center lg:hidden">
            <AnimatePresence initial={false}>
              {showMobileStickyPill && activeIdentity && (
                <motion.button
                  key="sticky-card-context"
                  type="button"
                  data-testid="sticky-card-context"
                  onClick={() =>
                    window.scrollTo({
                      top: 0,
                      behavior: prefersReducedMotion ? 'auto' : 'smooth',
                    })
                  }
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.1 }
                      : { type: 'spring', stiffness: 440, damping: 34 }
                  }
                  aria-label={
                    language === 'zh'
                      ? `返回顶部 · ${activeIdentity.label}`
                      : `Scroll to top · ${activeIdentity.label}`
                  }
                  className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/90 px-2 py-1 text-xs font-semibold text-fg shadow-2xs transition-colors hover:border-black/15 hover:bg-white sm:px-2.5 dark:border-white/[0.12] dark:bg-white/[0.08] dark:hover:border-white/20 dark:hover:bg-white/[0.12]"
                >
                  <IdentityLogoBadge identity={activeIdentity} size="micro" />
                  <span className="hidden sm:inline max-w-[116px] truncate font-medium text-fg-2">
                    {activeIdentity.label}
                  </span>
                  <span className="truncate whitespace-nowrap tabular-nums tracking-tight">
                    {activeStickySpendLabel}
                  </span>
                  <ChevronUp className="hidden sm:inline h-3.5 w-3.5 shrink-0 opacity-60" />
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          {/* Center (Desktop lg+): Whisper-Quiet Non-Redundant Spring Hover Capsule (Quick Cards + 52 Banks Atlas) */}
          <nav
            ref={hoverMenuRef}
            aria-label={language === 'zh' ? '快捷跳转菜单' : 'Quick-jump navigation'}
            data-testid="topbar-hover-menu"
            onMouseLeave={handleHoverLeave}
            onBlur={(ev) => {
              if (!hoverMenuRef.current?.contains(ev.relatedTarget as Node | null)) {
                setOpenHoverMenu(null);
              }
            }}
            className="absolute left-1/2 hidden -translate-x-1/2 lg:flex items-center rounded-full border border-black/[0.06] bg-white/60 p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] glass-host [--glass-host-blur:12px] dark:border-white/[0.08] dark:bg-white/[0.03] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
          >
            {/* 1. Quick-Switch Card Trigger + Hover Mega-Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => handleHoverEnter('wallet')}
            >
              <button
                type="button"
                data-testid="hover-menu-trigger-wallet"
                aria-haspopup="menu"
                aria-expanded={openHoverMenu === 'wallet'}
                onFocus={(ev) => {
                  if (ev.currentTarget.matches(':focus-visible')) {
                    handleHoverEnter('wallet');
                  }
                }}
                onClick={() => navigateView('wallet')}
                className={`relative inline-flex h-7.5 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-medium transition-colors ${
                  openHoverMenu === 'wallet'
                    ? 'font-semibold text-fg'
                    : 'text-fg-2 hover:text-fg'
                }`}
              >
                {openHoverMenu === 'wallet' && (
                  <motion.span
                    layoutId={prefersReducedMotion ? undefined : 'topbar-hover-highlight'}
                    transition={prefersReducedMotion ? { duration: 0 } : SPRING_TAB}
                    className="pointer-events-none absolute inset-0 rounded-full bg-black/[0.055] dark:bg-white/[0.09]"
                  />
                )}
                <WalletCards className="relative z-10 h-3.5 w-3.5 opacity-75" />
                <span className="relative z-10">
                  {language === 'zh' ? '速切卡片' : 'Quick Cards'}
                </span>
                <ChevronDown
                  className={`relative z-10 h-3 w-3 opacity-55 transition-transform duration-200 ${
                    openHoverMenu === 'wallet' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {openHoverMenu === 'wallet' && (
                  <motion.div
                    role="menu"
                    aria-label={language === 'zh' ? '卡包快速切换' : 'Quick-jump cards'}
                    data-testid="hover-menu-panel-wallet"
                    onMouseEnter={cancelHoverClose}
                    onMouseLeave={handleHoverLeave}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 460, damping: 34 }
                    }
                    className="glass-pop absolute left-0 top-10 z-50 w-[320px] origin-top-left rounded-2xl p-2"
                  >
                    {/* Invisible diagonal hover bridge */}
                    <span
                      aria-hidden="true"
                      className="absolute -top-3 inset-x-0 h-3"
                    />
                    <div className="mb-1.5 flex items-center justify-between px-2 py-1">
                      <span className="text-xs font-semibold text-fg">
                        {language === 'zh' ? '快捷切换身份与银行卡' : 'Quick-Jump Cards'}
                      </span>
                      <span className="text-xs tabular-nums text-fg-3">
                        {identities.length}
                      </span>
                    </div>

                    {identities.length === 0 ? (
                      <div className="px-2 py-4 text-center text-xs text-fg-3">
                        {language === 'zh' ? '暂无卡片，前往卡包添加' : 'No cards yet'}
                      </div>
                    ) : (
                      <div className="max-h-[292px] space-y-0.5 overflow-y-auto pr-0.5">
                        {identities.map((card) => {
                          const isCurrent =
                            activeView === 'wallet' && card.id === activeIdentity?.id;
                          const linkCount = identityLinkCounts.get(card.id) ?? 0;
                          const maskedSub = formatIdentityIdentifier(
                            card.identifier,
                            card.type,
                            privacyMode,
                            { last4: card.cardLast4, compact: true },
                          );
                          return (
                            <button
                              key={card.id}
                              type="button"
                              role="menuitem"
                              onClick={() => selectCardFromMenu(card)}
                              className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-2 py-2 text-left transition-colors ${
                                isCurrent
                                  ? 'bg-black/[0.06] text-fg dark:bg-white/[0.1]'
                                  : 'text-fg hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <IdentityLogoBadge identity={card} size="xxs" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate text-xs font-semibold">
                                      {card.label}
                                    </span>
                                    {isCurrent && (
                                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-fg" />
                                    )}
                                  </div>
                                  <div className="truncate text-xs text-fg-3">
                                    {maskedSub}
                                  </div>
                                </div>
                              </div>
                              <span className="shrink-0 text-xs tabular-nums text-fg-2">
                                {language === 'zh' ? `${linkCount} 项` : `${linkCount}`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 2. 52 Banks Ecosystem Trigger + Iconic Real Logo Showcase Dropdown + Full Atlas Sheet */}
            <div
              className="relative"
              onMouseEnter={() => handleHoverEnter('banks')}
            >
              <button
                type="button"
                data-testid="hover-menu-trigger-banks"
                aria-haspopup="menu"
                aria-expanded={openHoverMenu === 'banks'}
                onFocus={(ev) => {
                  if (ev.currentTarget.matches(':focus-visible')) {
                    handleHoverEnter('banks');
                  }
                }}
                onClick={handleOpenEcosystemFromMenu}
                className={`relative inline-flex h-7.5 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-medium transition-colors ${
                  openHoverMenu === 'banks'
                    ? 'font-semibold text-fg'
                    : 'text-fg-2 hover:text-fg'
                }`}
              >
                {openHoverMenu === 'banks' && (
                  <motion.span
                    layoutId={prefersReducedMotion ? undefined : 'topbar-hover-highlight'}
                    transition={prefersReducedMotion ? { duration: 0 } : SPRING_TAB}
                    className="pointer-events-none absolute inset-0 rounded-full bg-black/[0.055] dark:bg-white/[0.09]"
                  />
                )}
                <Landmark className="relative z-10 h-3.5 w-3.5 opacity-75" />
                <span className="relative z-10">
                  {language === 'zh' ? '52 银行生态' : '52 Banks'}
                </span>
                <ChevronDown
                  className={`relative z-10 h-3 w-3 opacity-55 transition-transform duration-200 ${
                    openHoverMenu === 'banks' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {openHoverMenu === 'banks' && (
                  <motion.div
                    role="menu"
                    aria-label={language === 'zh' ? '52 家真实银行生态' : '52 Real Bank Ecosystem'}
                    data-testid="hover-menu-panel-banks"
                    onMouseEnter={cancelHoverClose}
                    onMouseLeave={handleHoverLeave}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 460, damping: 34 }
                    }
                    className="glass-pop absolute right-0 top-10 z-50 w-[348px] origin-top-right rounded-2xl p-3"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -top-3 inset-x-0 h-3"
                    />
                    <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
                      <div>
                        <div className="text-xs font-semibold text-fg">
                          {language === 'zh'
                            ? '52 家真实银行卡面 · 18 家数字银行'
                            : '52 Real Bank Cards · 18 Digital Banks'}
                        </div>
                        <div className="mt-0.5 text-xs text-fg-3">
                          {language === 'zh'
                            ? '马来西亚、新加坡、中国与全球主流发卡行原生支持'
                            : 'Malaysia, SG, CN & global issuers with 1:1 card art'}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {SHOWCASE_BANKS.map((bank) => (
                        <button
                          key={bank.id}
                          type="button"
                          role="menuitem"
                          onClick={() => handleAddBankFromMenu(bank.id)}
                          className="flex cursor-pointer items-center gap-2 rounded-xl border border-black/[0.06] bg-black/[0.02] px-2 py-1.5 text-left transition-colors hover:border-black/15 hover:bg-black/[0.05] dark:border-white/[0.07] dark:bg-white/[0.03] dark:hover:border-white/18 dark:hover:bg-white/[0.07]"
                        >
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[26%] bg-white ring-1 ring-inset ring-black/[0.08] dark:ring-white/[0.14]">
                            <img
                              src={bank.logo}
                              alt={bank.name}
                              loading="eager"
                              decoding="async"
                              className="h-full w-full object-cover"
                            />
                          </span>
                          <span className="truncate text-xs font-medium text-fg">
                            {bank.name}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        data-testid="hover-menu-open-atlas-btn"
                        onClick={handleOpenEcosystemFromMenu}
                        className="inline-flex h-8.5 cursor-pointer items-center justify-center gap-1 rounded-xl border border-black/[0.08] bg-white px-2.5 text-xs font-medium text-[#111113] transition-colors hover:border-black/18 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-[#E4E4E7] dark:hover:border-white/20 dark:hover:bg-white/[0.08]"
                      >
                        <span>{language === 'zh' ? '浏览实体卡墙' : 'Card Atlas'}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        data-testid="hover-menu-add-bank-btn"
                        onClick={() => handleAddBankFromMenu()}
                        className="inline-flex h-8.5 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#111113] px-2.5 text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-colors hover:bg-zinc-800 dark:border dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-[#FAFAFA] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] dark:hover:bg-white/[0.18]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{language === 'zh' ? '添加银行卡' : 'Add Bank'}</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>

          {/* Right: Quiet Cmd+K Search + Privacy Mask + Offline/Sync Status Dot + Theme & Settings */}
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
            {/* Quiet Cmd+K Search Trigger */}
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label={t('searchShortcut')}
              data-testid="topbar-search-trigger"
              className="hidden sm:inline-flex h-8 w-8 sm:h-8.5 sm:w-auto items-center justify-center sm:gap-2 rounded-lg border border-black/[0.08] bg-white/75 sm:px-2.5 text-xs font-medium text-fg-2 transition-colors hover:border-black/15 hover:bg-white hover:text-fg dark:border-white/[0.09] dark:bg-white/[0.04] dark:hover:border-white/18 dark:hover:bg-white/[0.08]"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('searchShortcut')}</span>
              <kbd className="hidden md:inline-block rounded border border-black/[0.08] bg-black/[0.03] px-1.5 py-0.5 font-mono text-xs leading-none font-medium text-fg-2 dark:border-white/[0.1] dark:bg-white/[0.06]">
                ⌘K
              </kbd>
            </button>

            {/* Privacy Mask Toggle (expands clear status badge on sm+ when active) */}
            <button
              type="button"
              onClick={togglePrivacyMode}
              aria-pressed={privacyMode}
              aria-label={privacyMode ? t('privacyModeOn') : t('privacyModeOff')}
              title={privacyMode ? t('privacyModeOn') : t('privacyModeOff')}
              data-testid="privacy-toggle"
              className={`hit-area tactile-press inline-flex h-8 sm:h-8.5 items-center justify-center gap-1.5 rounded-lg border transition-colors ${
                privacyMode
                  ? 'w-8 sm:w-auto sm:px-2.5 border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/16 dark:text-emerald-300'
                  : 'w-8 sm:w-8.5 border-transparent text-fg-2 hover:bg-black/[0.05] hover:text-fg dark:hover:bg-white/[0.07]'
              }`}
            >
              {prefersReducedMotion ? (
                privacyMode ? (
                  <EyeOff className="h-4 w-4 shrink-0" />
                ) : (
                  <Eye className="h-4 w-4 shrink-0" />
                )
              ) : (
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={privacyMode ? 'privacy-on' : 'privacy-off'}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
                    className="inline-flex items-center justify-center"
                  >
                    {privacyMode ? (
                      <EyeOff className="h-4 w-4 shrink-0" />
                    ) : (
                      <Eye className="h-4 w-4 shrink-0" />
                    )}
                  </motion.span>
                </AnimatePresence>
              )}
              {privacyMode && (
                <span className="hidden xl:inline text-xs font-medium whitespace-nowrap">
                  {language === 'zh' ? '隐私中' : 'Masked'}
                </span>
              )}
            </button>

            {/* Offline / E2EE Sync Status Dot */}
            <button
              type="button"
              onClick={onOpenSync}
              aria-label={statusDot.title}
              title={statusDot.title}
              data-testid="sync-trigger"
              className="hit-area inline-flex h-8 w-7 sm:h-8.5 sm:w-8.5 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
            >
              <span className="relative flex h-2 w-2 items-center justify-center">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${statusDot.dotClass} opacity-80`}
                />
              </span>
            </button>

            {/* Quiet Theme Toggle (hidden on narrow mobile, always inside Settings) */}
            <button
              type="button"
              onClick={handleThemeToggle}
              aria-label={theme === 'dark' ? t('switchToLight') : t('switchToDark')}
              title={theme === 'dark' ? t('switchToLight') : t('switchToDark')}
              data-testid="theme-toggle"
              className="hidden sm:inline-flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-lg text-fg-2 transition-colors hover:bg-black/[0.05] hover:text-fg dark:hover:bg-white/[0.07]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {/* Quiet Settings Gear Popover */}
            <div ref={settingsRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setOpenHoverMenu(null);
                  setIsSettingsOpen((prev) => !prev);
                }}
                aria-haspopup="menu"
                aria-expanded={isSettingsOpen}
                aria-label={language === 'zh' ? '设置' : 'Settings'}
                title={language === 'zh' ? '设置' : 'Settings'}
                data-testid="settings-trigger"
                className={`hit-area inline-flex h-8 w-8 sm:h-8.5 sm:w-8.5 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                  isSettingsOpen
                    ? 'bg-[#111113] text-white dark:bg-white/[0.14] dark:text-[#FAFAFA] dark:ring-1 dark:ring-inset dark:ring-white/[0.14]'
                    : 'text-fg-2 hover:bg-black/[0.05] hover:text-fg dark:hover:bg-white/[0.07]'
                }`}
              >
                <Settings
                  className={`h-4 w-4 transition-transform duration-300 ${
                    isSettingsOpen ? 'rotate-45' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {isSettingsOpen && (
                  <motion.div
                    role="menu"
                    aria-label={language === 'zh' ? '应用设置' : 'App Settings'}
                    data-testid="settings-popover"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 460, damping: 34 }
                    }
                    className="glass-pop absolute right-0 top-10.5 z-50 w-[276px] origin-top-right overflow-hidden rounded-2xl p-3"
                  >
                    <div className="mb-2.5 flex items-center justify-between px-1">
                      <span className="text-xs font-semibold tracking-tight text-fg">
                        {language === 'zh' ? '偏好与数据设置' : 'Preferences & Data'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsSettingsOpen(false)}
                        aria-label={language === 'zh' ? '关闭设置' : 'Close settings'}
                        className="hit-area inline-flex h-6 w-6 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-black/[0.06] hover:text-fg dark:hover:bg-white/[0.08]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {/* Appearance Theme Switch */}
                      <div className="rounded-xl bg-black/[0.03] p-2 dark:bg-white/[0.04]">
                        <div className="mb-1.5 flex items-center gap-1.5 px-0.5 text-xs font-medium text-fg-2">
                          {theme === 'dark' ? (
                            <Moon className="h-3.5 w-3.5" />
                          ) : (
                            <Sun className="h-3.5 w-3.5" />
                          )}
                          <span>{language === 'zh' ? '外观模式' : 'Appearance'}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1 rounded-lg bg-black/[0.045] p-0.5 dark:bg-white/[0.05]">
                          {(
                            [
                              { id: 'light', label: language === 'zh' ? '浅色陶瓷' : 'Light', Icon: Sun },
                              { id: 'dark', label: language === 'zh' ? '黑曜深色' : 'Dark', Icon: Moon },
                            ] as const
                          ).map(({ id, label, Icon }) => {
                            const active = theme === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={(ev) => applyThemeWithTransition(id, ev)}
                                className={`inline-flex h-7.5 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-all ${
                                  active
                                    ? 'bg-white text-[#111113] shadow-2xs dark:bg-[#FAFAFA] dark:text-[#09090B]'
                                    : 'text-fg-2 hover:text-fg'
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                                <span>{label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Language Switch */}
                      <div className="rounded-xl bg-black/[0.03] p-2 dark:bg-white/[0.04]">
                        <div className="mb-1.5 flex items-center gap-1.5 px-0.5 text-xs font-medium text-fg-2">
                          <Globe className="h-3.5 w-3.5" />
                          <span>{language === 'zh' ? '界面语言' : 'Language'}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1 rounded-lg bg-black/[0.045] p-0.5 dark:bg-white/[0.05]">
                          {(
                            [
                              { id: 'zh', label: '简体中文' },
                              { id: 'en', label: 'English' },
                            ] as const
                          ).map(({ id, label }) => {
                            const active = language === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                data-testid={id === 'en' ? 'lang-toggle' : undefined}
                                onClick={() => setLanguage(id)}
                                className={`inline-flex h-7.5 items-center justify-center rounded-md text-xs font-medium transition-all ${
                                  active
                                    ? 'bg-white text-[#111113] shadow-2xs dark:bg-[#FAFAFA] dark:text-[#09090B]'
                                    : 'text-fg-2 hover:text-fg'
                                }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Encrypted Sync & JSON Backup */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsSettingsOpen(false);
                          onOpenSync();
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium text-fg transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Database className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                          <span>
                            {language === 'zh' ? '加密同步与 JSON 备份' : 'Encrypted Sync & Backup'}
                          </span>
                        </span>
                        <span className={`h-2 w-2 rounded-full ${statusDot.dotClass}`} />
                      </button>

                      {/* 52 Banks & Identity Assets Atlas */}
                      {onOpenEcosystem && (
                        <button
                          type="button"
                          data-testid="settings-open-atlas-btn"
                          onClick={() => {
                            setIsSettingsOpen(false);
                            onOpenEcosystem();
                          }}
                          className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium text-fg transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Landmark className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                            <span>
                              {language === 'zh' ? '52 银行与身份卡面图鉴' : '52 Banks & Cards Atlas'}
                            </span>
                          </span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
                        </button>
                      )}

                      {/* Replay Vibe Coding Intro */}
                      {onReplayIntro && (
                        <button
                          type="button"
                          data-testid="replay-intro-btn"
                          onClick={() => {
                            setIsSettingsOpen(false);
                            onReplayIntro();
                          }}
                          className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-fg transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                          <span>{t('replayVibeIntro')}</span>
                        </button>
                      )}

                      {/* Demo Data Action */}
                      <div className="border-t border-black/[0.06] pt-2 dark:border-white/[0.07]">
                        {isDemoData ? (
                          <button
                            type="button"
                            onClick={() => {
                              clearDemoData();
                              setIsSettingsOpen(false);
                            }}
                            className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-amber-700 transition-colors hover:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/12"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>{language === 'zh' ? '清空示例数据，开始记录' : 'Clear demo data'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            data-testid="load-demo-btn"
                            onClick={() => {
                              // Real data would be replaced: ask once (a snapshot is still kept).
                              if (identities.length > 0 && !confirmLoadDemo) {
                                setConfirmLoadDemo(true);
                                return;
                              }
                              resetDemoData();
                              setIsSettingsOpen(false);
                            }}
                            className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                              confirmLoadDemo
                                ? 'bg-amber-500/10 text-amber-800 dark:text-amber-200'
                                : 'text-fg-2 hover:bg-black/[0.04] hover:text-fg dark:hover:bg-white/[0.06]'
                            }`}
                          >
                            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {confirmLoadDemo
                                ? language === 'zh'
                                  ? '再点一次：用示例数据替换当前数据（可在备份里恢复）'
                                  : 'Click again to replace your data with the demo (restorable in Backup)'
                                : language === 'zh'
                                  ? '载入示例数据预览'
                                  : 'Load demo dataset'}
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Compact Keyboard Shortcuts Strip */}
                      <div
                        data-testid="shortcut-hints"
                        className="hidden grid-cols-3 gap-x-2 gap-y-1.5 border-t border-black/[0.06] px-1 pt-2 text-[11px] text-fg-3 sm:grid dark:border-white/[0.07]"
                      >
                        {(
                          [
                            ['⌘K', language === 'zh' ? '搜索' : 'Search'],
                            ['[ ]', language === 'zh' ? '切换卡' : 'Prev/next'],
                            ['1-9', language === 'zh' ? '直达卡' : 'Cards'],
                            ['N', language === 'zh' ? '添加 App' : 'Add apps'],
                            ['G', language === 'zh' ? '关系图' : 'Graph'],
                            ['P', language === 'zh' ? '隐私' : 'Mask'],
                          ] as const
                        ).map(([k, label]) => (
                          <span key={k} className="flex items-center gap-1.5 whitespace-nowrap">
                            <kbd className="min-w-[1.5rem] rounded border border-black/[0.08] bg-black/[0.03] px-1 py-px text-center font-mono text-[10px] leading-4 text-fg-2 dark:border-white/[0.1] dark:bg-white/[0.06]">
                              {k}
                            </kbd>
                            {label}
                          </span>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Whisper-thin 1.5px GPU Scroll Progress Hairline (Monochrome Liquid Silver) */}
        {!prefersReducedMotion && isScrollable && (
          <motion.div
            aria-hidden="true"
            data-testid="topbar-scroll-progress"
            style={{ scaleX: smoothScrollProgress }}
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-left bg-gradient-to-r from-transparent via-[#111113]/50 to-[#111113]/80 transition-opacity duration-200 dark:from-transparent dark:via-white/35 dark:to-white/70 ${
              isScrolled ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
      </header>

      {/* Soft Bottom Gradient Fade Scrim behind Floating Mobile Bottom Tab Bar (< sm) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-22 sm:hidden bg-gradient-to-t from-[#F5F5F7] via-[#F5F5F7]/80 to-transparent dark:from-[#050507] dark:via-[#050507]/80 dark:to-transparent"
      />

      {/* iPhone 17 Pro Max Thumb-First Floating Liquid Glass Bottom Dock (< sm) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        data-testid="mobile-bottom-dock"
        className="pointer-events-none fixed inset-x-4 bottom-3 z-40 sm:hidden pb-[env(safe-area-inset-bottom,0px)]"
      >
        <div className="pointer-events-auto glass-pop mx-auto grid max-w-[348px] grid-cols-3 items-center gap-1 rounded-full p-1.5">
          {(
            [
              { id: 'wallet', label: t('viewWallet'), Icon: WalletCards },
              { id: 'graph', label: t('viewGraph'), Icon: Network },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateView(id)}
                aria-pressed={active}
                className={`relative inline-flex h-11 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors ${
                  active
                    ? 'text-fg'
                    : 'text-fg-2'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-dock-pill"
                    transition={prefersReducedMotion ? { duration: 0 } : SPRING_TAB}
                    className="absolute inset-0 rounded-full bg-white shadow-xs ring-1 ring-black/[0.05] dark:bg-white/[0.14] dark:ring-white/[0.08]"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenSearch}
            aria-label={t('searchShortcut')}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-fg-2 transition-colors active:bg-black/[0.06] dark:active:bg-white/[0.08]"
          >
            <Search className="h-4 w-4" />
            <span>{t('viewSearch')}</span>
          </button>
        </div>
      </nav>
    </>
  );
}
