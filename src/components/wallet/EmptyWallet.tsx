import { CreditCard, Mail, Smartphone, Sparkles } from 'lucide-react';
import { useT } from '../../i18n/translations';
import type { IdentityType } from '../../types/vault';

export interface EmptyWalletProps {
  onAddIdentity: () => void;
  onAddIdentityWithType?: (type: IdentityType) => void;
  onLoadDemo: () => void;
}

/**
 * Empty wallet state: quick add-by-type buttons plus demo-data loader.
 */
export function EmptyWallet({
  onAddIdentity,
  onAddIdentityWithType,
  onLoadDemo,
}: EmptyWalletProps) {
  const { t } = useT();

  const triggerAddType = (kind: IdentityType) => {
    if (onAddIdentityWithType) onAddIdentityWithType(kind);
    else onAddIdentity();
  };

  return (
    <section className="mx-auto max-w-2xl px-4 pb-28 pt-10 sm:px-6 sm:py-16">
      <div className="liquid-glass rounded-[28px] px-6 py-10 text-center sm:px-10 sm:py-12">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[26%] bg-black/[0.05] text-fg dark:bg-white/[0.08]">
          <CreditCard className="h-7 w-7" />
        </div>
        <h2 className="mt-5 text-xl font-semibold tracking-tight text-fg">
          {t('emptyWalletTitle')}
        </h2>
        <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-fg-2">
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
              className="tactile-press group flex h-12 sm:h-auto sm:flex-col items-center justify-center gap-2 rounded-2xl border border-black/[0.08] bg-white/85 px-4 py-3 text-xs font-semibold text-fg transition-all hover:-translate-y-0.5 hover:border-black/20 hover:bg-white dark:border-white/[0.09] dark:bg-white/[0.04] dark:hover:border-white/20 dark:hover:bg-white/[0.08]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fg text-white transition-transform group-hover:scale-105 dark:text-[#09090B]">
                <Icon className="h-4 w-4" />
              </span>
              <span className="whitespace-nowrap">{label}</span>
            </button>
          ))}
        </div>

        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={onLoadDemo}
            className="tactile-press inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-black/[0.045] px-5 text-xs font-medium text-fg-2 transition-colors hover:bg-black/[0.08] hover:text-fg dark:bg-white/[0.06] dark:hover:bg-white/[0.11]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t('loadDemoData')}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
