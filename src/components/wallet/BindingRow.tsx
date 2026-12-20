import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Pencil,
  Trash2,
  User,
} from 'lucide-react';
import { getBindingDisplayName, getServiceById } from '../../data/serviceCatalog';
import { getAuthMethodLabel, getBillingCycleLabel, useT } from '../../i18n/translations';
import { useVaultStore } from '../../store/useVaultStore';
import type { AppBinding, IdentityCard } from '../../types/vault';
import { formatAccountName, formatIdentityIdentifier } from '../../utils/mask';
import {
  formatRenewalRelative,
  formatRenewalSchedule,
  getSubscriptionCountdown,
} from '../../utils/renewal';
import { ScrambleText, usePrefersReducedMotion } from '../MotionPrimitives';
import { IdentityLogoBadge, ServiceBadge } from '../ServiceBadge';
import { formatPriceAmount, getRenewalTone } from './walletUtils';
import { SwipeableRow } from './SwipeableRow';

export interface BindingRowProps {
  binding: AppBinding;
  activeIdentity: IdentityCard;
  identityById: Map<string, IdentityCard>;
  isBankActive: boolean;
  isExpanded: boolean;
  isHighlighted: boolean;
  isCopied: boolean;
  isSpendHovered: boolean;
  onToggle: () => void;
  onCopy: (binding: AppBinding, fallbackIdentifier: string) => Promise<void> | void;
  onSelectCard: (cardId: string) => void;
  onEdit: (binding: AppBinding) => void;
  onDelete: (bindingId: string) => void;
  /** Touch devices: swipe left for Edit / Delete. */
  swipeEnabled?: boolean;
  isSwipeOpen?: boolean;
  onSwipeOpenChange?: (open: boolean) => void;
  /** Right-click / Menu key: ask the list to open a context menu at (x, y). */
  onRequestMenu?: (binding: AppBinding, x: number, y: number) => void;
}

