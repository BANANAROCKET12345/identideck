import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useDialogLayer } from '../hooks/useDialogLayer';
import {
  Network,
  Plus,
  ReceiptText,
  WalletCards,
  X,
} from 'lucide-react';
import { useT } from '../i18n/translations';
import { getBindingsForIdentity, useVaultStore } from '../store/useVaultStore';
import type { IdentityCard, IdentityType } from '../types/vault';
import { usePrefersReducedMotion } from './MotionPrimitives';
import { IdentityLogoBadge } from './ServiceBadge';
import { resolveIdentityAuraHex } from '../data/bankCardSkins';
import { hexLuminance } from './wallet/walletUtils';

/** The card's own colour for its selection marker; near-black / near-white fall back to the text colour. */
function markerAccent(card: IdentityCard): string | undefined {
  const hex = resolveIdentityAuraHex(card);
  const lum = hexLuminance(hex);
  return lum > 0.03 && lum < 0.85 ? hex : undefined;
}

export type SidebarGroupId = 'views' | 'identity' | 'bank';

export interface SidebarSelection {
  group: SidebarGroupId;
  id: string;
}

export interface SidebarProps {
  selection: SidebarSelection;
  onSelectView: (viewId: 'wallet' | 'graph' | 'subscriptions') => void;
  onSelectCard: (card: IdentityCard) => void;
  onAddIdentity: (defaultType?: IdentityType) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

const VT_CLASS_BY_GROUP: Record<SidebarGroupId, string> = {
  views: 'vt-sidebar-pill-views',
  identity: 'vt-sidebar-pill-identity',
  bank: 'vt-sidebar-pill-bank',
};

interface SidebarNavContentProps {
  selection: SidebarSelection;
  onSelectView: (viewId: 'wallet' | 'graph' | 'subscriptions') => void;
  onSelectCard: (card: IdentityCard) => void;
  onAddIdentity: (defaultType?: IdentityType) => void;
  enableViewTransitionNames: boolean;
  onAfterNavigate?: () => void;
}

function SidebarNavContent({
  selection,
  onSelectView,
  onSelectCard,
  onAddIdentity,
  enableViewTransitionNames,
  onAfterNavigate,
}: SidebarNavContentProps) {
  const { t, language } = useT();
  const prefersReducedMotion = usePrefersReducedMotion();
  const identities = useVaultStore((s) => s.identities);
  const bindings = useVaultStore((s) => s.bindings);
  const privacyMode = useVaultStore((s) => s.privacyMode);

  const identityCards = useMemo(
    () => identities.filter((c) => c.type === 'email' || c.type === 'phone'),
    [identities],
  );
  const bankCards = useMemo(
    () => identities.filter((c) => c.type === 'bank'),
    [identities],
  );

  const countsByCard = useMemo(() => {
    const map = new Map<string, number>();
    for (const card of identities) {
      map.set(card.id, getBindingsForIdentity(bindings, card).length);
    }
    return map;
  }, [identities, bindings]);

  // Fallback FLIP (same-group translateY) + Ghost fade (cross-group) when View Transitions API is unavailable
  const supportsViewTransition =
    typeof document !== 'undefined' &&
    typeof (document as Document & { startViewTransition?: unknown })
      .startViewTransition === 'function';

  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const activePillRef = useRef<HTMLSpanElement | null>(null);
  const prevSelectionRef = useRef<{
    group: SidebarGroupId;
    key: string;
    top: number;
  } | null>(null);
  const [ghostKey, setGhostKey] = useState<string | null>(null);
  const [isFallbackCrossFadeIn, setIsFallbackCrossFadeIn] = useState(false);

  const activeKey = `${selection.group}:${selection.id}`;

  useLayoutEffect(() => {
    // Only the no-View-Transitions fallback needs the pill position. Reading it
    // otherwise forced a full synchronous layout on every selection change
    // (opening Subscriptions or switching tabs), right as their animations began.
    const needsFlip = !supportsViewTransition && !prefersReducedMotion;
    const currentEl = needsFlip ? itemRefs.current.get(activeKey) : undefined;
    const currentTop = currentEl?.getBoundingClientRect().top ?? 0;
    const prev = prevSelectionRef.current;

    if (!supportsViewTransition && !prefersReducedMotion && prev && prev.key !== activeKey) {
      if (prev.group === selection.group && activePillRef.current) {
        // Same group FLIP translateY slide (210ms)
        const deltaY = prev.top - currentTop;
        const pillEl = activePillRef.current;
        pillEl.style.transition = 'none';
        pillEl.style.transform = `translate3d(0, ${deltaY}px, 0)`;
        setGhostKey(null);
        setIsFallbackCrossFadeIn(false);
        requestAnimationFrame(() => {
          if (!activePillRef.current) return;
          activePillRef.current.style.transition =
            'transform 210ms cubic-bezier(0.22, 1, 0.36, 1)';
          activePillRef.current.style.transform = 'translate3d(0, 0, 0)';
        });
      } else {
        // Cross group pure 180ms fade-out ghost + fade-in active pill
        setGhostKey(prev.key);
        setIsFallbackCrossFadeIn(true);
        const timer = window.setTimeout(() => {
          setGhostKey(null);
          setIsFallbackCrossFadeIn(false);
        }, 190);
        prevSelectionRef.current = {
          group: selection.group,
          key: activeKey,
          top: currentTop,
        };
        return () => window.clearTimeout(timer);
      }
    }

    prevSelectionRef.current = {
      group: selection.group,
      key: activeKey,
      top: currentTop,
    };
  }, [activeKey, selection.group, supportsViewTransition, prefersReducedMotion]);

  const renderHighlightPill = (
    group: SidebarGroupId,
    itemKey: string,
    isActive: boolean,
    accent?: string,
  ) => {
    const isGhost = !supportsViewTransition && ghostKey === itemKey && !isActive;

    if (!isActive && !isGhost) return null;

    const vtClass =
      isActive && enableViewTransitionNames && supportsViewTransition && !prefersReducedMotion
        ? VT_CLASS_BY_GROUP[group]
        : '';

    const fallbackClass = isGhost
      ? 'sidebar-ghost-fade-out'
      : isActive && isFallbackCrossFadeIn
        ? 'sidebar-ghost-fade-in'
        : '';

    return (
      <span
        ref={isActive ? activePillRef : undefined}
        aria-hidden="true"
        data-sidebar-pill={group}
        className={`pointer-events-none absolute inset-0 rounded-xl bg-[rgba(17,17,19,0.075)] dark:bg-[rgba(255,255,255,0.10)] ${vtClass} ${fallbackClass}`}
      >
        <span
          data-testid={accent ? 'sidebar-accent-marker' : undefined}
          className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-fg transition-colors duration-500"
          style={accent ? { backgroundColor: accent } : undefined}
        />
      </span>
    );
  };

  const renderGroupHeader = (title: string, onQuickAdd?: () => void, addAria?: string) => (
    <div className="mb-1 flex items-center justify-between px-2.5">
      <span className="text-xs font-medium tracking-wide text-fg-3">
        {title}
      </span>
      {onQuickAdd && (
        <button
          type="button"
          onClick={() => {
            onQuickAdd();
            onAfterNavigate?.();
          }}
          aria-label={addAria ?? title}
          title={addAria ?? title}
          className="hit-area inline-flex h-5 w-5 items-center justify-center rounded-md text-fg-3 transition-colors hover:bg-black/[0.06] hover:text-fg dark:hover:bg-white/[0.08]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );

  const renderRowButton = ({
    group,
    id,
    icon,
    label,
    trailing,
    onClick,
    testId,
    accent,
  }: {
    group: SidebarGroupId;
    id: string;
    icon: ReactNode;
    label: string;
    trailing?: ReactNode;
    onClick: () => void;
    testId?: string;
    accent?: string;
  }) => {
    const itemKey = `${group}:${id}`;
    const isActive = selection.group === group && selection.id === id;

    return (
      <button
        key={itemKey}
        ref={(el) => {
          if (el) itemRefs.current.set(itemKey, el);
          else itemRefs.current.delete(itemKey);
        }}
        type="button"
        data-testid={testId}
        aria-current={isActive ? 'page' : undefined}
        onClick={() => {
          onClick();
          onAfterNavigate?.();
        }}
        className={`group relative flex h-9 w-full items-center gap-2.5 rounded-xl pl-3 pr-2.5 text-left text-[13px] transition-colors ${
          isActive
            ? 'font-semibold text-fg'
            : 'font-medium text-fg-2 hover:bg-black/[0.035] hover:text-fg dark:hover:bg-white/[0.04]'
        }`}
      >
        {renderHighlightPill(group, itemKey, isActive, accent)}
        <span className="relative z-10 flex shrink-0 items-center justify-center">
          {icon}
        </span>
        <span className="relative z-10 min-w-0 flex-1 truncate">{label}</span>
        {trailing && (
          <span className="relative z-10 shrink-0 text-xs tabular-nums text-fg-3">
            {trailing}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="thin-scrollbar flex-1 space-y-5 overflow-y-auto px-2.5 py-3">
        {/* Group 1: 视图 (view-transition-name: sidebar-pill-views) */}
        <div role="group" aria-label={t('sidebarGroupViews')}>
          {renderGroupHeader(t('sidebarGroupViews'))}
          <div className="space-y-0.5">
            {renderRowButton({
              group: 'views',
              id: 'wallet',
              icon: <WalletCards className="h-4 w-4" />,
              label: t('sidebarAllWallet'),
              trailing: identities.length,
              onClick: () => onSelectView('wallet'),
              testId: 'sidebar-view-wallet',
            })}
            {renderRowButton({
              group: 'views',
              id: 'graph',
              icon: <Network className="h-4 w-4" />,
              label: t('sidebarGraph'),
              trailing: bindings.length,
              onClick: () => onSelectView('graph'),
              testId: 'sidebar-view-graph',
            })}
            {renderRowButton({
              group: 'views',
              id: 'subscriptions',
              icon: <ReceiptText className="h-4 w-4" />,
              label: t('sidebarSubscriptions'),
              onClick: () => onSelectView('subscriptions'),
              testId: 'sidebar-view-subscriptions',
            })}
          </div>
        </div>

        {/* Group 2: 账号身份 (view-transition-name: sidebar-pill-identity) */}
        <div role="group" aria-label={t('sidebarGroupIdentity')}>
          {renderGroupHeader(
            t('sidebarGroupIdentity'),
            () => onAddIdentity('email'),
            t('emptyAddEmail'),
          )}
          {identityCards.length === 0 ? (
            <p className="px-2.5 py-1.5 text-xs text-fg-3">
              {language === 'zh' ? '暂无邮箱或 SIM 卡' : 'No email or SIM yet'}
            </p>
          ) : (
            <div className="space-y-0.5">
              {identityCards.map((card) =>
                renderRowButton({
                  group: 'identity',
                  id: card.id,
                  icon: <IdentityLogoBadge identity={card} size="xxs" />,
                  label: card.label,
                  trailing: countsByCard.get(card.id) ?? 0,
                  onClick: () => onSelectCard(card),
                  testId: `sidebar-card-${card.id}`,
                  accent: markerAccent(card),
                }),
              )}
            </div>
          )}
        </div>

        {/* Group 3: 扣款银行卡 (view-transition-name: sidebar-pill-bank) */}
        <div role="group" aria-label={t('sidebarGroupBank')}>
          {renderGroupHeader(
            t('sidebarGroupBank'),
            () => onAddIdentity('bank'),
            t('emptyAddBank'),
          )}
          {bankCards.length === 0 ? (
            <p className="px-2.5 py-1.5 text-xs text-fg-3">
              {language === 'zh' ? '暂无银行卡' : 'No payment cards yet'}
            </p>
          ) : (
            <div className="space-y-0.5">
              {bankCards.map((card) => {
                const last4Text = card.cardLast4
                  ? privacyMode
                    ? '••••'
                    : card.cardLast4
                  : String(countsByCard.get(card.id) ?? 0);
                return renderRowButton({
                  group: 'bank',
                  id: card.id,
                  icon: <IdentityLogoBadge identity={card} size="xxs" />,
                  label: card.label,
                  trailing: last4Text,
                  onClick: () => onSelectCard(card),
                  testId: `sidebar-card-${card.id}`,
                  accent: markerAccent(card),
                });
              })}
            </div>
          )}
        </div>
      </div>

      {/* Quiet Footer Action: Add Identity Card (Tactile Machined Key, Zero Dark-Mode White Glare) */}
      <div className="border-t border-black/[0.06] p-2.5 dark:border-white/[0.07]">
        <button
          type="button"
          onClick={() => {
            onAddIdentity();
            onAfterNavigate?.();
          }}
          data-testid="add-identity-btn"
          className="tactile-press flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#111113] px-3 text-[13px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-colors hover:bg-[#27272A] dark:border dark:border-white/[0.12] dark:bg-white/[0.08] dark:text-[#F4F4F5] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] dark:hover:border-white/[0.18] dark:hover:bg-white/[0.13]"
        >
          <Plus className="h-4 w-4 shrink-0 opacity-85" />
          <span>{t('addIdentityCard')}</span>
        </button>
      </div>
    </div>
  );
}

export function Sidebar({
  selection,
  onSelectView,
  onSelectCard,
  onAddIdentity,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { t } = useT();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogLayer({ isOpen: isMobileOpen, onClose: onCloseMobile, containerRef: dialogRef });

  return (
    <>
      {/* Desktop Persistent 216px Grouped Sidebar (>= lg) */}
      <aside
        aria-label="Workspace Navigation"
        data-testid="desktop-sidebar"
        className="hidden lg:flex w-[216px] shrink-0 flex-col border-r border-black/[0.06] bg-white/55 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#09090C]/75 sticky top-14 h-[calc(100dvh-3.5rem)]"
      >
        <SidebarNavContent
          selection={selection}
          onSelectView={onSelectView}
          onSelectCard={onSelectCard}
          onAddIdentity={onAddIdentity}
          enableViewTransitionNames={!isMobileOpen}
        />
      </aside>

      {/* Mobile Left Slide-Over Sidebar Drawer (< lg) rendered via Portal to body */}
      {isMobileOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={dialogRef}
          role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation Drawer"
            data-testid="mobile-sidebar-drawer"
            className="fixed inset-0 z-[70] flex lg:hidden"
          >
            <div
              onClick={onCloseMobile}
              aria-hidden="true"
              className="absolute inset-0 bg-black/50 backdrop-blur-xs animate-[sidebar-pill-fade-in_160ms_ease-out_both]"
            />
            <aside
              data-testid="mobile-sidebar-panel"
              className="relative z-10 flex h-full w-[272px] max-w-[84vw] flex-col border-r border-black/[0.08] bg-[#F5F5F7] text-fg shadow-2xl dark:border-white/[0.09] dark:bg-[#0B0B0F] safe-pt safe-pb animate-[drawer-slide-in_210ms_cubic-bezier(0.22,1,0.36,1)_both]"
            >
              <div className="flex h-13 items-center justify-between border-b border-black/[0.06] px-3.5 dark:border-white/[0.07]">
                <span className="text-[14px] font-semibold tracking-tight text-fg">
                  {t('appName')}
                </span>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label={t('close')}
                  className="hit-area inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.05] text-fg-2 transition-colors hover:text-fg dark:bg-white/[0.07]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 min-h-0">
                <SidebarNavContent
                  selection={selection}
                  onSelectView={onSelectView}
                  onSelectCard={onSelectCard}
                  onAddIdentity={onAddIdentity}
                  enableViewTransitionNames={false}
                  onAfterNavigate={onCloseMobile}
                />
              </div>
            </aside>
          </div>,
          document.body,
        )}
    </>
  );
}
