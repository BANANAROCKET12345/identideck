import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Database,
  Eye,
  EyeOff,
  Globe,
  Menu,
  Moon,
  Network,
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
import { useVaultStore } from '../store/useVaultStore';
import type { ThemeMode } from '../types/vault';
import { usePrefersReducedMotion } from './MotionPrimitives';

export interface TopBarProps {
  onOpenSearch: () => void;
  onOpenSync: () => void;
  onOpenMobileSidebar: () => void;
  onReplayIntro?: () => void;
  isOffline?: boolean;
  offlineReady?: boolean;
}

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
  isOffline = false,
  offlineReady = false,
}: TopBarProps) {
  const { t, language } = useT();
  const prefersReducedMotion = usePrefersReducedMotion();

  const activeView = useVaultStore((s) => s.activeView);
  const setActiveView = useVaultStore((s) => s.setActiveView);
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
  const settingsRef = useRef<HTMLDivElement | null>(null);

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
        dotClass: 'bg-[#111113] dark:bg-[#FAFAFA] animate-pulse',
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
      {/* Ultra-Quiet Single-Row Native Header (Zero Floating Demo Banner Row) */}
      <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-[#F5F5F7]/85 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#050507]/85 safe-pt">
        <div className="flex h-13 sm:h-14 items-center justify-between gap-2 px-2.5 sm:px-5">
          {/* Left: Mobile Drawer Trigger + Minimalist Brand Emblem + Quiet Inline Demo Badge */}
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              aria-label={language === 'zh' ? '打开导航侧边栏' : 'Open sidebar navigation'}
              data-testid="mobile-menu-trigger"
              className="inline-flex lg:hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#52525B] transition-colors hover:bg-black/[0.06] hover:text-[#111113] dark:text-[#A1A1AA] dark:hover:bg-white/[0.08] dark:hover:text-[#FAFAFA]"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>

            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <div className="relative flex h-7 w-7 sm:h-7.5 sm:w-7.5 shrink-0 items-center justify-center rounded-[26%] bg-[#111113] text-white shadow-2xs ring-1 ring-inset ring-white/15 dark:bg-[#FAFAFA] dark:text-[#09090B] dark:ring-black/10">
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
              <span className="shrink-0 whitespace-nowrap text-[14px] sm:text-[15px] font-semibold tracking-tight text-[#111113] dark:text-[#FAFAFA]">
                {t('appName')}
              </span>

              {/* Quiet Lightweight Inline Demo Badge (replaces entire floating demo bar!) */}
              {isDemoData && (
                <button
                  type="button"
                  onClick={clearDemoData}
                  data-testid="clear-demo-btn"
                  title={t('demoBannerText')}
                  className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-black/[0.08] bg-black/[0.035] px-1.5 sm:px-2 text-xs font-medium text-[#52525B] transition-colors hover:border-black/18 hover:bg-black/[0.07] hover:text-[#111113] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#A1A1AA] dark:hover:border-white/20 dark:hover:bg-white/[0.1] dark:hover:text-[#FAFAFA]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  <span>{t('demoBadgeShort')}</span>
                  <X className="h-3 w-3 opacity-60" />
                </button>
              )}
            </div>
          </div>

          {/* Right: Quiet Cmd+K Search + Privacy Mask + Offline/Sync Status Dot + Theme & Settings */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {/* Quiet Cmd+K Search Trigger */}
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label={t('searchShortcut')}
              data-testid="topbar-search-trigger"
              className="inline-flex h-8 w-8 sm:h-8.5 sm:w-auto items-center justify-center sm:gap-2 rounded-lg border border-black/[0.08] bg-white/75 sm:px-2.5 text-xs font-medium text-[#52525B] transition-colors hover:border-black/15 hover:bg-white hover:text-[#111113] dark:border-white/[0.09] dark:bg-white/[0.04] dark:text-[#A1A1AA] dark:hover:border-white/18 dark:hover:bg-white/[0.08] dark:hover:text-[#FAFAFA]"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('searchShortcut')}</span>
              <kbd className="hidden md:inline-block rounded border border-black/[0.08] bg-black/[0.03] px-1.5 py-0.5 font-mono text-xs leading-none font-medium text-[#52525B] dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#A1A1AA]">
                ⌘K
              </kbd>
            </button>

            {/* Privacy Mask Toggle */}
            <button
              type="button"
              onClick={togglePrivacyMode}
              aria-pressed={privacyMode}
              aria-label={privacyMode ? t('privacyModeOn') : t('privacyModeOff')}
              title={privacyMode ? t('privacyModeOn') : t('privacyModeOff')}
              data-testid="privacy-toggle"
              className={`tactile-press inline-flex h-8 w-8 sm:h-8.5 sm:w-8.5 items-center justify-center rounded-lg border transition-colors ${
                privacyMode
                  ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/16 dark:text-emerald-300'
                  : 'border-transparent text-[#52525B] hover:bg-black/[0.05] hover:text-[#111113] dark:text-[#A1A1AA] dark:hover:bg-white/[0.07] dark:hover:text-[#FAFAFA]'
              }`}
            >
              {prefersReducedMotion ? (
                privacyMode ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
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
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </motion.span>
                </AnimatePresence>
              )}
            </button>

            {/* Offline / E2EE Sync Status Dot */}
            <button
              type="button"
              onClick={onOpenSync}
              aria-label={statusDot.title}
              title={statusDot.title}
              data-testid="sync-trigger"
              className="inline-flex h-8 w-8 sm:h-8.5 sm:w-8.5 items-center justify-center rounded-lg transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
            >
              <span className="relative flex h-2.5 w-2.5 items-center justify-center">
                <span
                  className={`h-2 w-2 rounded-full ${statusDot.dotClass} ring-2 ring-black/[0.06] dark:ring-white/[0.12]`}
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
              className="hidden sm:inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg text-[#52525B] transition-colors hover:bg-black/[0.05] hover:text-[#111113] dark:text-[#A1A1AA] dark:hover:bg-white/[0.07] dark:hover:text-[#FAFAFA]"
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
                onClick={() => setIsSettingsOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={isSettingsOpen}
                aria-label={language === 'zh' ? '设置' : 'Settings'}
                title={language === 'zh' ? '设置' : 'Settings'}
                data-testid="settings-trigger"
                className={`inline-flex h-8 w-8 sm:h-8.5 sm:w-8.5 items-center justify-center rounded-lg transition-colors ${
                  isSettingsOpen
                    ? 'bg-[#111113] text-white dark:bg-[#FAFAFA] dark:text-[#09090B]'
                    : 'text-[#52525B] hover:bg-black/[0.05] hover:text-[#111113] dark:text-[#A1A1AA] dark:hover:bg-white/[0.07] dark:hover:text-[#FAFAFA]'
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
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="liquid-glass absolute right-0 top-10.5 z-50 w-[276px] origin-top-right overflow-hidden rounded-2xl !bg-white/95 p-3 shadow-[0_22px_54px_-12px_rgba(0,0,0,0.28)] dark:!bg-[#111116]/96 dark:shadow-[0_26px_64px_-12px_rgba(0,0,0,0.88)]"
                  >
                    <div className="mb-2.5 flex items-center justify-between px-1">
                      <span className="text-xs font-semibold tracking-tight text-[#111113] dark:text-[#FAFAFA]">
                        {language === 'zh' ? '偏好与数据设置' : 'Preferences & Data'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsSettingsOpen(false)}
                        aria-label={language === 'zh' ? '关闭设置' : 'Close settings'}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-black/[0.06] hover:text-[#111113] dark:hover:bg-white/[0.08] dark:hover:text-[#FAFAFA]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {/* Appearance Theme Switch */}
                      <div className="rounded-xl bg-black/[0.03] p-2 dark:bg-white/[0.04]">
                        <div className="mb-1.5 flex items-center gap-1.5 px-0.5 text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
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
                                    : 'text-[#52525B] hover:text-[#111113] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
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
                        <div className="mb-1.5 flex items-center gap-1.5 px-0.5 text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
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
                                    : 'text-[#52525B] hover:text-[#111113] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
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
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#111113] transition-colors hover:bg-black/[0.04] dark:text-[#FAFAFA] dark:hover:bg-white/[0.06]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Database className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                          <span>
                            {language === 'zh' ? '加密同步与 JSON 备份' : 'Encrypted Sync & Backup'}
                          </span>
                        </span>
                        <span className={`h-2 w-2 rounded-full ${statusDot.dotClass}`} />
                      </button>

                      {/* Replay Vibe Coding Intro */}
                      {onReplayIntro && (
                        <button
                          type="button"
                          data-testid="replay-intro-btn"
                          onClick={() => {
                            setIsSettingsOpen(false);
                            onReplayIntro();
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#111113] transition-colors hover:bg-black/[0.04] dark:text-[#FAFAFA] dark:hover:bg-white/[0.06]"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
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
                            onClick={() => {
                              resetDemoData();
                              setIsSettingsOpen(false);
                            }}
                            className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#52525B] transition-colors hover:bg-black/[0.04] hover:text-[#111113] dark:text-[#A1A1AA] dark:hover:bg-white/[0.06] dark:hover:text-[#FAFAFA]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>{language === 'zh' ? '载入示例数据预览' : 'Load demo dataset'}</span>
                          </button>
                        )}
                      </div>

                      {/* Compact Keyboard Shortcuts Strip */}
                      <div className="flex items-center justify-between border-t border-black/[0.06] px-1 pt-2 text-xs text-zinc-500 dark:border-white/[0.07] dark:text-zinc-400">
                        <span>⌘K {language === 'zh' ? '搜索' : 'Search'}</span>
                        <span>↑/↓ {language === 'zh' ? '切卡' : 'Cards'}</span>
                        <span>P {language === 'zh' ? '隐私' : 'Mask'}</span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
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
        <div className="pointer-events-auto liquid-glass mx-auto grid max-w-[348px] grid-cols-3 items-center gap-1 rounded-full !bg-white/92 p-1.5 shadow-[0_14px_34px_-8px_rgba(0,0,0,0.22)] dark:!bg-[#101014]/94 dark:shadow-[0_18px_42px_-8px_rgba(0,0,0,0.85)]">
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
                onClick={() => setActiveView(id)}
                aria-pressed={active}
                className={`relative inline-flex h-11 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors ${
                  active
                    ? 'text-[#111113] dark:text-[#FAFAFA]'
                    : 'text-[#52525B] dark:text-[#A1A1AA]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-dock-pill"
                    transition={SPRING_TAB}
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
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-[#52525B] transition-colors active:bg-black/[0.06] dark:text-[#A1A1AA] dark:active:bg-white/[0.08]"
          >
            <Search className="h-4 w-4" />
            <span>{t('viewSearch')}</span>
          </button>
        </div>
      </nav>
    </>
  );
}
