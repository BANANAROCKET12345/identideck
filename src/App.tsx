import {
  Suspense,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { preloadable } from './utils/preloadable';
import {
  ArrowRightLeft,
  CalendarPlus,
  Cloud,
  CreditCard,
  EyeOff,
  Landmark,
  Languages,
  Moon,
  Network,
  Plus,
  ReceiptText,
  Sun,
  Wallet,
  WifiOff,
} from 'lucide-react';
import type { CommandAction } from './components/CommandSearchModal';
import { SelectionFloatCapsule } from './components/MicroMechanical';
import type { GraphFocusTarget } from './components/RelationshipGraph';
import { Sidebar as SidebarView, type SidebarSelection } from './components/Sidebar';
import { TopBar as TopBarView } from './components/TopBar';
import { UndoToast } from './components/UndoToast';
import { VibeCodingIntro } from './components/VibeCodingIntro';
import { WalletDeck as WalletDeckView } from './components/WalletDeck';
import { useT } from './i18n/translations';
import { useVaultStore } from './store/useVaultStore';
import { getBindingDisplayName } from './data/serviceCatalog';
import { exportRenewalCalendar } from './utils/calendarExport';
import { hasOpenDialogLayer } from './hooks/useDialogLayer';
import { usePressFeedback } from './hooks/usePressFeedback';
import { usePrefersReducedMotion } from './components/MotionPrimitives';
import type { AppBinding, IdentityCard, IdentityType } from './types/vault';

/* --------------------------------------------------------------------------
 * Code splitting: dialogs and the graph view are loaded on first use, and
 * prefetched when the browser is idle so the first open still feels instant
 * (the service worker precaches every chunk for offline use as well).
 * ------------------------------------------------------------------------ */
const loadCommandSearch = () => import('./components/CommandSearchModal');
const loadAtlas = () => import('./components/EcosystemAtlasModal');
const loadIdentityEditor = () => import('./components/IdentityEditorModal');
const loadMigration = () => import('./components/MigrationDrawer');
const loadQuickPick = () => import('./components/QuickPickModal');
const loadGraph = () => import('./components/RelationshipGraph');
const loadSubOverview = () => import('./components/SubscriptionOverviewModal');
const loadSync = () => import('./components/SyncBackupModal');

const CommandSearchModal = preloadable(() => loadCommandSearch().then((m) => m.CommandSearchModal));
const EcosystemAtlasModal = preloadable(() => loadAtlas().then((m) => m.EcosystemAtlasModal));
const IdentityEditorModal = preloadable(() => loadIdentityEditor().then((m) => m.IdentityEditorModal));
const MigrationDrawer = preloadable(() => loadMigration().then((m) => m.MigrationDrawer));
const QuickPickModal = preloadable(() => loadQuickPick().then((m) => m.QuickPickModal));
const RelationshipGraph = preloadable(() => loadGraph().then((m) => memo(m.RelationshipGraph)));
const SubscriptionOverviewModal = preloadable(() => loadSubOverview().then((m) => m.SubscriptionOverviewModal));
const SyncBackupModal = preloadable(() => loadSync().then((m) => m.SyncBackupModal));

// The page shell only re-renders when its own props change. Without this, opening or
// closing any dialog (state held here) re-rendered the whole wallet, and its Framer
// Motion layout rows re-measured the page mid-animation, which made dialogs stutter.
const TopBar = memo(TopBarView);
const Sidebar = memo(SidebarView);
const WalletDeck = memo(WalletDeckView);

const PREFETCHERS = [
  QuickPickModal,
  CommandSearchModal,
  RelationshipGraph,
  MigrationDrawer,
  SubscriptionOverviewModal,
  IdentityEditorModal,
  SyncBackupModal,
  EcosystemAtlasModal,
].map((c) => c.preload);

/** Mounts its children the first time `when` becomes true and keeps them mounted
 *  afterwards, so each dialog keeps its own open/close animations. */
function MountOnFirstOpen({ when, children }: { when: boolean; children: ReactNode }) {
  const [hasOpened, setHasOpened] = useState(when);
  useEffect(() => {
    if (when) setHasOpened(true);
  }, [when]);
  if (!hasOpened && !when) return null;
  return <Suspense fallback={null}>{children}</Suspense>;
}

interface QuickPickModalState {
  isOpen: boolean;
  initialIdentityId: string | null;
  editingBinding: AppBinding | null;
  initialServiceId: string | null;
}

const INITIAL_QUICK_PICK_STATE: QuickPickModalState = {
  isOpen: false,
  initialIdentityId: null,
  editingBinding: null,
  initialServiceId: null,
};

type DocumentWithTransition = Document & {
  startViewTransition?: (callback: () => void) => {
    ready?: Promise<void>;
    finished?: Promise<void>;
    updateCallbackDone?: Promise<void>;
  };
};

const INTRO_SESSION_KEY = 'identideck_vibe_intro_seen_v1';

function shouldShowIntroInitially(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('intro') === '0') return false;
    if (params.get('intro') === '1') return true;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) !== '1';
  } catch {
    return false;
  }
}