/** One row of the grouped subscriptions list, with its expandable detail drawer. */
export function BindingRow({
  binding,
  activeIdentity,
  identityById,
  isBankActive,
  isExpanded,
  isHighlighted,
  isCopied,
  isSpendHovered,
  onToggle,
  onCopy,
  onSelectCard,
  onEdit,
  onDelete,
  swipeEnabled = false,
  isSwipeOpen = false,
  onSwipeOpenChange,
  onRequestMenu,
}: BindingRowProps) {
  const { t, language } = useT();
  const privacyMode = useVaultStore((s) => s.privacyMode);
  const prefersReducedMotion = usePrefersReducedMotion();
  // Shown on a bank card only because it is billed there: removing it unlinks the card.
  const isBillingOnly =
    binding.identityId !== activeIdentity.id &&
    binding.subscription?.paymentCardId === activeIdentity.id;

    const catalog = getServiceById(
      binding.serviceId,
      binding.serviceName,
      binding.serviceDomain,
    );
    const displayName = getBindingDisplayName(binding, language);
    const originIdentity = identityById.get(binding.identityId);
    const billingBankCard = binding.subscription?.paymentCardId
      ? identityById.get(binding.subscription.paymentCardId)
      : undefined;
    const sub = binding.subscription;
    const renewalInfo = getSubscriptionCountdown(sub);
    const renewalTone = renewalInfo
      ? getRenewalTone(renewalInfo.urgency)
      : null;
    const maskedAccount = formatAccountName(
      binding.accountName,
      privacyMode,
    );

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
      metaSegments.push(formatRenewalSchedule(renewalInfo, language));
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
                data-binding-id={binding.id}
          className={`group/row transition-colors ${
            isHighlighted || isSpendHovered
              ? 'bg-black/[0.04] dark:bg-white/[0.06]'
              : ''
          }`}
        >
          {/* Clean Grouped List Row (w/ Hover-Revealed 1-Click Copy on Desktop) */}
          <SwipeableRow
            enabled={swipeEnabled}
            isOpen={isSwipeOpen}
            onOpenChange={(open) => onSwipeOpenChange?.(open)}
            reduceMotion={prefersReducedMotion}
            testId={`swipe-${binding.id}`}
            actions={[
              {
                id: 'edit',
                label: language === 'zh' ? '编辑' : 'Edit',
                icon: <Pencil className="h-4 w-4" />,
                tone: 'neutral',
                onSelect: () => onEdit(binding),
              },
              {
                id: 'delete',
                label: isBillingOnly
                  ? language === 'zh' ? '移除扣款' : 'Unlink'
                  : language === 'zh' ? '删除' : 'Delete',
                icon: <Trash2 className="h-4 w-4" />,
                tone: 'danger',
                onSelect: () => onDelete(binding.id),
              },
            ]}
          >
          <div
            className={`relative flex items-center ${
              swipeEnabled && (isHighlighted || isSpendHovered) ? 'bg-black/[0.04] dark:bg-white/[0.06]' : ''
            }`}
          >
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-haspopup={onRequestMenu ? 'menu' : undefined}
              data-testid={`binding-row-${binding.id}`}
              onClick={onToggle}
              onContextMenu={(e) => {
                if (!onRequestMenu) return;
                e.preventDefault();
                onRequestMenu(binding, e.clientX, e.clientY);
              }}
              onKeyDown={(e) => {
                if (!onRequestMenu) return;
                if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                  e.preventDefault();
                  const r = e.currentTarget.getBoundingClientRect();
                  onRequestMenu(binding, r.left + 56, r.top + r.height - 4);
                }
              }}
              className="flex w-full items-center gap-3 px-3.5 py-2.5 sm:px-4 sm:py-3.5 text-left transition-colors hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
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
                  <span className="truncate text-[14px] font-semibold tracking-tight text-fg">
                    {displayName}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[12.5px] text-fg-2/85">
                  {metaSegments.join(' · ')}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:pr-7">
                {rightPriceDisplay ? (
                  <span className="flex flex-col items-end leading-tight">
                    <span className="text-[13px] font-semibold tabular-nums text-fg">
                      {rightPriceDisplay}
                    </span>
                    {/* Only a charge within a week earns colour; a running trial is always named. */}
                    {renewalInfo && renewalTone && (renewalInfo.isTrial || renewalInfo.urgency !== 'safe') && (
                      <span
                        data-testid={`renewal-hint-${binding.id}`}
                        className={`mt-0.5 text-[11px] font-medium tabular-nums ${renewalTone.text}`}
                      >
                        {formatRenewalRelative(renewalInfo, language, true)}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-xs text-fg-3">
                    {t('freeLabel')}
                  </span>
                )}
                <ChevronDown
                  className={`h-4 w-4 text-[#A1A1AA] transition-transform duration-[260ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
                    isExpanded ? 'rotate-180 text-fg' : ''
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
                  void onCopy(
                    binding,
                    originIdentity?.identifier ?? activeIdentity.identifier,
                  );
                }}
                aria-label={isCopied ? t('copied') : t('copyAccount')}
                title={isCopied ? t('copied') : t('copyAccount')}
                className={`hidden sm:inline-flex absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 items-center justify-center rounded-lg transition-all duration-150 ${
                  isCopied
                    ? 'opacity-100 bg-emerald-500/12 text-emerald-600 dark:bg-emerald-400/16 dark:text-emerald-400'
                    : 'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 text-fg-3 hover:bg-black/[0.06] hover:text-fg dark:hover:bg-white/[0.08]'
                }`}
              >
                {isCopied ? (
                  <Check className="icon-pop h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
          </SwipeableRow>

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
                    : { duration: 0.26, ease: [0.32, 0.72, 0, 1] }
                }
                className="overflow-hidden border-t border-black/[0.05] bg-black/[0.018] dark:border-white/[0.06] dark:bg-white/[0.025]"
              >
                <div className="space-y-3 px-4 py-3.5 pl-4 sm:pl-[62px]">
                  {/* 1. Clickable Dual-Link Path (Origin Identity -> Auth -> Billing Card) */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-fg-3">
                      {t('dualLinkPathLabel')}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {originIdentity && (
                        <button
                          type="button"
                          data-testid={`origin-jump-${binding.id}`}
                          disabled={originIdentity.id === activeIdentity.id}
                          onClick={() => onSelectCard(originIdentity.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-medium transition-colors ${
                            originIdentity.id === activeIdentity.id
                              ? 'border-black/[0.08] bg-white/80 text-fg dark:border-white/[0.1] dark:bg-white/[0.06]'
                              : 'border-black/[0.1] bg-white text-fg hover:border-black/25 dark:border-white/[0.12] dark:bg-white/[0.07] dark:hover:border-white/28'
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

                      <span className="rounded-lg border border-black/[0.07] bg-black/[0.03] px-2 py-1 font-medium text-fg-2 dark:border-white/[0.08] dark:bg-white/[0.04]">
                        {getAuthMethodLabel(language, binding.authMethod)}
                      </span>

                      {billingBankCard && (
                        <>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" />
                          <button
                            type="button"
                            data-testid={`billing-jump-${binding.id}`}
                            disabled={billingBankCard.id === activeIdentity.id}
                            onClick={() => onSelectCard(billingBankCard.id)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-medium transition-colors ${
                              billingBankCard.id === activeIdentity.id
                                ? 'border-black/[0.08] bg-white/80 text-fg dark:border-white/[0.1] dark:bg-white/[0.06]'
                                : 'border-black/[0.08] bg-black/[0.025] text-[#3F3F46] hover:bg-black/[0.06] hover:text-fg dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-[#D4D4D8] dark:hover:bg-white/[0.08]'
                            }`}
                          >
                            <IdentityLogoBadge identity={billingBankCard} size="micro" />
                            <span className="max-w-[140px] truncate">
                              {billingBankCard.bankName || billingBankCard.label}
                            </span>
                            <span className="text-xs opacity-75">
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
                        <span className="text-fg-3">
                          {renewalInfo.isTrial
                            ? language === 'zh'
                              ? '免费试用'
                              : 'Free trial'
                            : t('renewalProgressLabel')}
                        </span>
                        <span className={`font-medium ${renewalTone.text}`}>
                          {formatRenewalRelative(renewalInfo, language)} ·{' '}
                          {formatRenewalSchedule(renewalInfo, language)}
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
                        <div className="flex items-center gap-1.5 text-fg-2">
                          <User className="h-3.5 w-3.5 shrink-0 opacity-65" />
                          <span>{t('accountLabel')}:</span>
                          <span
                            data-testid="binding-account-name"
                            className={`truncate font-medium text-fg ${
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
                        <p className="leading-relaxed text-fg-2">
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
                          void onCopy(
                            binding,
                            originIdentity?.identifier ??
                              activeIdentity.identifier,
                          )
                        }
                        className="inline-flex h-7.5 items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-2.5 text-xs font-medium text-fg-2 transition-colors hover:border-black/18 hover:text-fg dark:border-white/[0.1] dark:bg-white/[0.04] dark:hover:border-white/20"
                      >
                        {isCopied ? (
                          <>
                            <Check className="icon-pop h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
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
                      data-testid={`binding-edit-${binding.id}`}
                      onClick={() => onEdit(binding)}
                      className="inline-flex h-7.5 items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-2.5 text-xs font-medium text-fg-2 transition-colors hover:border-black/18 hover:text-fg dark:border-white/[0.1] dark:bg-white/[0.04] dark:hover:border-white/20"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>{t('editBinding')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDelete(binding.id)}
                      className="ml-auto inline-flex h-7.5 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-fg-3 transition-colors hover:bg-red-500/10 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{isBillingOnly ? t('unlinkPaymentCard') : t('deleteBinding')}</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
  );
}
