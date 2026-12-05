import type { Dispatch, SetStateAction } from 'react';
import { useT } from '../../i18n/translations';
import type { CurrencyCode, ServiceCatalogItem } from '../../types/vault';
import { ServiceBadge } from '../ServiceBadge';

export interface PerServicePaidRow {
  planName: string;
  price: string;
  renewalDay: string;
}

export interface BatchPaidRowsProps {
  selectedServices: ServiceCatalogItem[];
  perService: Record<string, PerServicePaidRow>;
  onPerServiceChange: Dispatch<SetStateAction<Record<string, PerServicePaidRow>>>;
  currency: CurrencyCode;
}

/**
 * Batch + paid: each selected service gets its own plan / price / renewal day row.
 */
export function BatchPaidRows({
  selectedServices,
  perService,
  onPerServiceChange,
  currency,
}: BatchPaidRowsProps) {
  const { t, language } = useT();

  return (
    <div data-testid="batch-paid-rows" className="space-y-2">
      <p className="text-[11px] font-semibold text-fg-2">
        {language === 'zh'
          ? '每个 App 单独填写（留空也可以，之后再补）'
          : 'Fill in each app separately (blank is fine, add later)'}
      </p>
      {selectedServices.map((svc) => {
        const row = perService[svc.id] ?? { planName: '', price: '', renewalDay: '' };
        const update = (patch: Partial<typeof row>) =>
          onPerServiceChange((prev) => ({ ...prev, [svc.id]: { ...row, ...patch } }));
        const svcName = language === 'zh' ? svc.nameZh || svc.name : svc.name;
        return (
          <div
            key={svc.id}
            className="grid grid-cols-[minmax(0,1fr)_76px_56px] items-center gap-2 rounded-xl border border-black/[0.07] bg-white/70 p-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_88px_64px] dark:border-white/[0.08] dark:bg-white/[0.03]"
          >
            <div className="flex min-w-0 items-center gap-2">
              <ServiceBadge service={svc} size="xxs" />
              <span className="truncate text-xs font-semibold text-fg">{svcName}</span>
            </div>
            <input
              aria-label={`${svcName} ${t('quickPickPlanName')}`}
              type="text"
              value={row.planName}
              onChange={(e) => update({ planName: e.target.value })}
              placeholder={t('quickPickPlanName')}
              className="col-span-3 order-last h-8 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-xs text-fg placeholder:text-zinc-400 focus:border-[#111113] focus:outline-none sm:order-none sm:col-span-1 dark:border-white/[0.1] dark:bg-[#141418]"
            />
            <input
              aria-label={`${svcName} ${t('quickPickPrice')}`}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={row.price}
              onChange={(e) => update({ price: e.target.value })}
              placeholder={currency}
              className="h-8 w-full rounded-lg border border-black/[0.1] bg-white px-2 text-xs tabular-nums text-fg placeholder:text-zinc-400 focus:border-[#111113] focus:outline-none dark:border-white/[0.1] dark:bg-[#141418]"
            />
            <input
              aria-label={`${svcName} ${t('quickPickRenewalDay')}`}
              type="number"
              min="1"
              max="31"
              inputMode="numeric"
              value={row.renewalDay}
              onChange={(e) => update({ renewalDay: e.target.value })}
              placeholder={language === 'zh' ? '日' : 'Day'}
              className="h-8 w-full rounded-lg border border-black/[0.1] bg-white px-2 text-xs tabular-nums text-fg placeholder:text-zinc-400 focus:border-[#111113] focus:outline-none dark:border-white/[0.1] dark:bg-[#141418]"
            />
          </div>
        );
      })}
    </div>
  );
}