export function App() {
  const { language } = useT();
  usePressFeedback(usePrefersReducedMotion());
  const hydrated = useVaultStore((s) => s.hydrated);
  const hydrate = useVaultStore((s) => s.hydrate);
  const activeView = useVaultStore((s) => s.activeView);
  const setActiveView = useVaultStore((s) => s.setActiveView);
  const setSelectedIdentityId = useVaultStore((s) => s.setSelectedIdentityId);
  const selectedIdentityId = useVaultStore((s) => s.selectedIdentityId);
  const identities = useVaultStore((s) => s.identities);
  const bindings = useVaultStore((s) => s.bindings);
  const theme = useVaultStore((s) => s.theme);
  const togglePrivacyMode = useVaultStore((s) => s.togglePrivacyMode);
  const toggleTheme = useVaultStore((s) => s.toggleTheme);
  const toggleLanguage = useVaultStore((s) => s.toggleLanguage);
  const privacyMode = useVaultStore((s) => s.privacyMode);
  // Direction of the last view switch (wallet -> graph slides in from the right,
  // back to the wallet from the left). Derived during render, React's
  // "adjust state when a prop changes" pattern; nothing animates on first load.
  const [viewAnim, setViewAnim] = useState({ view: activeView, cls: '' });
  if (viewAnim.view !== activeView) {
    setViewAnim({ view: activeView, cls: activeView === 'graph' ? 'view-in-fwd' : 'view-in-back' });
  }

  const [isIntroOpen, setIsIntroOpen] = useState<boolean>(shouldShowIntroInitially);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [sidebarSelection, setSidebarSelection] = useState<SidebarSelection>({
    group: 'views',
    id: 'wallet',
  });
  const preSubSelectionRef = useRef<SidebarSelection>({
    group: 'views',
    id: 'wallet',
  });

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchInitialQuery, setSearchInitialQuery] = useState('');
  const [isSyncOpen, setIsSyncOpen] = useState(false);
  const [isSubOverviewOpen, setIsSubOverviewOpen] = useState(false);
  const [isEcosystemOpen, setIsEcosystemOpen] = useState(false);
  const [migrationIdentityId, setMigrationIdentityId] = useState<string | null>(null);
  const [identityEditorState, setIdentityEditorState] = useState<{
    isOpen: boolean;
    editingIdentity: IdentityCard | null;
    defaultType?: IdentityType;
    defaultProviderId?: string;
  }>({ isOpen: false, editingIdentity: null });
  // An app picked in search before any card exists: offered again once a card is saved.
  const pendingBindServiceRef = useRef<string | null>(null);
  const [quickPickState, setQuickPickState] = useState<QuickPickModalState>(
    INITIAL_QUICK_PICK_STATE,
  );
  const [graphFocus, setGraphFocus] = useState<GraphFocusTarget>(null);
  const [highlightedBindingId, setHighlightedBindingId] = useState<string | null>(null);
  const [offlineReady, setOfflineReady] = useState<boolean>(() =>
    typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller),
  );
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  // Smooth native View Transitions API wrapper for Sidebar grouped pill motion
  // (Same-group slides 210ms; cross-group triggers :only-child 180ms pure fade-out/fade-in)
  const runSidebarTransition = useCallback((update: () => void) => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const doc = typeof document !== 'undefined' ? (document as DocumentWithTransition) : null;

    if (!reducedMotion && doc && typeof doc.startViewTransition === 'function') {
      try {
        const vt = doc.startViewTransition(() => {
          flushSync(update);
        });
        vt?.ready?.catch(() => undefined);
        vt?.finished?.catch(() => undefined);
        vt?.updateCallbackDone?.catch(() => undefined);
        return;
      } catch {
        // Fallback if another view transition is already running
      }
    }
    update();
  }, []);

  // Hydrate vault & sync config from IndexedDB on mount
  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Keep sidebar selection coherent if mobile dock switches activeView or a card is removed
  useEffect(() => {
    if (isSubOverviewOpen) return;
    if (activeView === 'graph') {
      setSidebarSelection((prev) =>
        prev.group === 'views' && prev.id === 'graph'
          ? prev
          : { group: 'views', id: 'graph' },
      );
      return;
    }
    setSidebarSelection((prev) => {
      if (prev.group === 'views' && prev.id === 'graph') {
        return { group: 'views', id: 'wallet' };
      }
      if (prev.group !== 'views') {
        const stillExists = identities.some((c) => c.id === prev.id);
        if (!stillExists) {
          return { group: 'views', id: 'wallet' };
        }
      }
      return prev;
    });
  }, [activeView, identities, isSubOverviewOpen]);

  // Keep <html lang> and iOS Safari theme-color synced with Apple Ceramic / OLED Obsidian
  useEffect(() => {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
  }, [language]);

  useEffect(() => {
    const color = theme === 'dark' ? '#050507' : '#F5F5F7';
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]:not([media])',
    );
    if (meta) {
      meta.content = color;
    } else {
      const created = document.createElement('meta');
      created.name = 'theme-color';
      created.content = color;
      document.head.appendChild(created);
    }
  }, [theme]);

  // Track PWA offline readiness & online/offline status
  useEffect(() => {
    const handleOfflineReady = () => setOfflineReady(true);
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('identideck:offline-ready', handleOfflineReady);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.ready
        .then(() => setOfflineReady(true))
        .catch(() => undefined);
    }

    return () => {
      window.removeEventListener('identideck:offline-ready', handleOfflineReady);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleCloseSubOverview = useCallback(() => {
    runSidebarTransition(() => {
      setIsSubOverviewOpen(false);
      setSidebarSelection(preSubSelectionRef.current);
    });
  }, [runSidebarTransition]);


  // Sidebar & Deck Navigation Callbacks (all powered by grouped View Transitions)
  const handleSidebarSelectView = useCallback(
    (viewId: 'wallet' | 'graph' | 'subscriptions') => {
      if (viewId === 'subscriptions') {
        if (!isSubOverviewOpen) {
          preSubSelectionRef.current = sidebarSelection;
        }
        runSidebarTransition(() => {
          setSidebarSelection({ group: 'views', id: 'subscriptions' });
          setIsSubOverviewOpen(true);
        });
        return;
      }

      runSidebarTransition(() => {
        setIsSubOverviewOpen(false);
        setSidebarSelection({ group: 'views', id: viewId });
        setActiveView(viewId);
      });
    },
    [isSubOverviewOpen, sidebarSelection, runSidebarTransition, setActiveView],
  );

  const handleSidebarSelectCard = useCallback(
    (card: IdentityCard) => {
      const nextGroup = card.type === 'bank' ? 'bank' : 'identity';
      runSidebarTransition(() => {
        setIsSubOverviewOpen(false);
        setSelectedIdentityId(card.id);
        setActiveView('wallet');
        setSidebarSelection({ group: nextGroup, id: card.id });
      });
    },
    [runSidebarTransition, setSelectedIdentityId, setActiveView],
  );

  const handleSelectCardFromDeck = useCallback(
    (cardId: string) => {
      const card = identities.find((c) => c.id === cardId);
      if (!card) {
        setSelectedIdentityId(cardId);
        return;
      }
      const nextGroup = card.type === 'bank' ? 'bank' : 'identity';
      runSidebarTransition(() => {
        setSelectedIdentityId(card.id);
        setSidebarSelection({ group: nextGroup, id: card.id });
      });
    },
    [identities, runSidebarTransition, setSelectedIdentityId],
  );

  // Modal Callbacks
  const handleAddIdentity = useCallback(() => {
    setIdentityEditorState({ isOpen: true, editingIdentity: null });
  }, []);

  const handleAddIdentityWithType = useCallback(
    (type: IdentityType, defaultProviderId?: string) => {
      setIdentityEditorState({
        isOpen: true,
        editingIdentity: null,
        defaultType: type,
        defaultProviderId,
      });
    },
    [],
  );

  const handleAddBank = useCallback(
    (bankId?: string) => handleAddIdentityWithType('bank', bankId),
    [handleAddIdentityWithType],
  );

  const handleSidebarAddIdentity = useCallback(
    (defaultType?: IdentityType) =>
      defaultType ? handleAddIdentityWithType(defaultType) : handleAddIdentity(),
    [handleAddIdentity, handleAddIdentityWithType],
  );

  const handleEditIdentity = useCallback((identity: IdentityCard) => {
    setIdentityEditorState({ isOpen: true, editingIdentity: identity });
  }, []);

  const handleOpenQuickPick = useCallback(
    (identityId?: string, preselectedServiceId?: string) => {
      setQuickPickState({
        isOpen: true,
        initialIdentityId: identityId ?? selectedIdentityId ?? identities[0]?.id ?? null,
        editingBinding: null,
        initialServiceId: preselectedServiceId ?? null,
      });
    },
    [selectedIdentityId, identities],
  );

  // Global keyboard shortcuts. Escape is owned by the dialog layer stack
  // (useDialogLayer), so it always closes only the top-most layer.
  //   Cmd/Ctrl+K or /  search      P  privacy      1–9  jump to card
  //   [ / ]  previous / next card  N  add apps     G    wallet ⇄ graph
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isIntroOpen || e.isComposing) return;

      const overlayOpen =
        hasOpenDialogLayer() ||
        isSearchOpen ||
        isSubOverviewOpen ||
        isEcosystemOpen ||
        isSyncOpen ||
        Boolean(migrationIdentityId) ||
        quickPickState.isOpen ||
        identityEditorState.isOpen ||
        isMobileSidebarOpen;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isSearchOpen) setIsSearchOpen(false);
        else if (!overlayOpen) setIsSearchOpen(true);
        return;
      }

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isTypingTarget =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        Boolean(target?.isContentEditable);

      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget || overlayOpen) return;

      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

      if (key === '/') {
        e.preventDefault();
        setIsSearchOpen(true);
        return;
      }
      if (e.repeat && key !== '[' && key !== ']') return;

      const jumpTo = (card: IdentityCard) => {
        e.preventDefault();
        const nextGroup = card.type === 'bank' ? 'bank' : 'identity';
        runSidebarTransition(() => {
          setSelectedIdentityId(card.id);
          setActiveView('wallet');
          setSidebarSelection({ group: nextGroup, id: card.id });
        });
      };

      if (key === 'p') {
        e.preventDefault();
        togglePrivacyMode();
        return;
      }
      if (/^[1-9]$/.test(key)) {
        const card = identities[Number(key) - 1];
        if (card) jumpTo(card);
        return;
      }
      if ((key === '[' || key === ']') && identities.length > 0) {
        const cur = identities.findIndex((c) => c.id === selectedIdentityId);
        const step = key === ']' ? 1 : -1;
        const next = identities[(Math.max(0, cur) + step + identities.length) % identities.length];
        if (next) jumpTo(next);
        return;
      }
      if (key === 'n') {
        e.preventDefault();
        // With no card yet, the only possible next step is adding one.
        if (identities.length > 0) handleOpenQuickPick();
        else setIdentityEditorState({ isOpen: true, editingIdentity: null });
        return;
      }
      if (key === 'g') {
        e.preventDefault();
        handleSidebarSelectView(activeView === 'graph' ? 'wallet' : 'graph');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isIntroOpen,
    isSearchOpen,
    isSubOverviewOpen,
    isEcosystemOpen,
    isSyncOpen,
    migrationIdentityId,
    quickPickState.isOpen,
    identityEditorState.isOpen,
    isMobileSidebarOpen,
    identities,
    selectedIdentityId,
    activeView,
    togglePrivacyMode,
    runSidebarTransition,
    setSelectedIdentityId,
    setActiveView,
    handleOpenQuickPick,
    handleSidebarSelectView,
  ]);

  const handleEditBinding = useCallback((binding: AppBinding) => {
    setQuickPickState({
      isOpen: true,
      initialIdentityId: binding.identityId,
      editingBinding: binding,
      initialServiceId: null,
    });
  }, []);

  const handleJumpToWallet = useCallback(
    (identityId: string, bindingId?: string) => {
      const card = identities.find((c) => c.id === identityId);
      const nextSelection: SidebarSelection = card
        ? { group: card.type === 'bank' ? 'bank' : 'identity', id: card.id }
        : { group: 'views', id: 'wallet' };

      runSidebarTransition(() => {
        setIsSubOverviewOpen(false);
        setSelectedIdentityId(identityId);
        setActiveView('wallet');
        setSidebarSelection(nextSelection);
      });

      if (bindingId) {
        setHighlightedBindingId(bindingId);
        window.setTimeout(() => {
          setHighlightedBindingId((prev) => (prev === bindingId ? null : prev));
        }, 2800);
      } else {
        setHighlightedBindingId(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [identities, runSidebarTransition, setSelectedIdentityId, setActiveView],
  );

  const handleIsolateIdentityInGraph = useCallback(
    (identityId: string) => {
      runSidebarTransition(() => {
        setSelectedIdentityId(identityId);
        setGraphFocus({ kind: 'identity', id: identityId });
        setActiveView('graph');
        setSidebarSelection({ group: 'views', id: 'graph' });
      });
    },
    [runSidebarTransition, setSelectedIdentityId, setActiveView],
  );

  const handleIsolateServiceInGraph = useCallback(
    (serviceId: string) => {
      runSidebarTransition(() => {
        setGraphFocus({ kind: 'service', serviceId });
        setActiveView('graph');
        setSidebarSelection({ group: 'views', id: 'graph' });
      });
    },
    [runSidebarTransition, setActiveView],
  );

  const handleQuickBindFromSearch = useCallback(
    (serviceId: string) => {
      if (identities.length === 0) {
        pendingBindServiceRef.current = serviceId;
        setIdentityEditorState({ isOpen: true, editingIdentity: null });
        return;
      }
      setQuickPickState({
        isOpen: true,
        initialIdentityId: selectedIdentityId ?? identities[0]?.id ?? null,
        editingBinding: null,
        initialServiceId: serviceId,
      });
    },
    [identities, selectedIdentityId],
  );

  const openSearch = useCallback(() => setIsSearchOpen(true), []);
  const openSync = useCallback(() => setIsSyncOpen(true), []);
  const openMobileSidebar = useCallback(() => setIsMobileSidebarOpen(true), []);
  const closeMobileSidebar = useCallback(() => setIsMobileSidebarOpen(false), []);
  const openEcosystem = useCallback(() => setIsEcosystemOpen(true), []);
  const openMigration = useCallback((id: string) => setMigrationIdentityId(id), []);
  const clearGraphFocus = useCallback(() => setGraphFocus(null), []);
  // A focus request ("view in graph") is for that visit only: once the user
  // leaves the graph, opening it again should not re-isolate the old item.
  useEffect(() => {
    if (activeView !== 'graph') setGraphFocus(null);
  }, [activeView]);

  const handleOpenSubOverview = useCallback(() => {
    if (!isSubOverviewOpen) {
      preSubSelectionRef.current = sidebarSelection;
    }
    runSidebarTransition(() => {
      setSidebarSelection({ group: 'views', id: 'subscriptions' });
      setIsSubOverviewOpen(true);
    });
  }, [isSubOverviewOpen, sidebarSelection, runSidebarTransition]);

  // Commands offered in Cmd/Ctrl+K search (matched by label and keywords).
  const commandActions = useMemo<CommandAction[]>(() => {
    const zh = language === 'zh';
    const icon = 'h-4 w-4';
    const list: CommandAction[] = [];
    if (identities.length > 0) {
      list.push({
        id: 'add-app',
        label: zh ? '添加 App' : 'Add apps',
        keywords: 'add app bind new subscription paste 添加 绑定 新增 订阅 粘贴 识别',
        hint: 'N',
        icon: <Plus className={icon} />,
        run: () => handleOpenQuickPick(),
      });
    }
    list.push(
      {
        id: 'add-identity',
        label: zh ? '新增身份卡' : 'Add identity card',
        keywords: 'add identity card email phone sim bank 新增 身份 邮箱 手机 号码 银行卡',
        icon: <CreditCard className={icon} />,
        run: () => handleAddIdentity(),
      },
      activeView === 'graph'
        ? {
            id: 'wallet',
            label: zh ? '回到卡包' : 'Back to wallet',
            keywords: 'wallet cards home 卡包 首页',
            hint: 'G',
            icon: <Wallet className={icon} />,
            run: () => handleSidebarSelectView('wallet'),
          }
        : {
            id: 'graph',
            label: zh ? '打开关系图' : 'Open relationship graph',
            keywords: 'graph map relationship 关系 图谱 关系图',
            hint: 'G',
            icon: <Network className={icon} />,
            run: () => handleSidebarSelectView('graph'),
          },
      {
        id: 'subscriptions',
        label: zh ? '订阅账单总览' : 'Subscription overview',
        keywords: 'subscriptions bill spend monthly 订阅 账单 支出 月费 扣款',
        icon: <ReceiptText className={icon} />,
        run: () => handleOpenSubOverview(),
      },
      {
        id: 'privacy',
        label: privacyMode
          ? zh ? '关闭隐私模式' : 'Turn off privacy mode'
          : zh ? '开启隐私模式' : 'Turn on privacy mode',
        keywords: 'privacy mask hide 隐私 遮盖 隐藏',
        hint: 'P',
        icon: <EyeOff className={icon} />,
        run: () => togglePrivacyMode(),
      },
      {
        id: 'theme',
        label: theme === 'dark'
          ? zh ? '切换到浅色' : 'Switch to light mode'
          : zh ? '切换到深色' : 'Switch to dark mode',
        keywords: 'theme dark light appearance 主题 深色 浅色 暗色 外观 夜间',
        icon: theme === 'dark' ? <Sun className={icon} /> : <Moon className={icon} />,
        run: () => toggleTheme(),
      },
      {
        id: 'language',
        label: zh ? 'Switch to English' : '切换到中文',
        keywords: 'language english chinese 语言 中文 英文',
        icon: <Languages className={icon} />,
        run: () => toggleLanguage(),
      },
      ...(bindings.some((b) => b.subscription?.isPaid)
        ? [
            {
              id: 'calendar',
              label: zh ? '导出续费日历（.ics）' : 'Export renewal calendar (.ics)',
              keywords: 'calendar ics export renewal reminder trial google apple outlook 日历 导出 续费 提醒 试用 扣款',
              icon: <CalendarPlus className={icon} />,
              run: () => {
                exportRenewalCalendar(bindings, language, (b) => getBindingDisplayName(b, language));
              },
            },
          ]
        : []),
      {
        id: 'backup',
        label: zh ? '备份与加密同步' : 'Backup & encrypted sync',
        keywords: 'backup sync gist json import export restore 备份 同步 导入 导出 恢复',
        icon: <Cloud className={icon} />,
        run: () => setIsSyncOpen(true),
      },
      {
        id: 'atlas',
        label: zh ? '银行与身份图鉴' : 'Bank & identity atlas',
        keywords: 'atlas bank logo 图鉴 银行 卡面',
        icon: <Landmark className={icon} />,
        run: () => setIsEcosystemOpen(true),
      },
    );
    if (selectedIdentityId) {
      list.push({
        id: 'migration',
        label: zh ? '当前卡的换号迁移清单' : 'Migration checklist for this card',
        keywords: 'migration checklist replace change 换号 迁移 换卡 挂失 清单',
        icon: <ArrowRightLeft className={icon} />,
        run: () => setMigrationIdentityId(selectedIdentityId),
      });
    }
    return list;
  }, [
    language,
    identities.length,
    bindings,
    activeView,
    privacyMode,
    theme,
    selectedIdentityId,
    handleOpenQuickPick,
    handleAddIdentity,
    handleSidebarSelectView,
    handleOpenSubOverview,
    togglePrivacyMode,
    toggleTheme,
    toggleLanguage,
  ]);

  const handleIntroComplete = useCallback(() => {
    setIsIntroOpen(false);
    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const handleReplayIntro = useCallback(() => {
    setIsIntroOpen(true);
  }, []);


  // Warm the lazily loaded dialogs once the first paint is done.
  useEffect(() => {
    const prefetch = () => PREFETCHERS.forEach((load) => void load().catch(() => undefined));
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(prefetch, { timeout: 4000 });
      return () => (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(prefetch, 2500);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className="flex min-h-dvh flex-col bg-[#F5F5F7] text-fg transition-colors duration-200 dark:bg-[#050507]">
      <VibeCodingIntro isOpen={isIntroOpen} onComplete={handleIntroComplete} />

      <TopBar
        onOpenSearch={openSearch}
        onOpenSync={openSync}
        onOpenMobileSidebar={openMobileSidebar}
        onReplayIntro={handleReplayIntro}
        onSelectCard={handleSidebarSelectCard}
        onSelectView={handleSidebarSelectView}
        onAddBank={handleAddBank}
        onOpenEcosystem={openEcosystem}
        isOffline={isOffline}
        offlineReady={offlineReady}
      />

      {/* Native Apple Split Workspace: Persistent 216px Grouped Sidebar + Quiet Content Canvas */}
      <div className="flex min-w-0 flex-1">
        <Sidebar
          selection={sidebarSelection}
          onSelectView={handleSidebarSelectView}
          onSelectCard={handleSidebarSelectCard}
          onAddIdentity={handleSidebarAddIdentity}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={closeMobileSidebar}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <main className={`flex-1 ${viewAnim.cls}`}>
            {!hydrated ? (
              <div className="mx-auto max-w-[1120px] px-4 py-10 sm:px-6">
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
                  <div className="h-56 animate-pulse rounded-[22px] border border-black/[0.06] bg-white/70 dark:border-white/[0.06] dark:bg-[#121216]/70" />
                  <div className="space-y-3">
                    <div className="h-16 animate-pulse rounded-2xl border border-black/[0.06] bg-white/70 dark:border-white/[0.06] dark:bg-[#121216]/70" />
                    <div className="h-64 animate-pulse rounded-2xl border border-black/[0.06] bg-white/70 dark:border-white/[0.06] dark:bg-[#121216]/70" />
                  </div>
                </div>
              </div>
            ) : activeView === 'wallet' ? (
              <WalletDeck
                onAddIdentity={handleAddIdentity}
                onAddIdentityWithType={handleAddIdentityWithType}
                onEditIdentity={handleEditIdentity}
                onOpenQuickPick={handleOpenQuickPick}
                onEditBinding={handleEditBinding}
                onOpenMigration={openMigration}
                onOpenSubOverview={handleOpenSubOverview}
                onSelectCard={handleSelectCardFromDeck}
                highlightedBindingId={highlightedBindingId}
                onViewInGraph={handleIsolateServiceInGraph}
                onJumpToBinding={handleJumpToWallet}
              />
            ) : (
              <Suspense
                fallback={
                  <div className="h-[520px] animate-pulse rounded-3xl border border-black/[0.06] bg-white/70 dark:border-white/[0.06] dark:bg-[#121216]/70" />
                }
              >
              <RelationshipGraph
                externalFocus={graphFocus}
                onClearExternalFocus={clearGraphFocus}
                onJumpToWallet={handleJumpToWallet}
                onOpenMigration={openMigration}
                onEditBinding={handleEditBinding}
                onOpenQuickPick={handleOpenQuickPick}
              />
              </Suspense>
            )}
          </main>

          {/* Ultra-Quiet Minimalist Footer (cleared above mobile floating bottom dock) */}
          <footer
            className="mt-auto"
            style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
          >
            <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-center gap-2.5 px-4 pb-22 pt-4 text-xs text-zinc-400 sm:px-6 sm:pb-5 dark:text-zinc-500">
              {isOffline ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 font-medium text-amber-800 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300">
                  <WifiOff className="h-3.5 w-3.5" />
                  {language === 'zh' ? '离线运行中' : 'Offline Mode'}
                </span>
              ) : (
                <span
                  className={`h-1.5 w-1.5 rounded-full bg-zinc-400/70 dark:bg-zinc-600 ${
                    offlineReady ? 'opacity-100' : 'opacity-50'
                  }`}
                  title={language === 'zh' ? 'PWA 离线可用' : 'PWA Offline Ready'}
                />
              )}
              <span>{language === 'zh' ? '本地优先 · 同步数据加密' : 'Local-first · Encrypted sync'}</span>
              <span aria-hidden="true" className="opacity-45">
                ·
              </span>
              <button
                type="button"
                data-testid="open-ecosystem-atlas-btn"
                onClick={() => setIsEcosystemOpen(true)}
                className="cursor-pointer font-medium text-zinc-500 underline-offset-4 transition-colors hover:text-fg hover:underline dark:text-zinc-400"
              >
                {language === 'zh' ? '52 银行与身份图鉴' : '52 Banks Atlas'}
              </button>
            </div>
          </footer>
        </div>
      </div>

      {/* Modals & Slide-Over Drawers */}
      <MountOnFirstOpen when={isEcosystemOpen}>
      <EcosystemAtlasModal
        isOpen={isEcosystemOpen}
        onClose={() => setIsEcosystemOpen(false)}
        onAddIdentityWithType={handleAddIdentityWithType}
      />
      </MountOnFirstOpen>
      <MountOnFirstOpen when={identityEditorState.isOpen}>
      <IdentityEditorModal
        isOpen={identityEditorState.isOpen}
        editingIdentity={identityEditorState.editingIdentity}
        defaultType={identityEditorState.defaultType}
        defaultProviderId={identityEditorState.defaultProviderId}
        onClose={() => {
          setIdentityEditorState({ isOpen: false, editingIdentity: null });
          const pendingServiceId = pendingBindServiceRef.current;
          pendingBindServiceRef.current = null;
          const saved = useVaultStore.getState().identities;
          if (pendingServiceId && saved.length > 0) {
            // Finish what the user started: bind the app they picked to the new card.
            setQuickPickState({
              isOpen: true,
              initialIdentityId: saved[saved.length - 1]?.id ?? null,
              editingBinding: null,
              initialServiceId: pendingServiceId,
            });
          }
        }}
      />
      </MountOnFirstOpen>

      <MountOnFirstOpen when={isSubOverviewOpen}>
      <SubscriptionOverviewModal
        isOpen={isSubOverviewOpen}
        onClose={handleCloseSubOverview}
        onJumpToIdentity={(identityId) => {
          handleJumpToWallet(identityId);
        }}
        onJumpToBinding={(identityId, bindingId) => {
          handleJumpToWallet(identityId, bindingId);
        }}
      />
      </MountOnFirstOpen>

      <MountOnFirstOpen when={quickPickState.isOpen}>
      <QuickPickModal
        isOpen={quickPickState.isOpen}
        initialIdentityId={quickPickState.initialIdentityId}
        editingBinding={quickPickState.editingBinding}
        initialServiceId={quickPickState.initialServiceId}
        onClose={() => setQuickPickState(INITIAL_QUICK_PICK_STATE)}
      />
      </MountOnFirstOpen>

      <MountOnFirstOpen when={migrationIdentityId !== null}>
      <MigrationDrawer
        identityId={migrationIdentityId}
        onClose={() => setMigrationIdentityId(null)}
      />
      </MountOnFirstOpen>

      <MountOnFirstOpen when={isSyncOpen}>
      <SyncBackupModal
        isOpen={isSyncOpen}
        onClose={() => setIsSyncOpen(false)}
      />
      </MountOnFirstOpen>

      <MountOnFirstOpen when={isSearchOpen}>
      <CommandSearchModal
        isOpen={isSearchOpen}
        initialQuery={searchInitialQuery}
        onClose={() => {
          setIsSearchOpen(false);
          setSearchInitialQuery('');
        }}
        onSelectBindingWallet={(identityId, bindingId) =>
          handleJumpToWallet(identityId, bindingId)
        }
        onSelectBindingGraph={handleIsolateServiceInGraph}
        onSelectIdentityWallet={(identityId) => handleJumpToWallet(identityId)}
        onSelectIdentityGraph={handleIsolateIdentityInGraph}
        onQuickBindService={handleQuickBindFromSearch}
        actions={commandActions}
      />
      </MountOnFirstOpen>

      <SelectionFloatCapsule
        language={language}
        onSearchText={(text) => {
          setSearchInitialQuery(text);
          setIsSearchOpen(true);
        }}
      />

      <UndoToast />
    </div>
  );
}
export default App;
