import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CalendarPlus, Check } from 'lucide-react';
import { getBindingDisplayName, getServiceById } from '../../data/serviceCatalog';
import type { AppBinding, CurrencyCode, IdentityCard, Language } from '../../types/vault';
import { exportRenewalCalendar } from '../../utils/calendarExport';
import {
  assignTimelineLanes,
  formatRenewalRelative,
  getRenewalsWithin,
} from '../../utils/renewal';
import { ServiceBadge } from '../ServiceBadge';
import { formatPriceAmount, getRenewalTone } from './walletUtils';

const WINDOW_DAYS = 30;
const LABEL_PX = 184; // label width incl. breathing room
const LANE_PX = 44;
const AXIS_Y = 21; // the axis line, under the date labels
const AXIS_PX = 34; // first lane starts here

const startOfToday = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/**
 * Today's local midnight, refreshed when the date changes (timer at midnight, and
 * on returning to the tab), so a PWA left open overnight doesn't show yesterday.
 */
function useToday(): number {
  const [today, setToday] = useState(startOfToday);
  useEffect(() => {
    const sync = () => setToday(startOfToday());
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    const timer = window.setTimeout(sync, nextMidnight - now.getTime() + 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [today]);
  return today;
}

interface RenewalTimelineProps {
  bindings: AppBinding[];
  identities: IdentityCard[];
  language: Language;
  onJump: (identityId: string, bindingId: string) => void;
}

/**
 * Desktop strip under the wallet: every charge in the next 30 days across all
 * cards, placed on a day axis. Monochrome except the same rose/amber scale the
 * rows use for "this week".
 */
export function RenewalTimeline({ bindings, identities, language, onJump }: RenewalTimelineProps) {
  const zh = language === 'zh';
  const axisRef = useRef<HTMLDivElement | null>(null);
  const [axisWidth, setAxisWidth] = useState(0);
  const [exported, setExported] = useState(false);
  useEffect(() => {
    if (!exported) return;
    const timer = window.setTimeout(() => setExported(false), 2400);
    return () => window.clearTimeout(timer);
  }, [exported]);

  useLayoutEffect(() => {
    const el = axisRef.current;
    if (!el) return;
    const update = () => setAxisWidth(el.clientWidth);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const today = useToday();
  const items = useMemo(
    () => getRenewalsWithin(bindings, identities, WINDOW_DAYS, new Date(today)),
    [bindings, identities, today],
  );

  const slots = useMemo(() => {
    const labelDays = axisWidth > 0 ? (LABEL_PX / axisWidth) * WINDOW_DAYS : 5;
    return assignTimelineLanes(
      items.map((i) => i.countdown.daysUntil),
      { windowDays: WINDOW_DAYS, labelDays },
    );
  }, [items, axisWidth]);

  const totals = useMemo(() => {
    const byCurrency = new Map<CurrencyCode, number>();
    for (const { binding } of items) {
      const sub = binding.subscription;
      if (!sub || typeof sub.price !== 'number' || sub.price <= 0) continue;
      const cur = sub.currency ?? 'MYR';
      byCurrency.set(cur, (byCurrency.get(cur) ?? 0) + sub.price);
    }
    return [...byCurrency.entries()]
      .map(([cur, sum]) => `${cur} ${formatPriceAmount(Math.round(sum * 100) / 100)}`)
      .join(' + ');
  }, [items]);

  // Week ticks: today, +7, +14, +21, +28 (dated, so the axis reads as a calendar).
  const ticks = useMemo(() => {
    const base = new Date(today);
    return [0, 7, 14, 21, 28].map((offset) => {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
      return {
        offset,
        label: offset === 0 ? (zh ? '今天' : 'Today') : `${d.getMonth() + 1}/${d.getDate()}`,
      };
    });
  }, [zh, today]);

  if (items.length === 0) return null;

  const laneCount = Math.max(1, ...slots.map((s) => s.lane + 1));
  const pct = (day: number) => `${(day / WINDOW_DAYS) * 100}%`;

  return (
    <section
      data-testid="renewal-timeline"
      aria-label={zh ? '未来 30 天扣款' : 'Charges in the next 30 days'}
      className="rounded-2xl border border-black/[0.08] bg-white/85 px-5 pb-4 pt-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-white/[0.09] dark:bg-[#111116]/85"
    >
      <div className="mb-3 flex items-center gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-fg-2 uppercase">
          {zh ? '未来 30 天扣款' : 'Next 30 days'}
        </h3>
        <span className="text-xs text-fg-3">{zh ? '全部卡' : 'All cards'}</span>
        <span className="ml-auto text-xs tabular-nums text-fg-3">
          {zh ? `${items.length} 笔` : `${items.length} charge${items.length > 1 ? 's' : ''}`}
          {totals && (
            <>
              {' · '}
              <span className="font-semibold text-fg">{totals}</span>
            </>
          )}
        </span>
        <button
          type="button"
          data-testid="timeline-export-calendar"
          onClick={() => {
            const n = exportRenewalCalendar(bindings, language, (b) => getBindingDisplayName(b, language));
            if (n > 0) setExported(true);
          }}
          title={zh ? '导出 .ics 到日历（扣款前一天提醒）' : 'Export .ics to your calendar (reminder the day before)'}
          aria-label={zh ? '导出到日历' : 'Add to calendar'}
          className="tactile-press -my-1 inline-flex h-8 w-8 items-center justify-center rounded-full text-fg-3 transition-colors hover:bg-black/[0.05] hover:text-fg dark:hover:bg-white/[0.07]"
        >
          {exported ? (
            <Check className="icon-pop h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <CalendarPlus className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      <div ref={axisRef} className="relative" style={{ height: AXIS_PX + laneCount * LANE_PX }}>
        {/* Axis */}
        <div className="absolute inset-x-0 h-px bg-black/[0.09] dark:bg-white/[0.1]" style={{ top: AXIS_Y }} />
        {ticks.map((tick) => (
          <div
            key={tick.offset}
            className={`absolute top-0 flex flex-col ${
              tick.offset === 0 ? 'items-start' : '-translate-x-1/2 items-center'
            }`}
            style={{ left: pct(tick.offset) }}
          >
            <span className="text-[10px] leading-[14px] tabular-nums text-fg-3">{tick.label}</span>
            <span className="mt-[3px] h-[8px] w-px bg-black/[0.12] dark:bg-white/[0.14]" />
          </div>
        ))}

        {items.map((item, i) => {
          const { binding, countdown } = item;
          const slot = slots[i];
          const tone = getRenewalTone(countdown.urgency);
          const loud = countdown.urgency !== 'safe' || countdown.isTrial;
          const sub = binding.subscription;
          const name = getBindingDisplayName(binding, language);
          const amount =
            sub && typeof sub.price === 'number' && sub.price > 0
              ? `${sub.currency ?? 'MYR'} ${formatPriceAmount(sub.price)}`
              : '';
          const relative = formatRenewalRelative(countdown, language, true);
          const top = AXIS_PX + slot.lane * LANE_PX;
          const markerX = pct(countdown.daysUntil);
          return (
            <div key={`${binding.id}:${countdown.daysUntil}`}>
              {/* Marker on the axis + a hairline stem down to its label (labels sit above stems) */}
              <span
                aria-hidden="true"
                className={`absolute h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white dark:ring-[#111116] ${
                  loud ? tone.dot : 'bg-zinc-400 dark:bg-zinc-500'
                }`}
                style={{ left: markerX, top: AXIS_Y + 0.5 }}
              />
              <span
                aria-hidden="true"
                className="absolute w-px -translate-x-1/2 bg-black/[0.08] dark:bg-white/[0.09]"
                style={{ left: markerX, top: AXIS_Y + 4, height: top - AXIS_Y - 2 }}
              />
              <button
                type="button"
                // A plan's later charge in the same window gets a day suffix.
                data-testid={
                  items.findIndex((x) => x.binding.id === binding.id) === i
                    ? `timeline-item-${binding.id}`
                    : `timeline-item-${binding.id}-${countdown.daysUntil}`
                }
                onClick={() => onJump(binding.identityId, binding.id)}
                aria-label={[name, relative, amount].filter(Boolean).join(zh ? '，' : ', ')}
                className="tactile-press group absolute z-10 flex items-center gap-2 rounded-xl bg-white/85 py-1 pl-1 pr-2 text-left transition-colors hover:bg-zinc-100 dark:bg-[#111116]/85 dark:hover:bg-[#1c1c22]"
                style={{ left: pct(slot.start), top, width: LABEL_PX - 10 }}
              >
                <ServiceBadge
                  service={getServiceById(binding.serviceId, binding.serviceName, binding.serviceDomain)}
                  serviceId={binding.serviceId}
                  serviceName={binding.serviceName}
                  serviceDomain={binding.serviceDomain}
                  size="xxs"
                />
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-[12px] font-semibold text-fg">{name}</span>
                  <span className="block truncate text-[10.5px] tabular-nums text-fg-3">
                    <span className={loud ? `font-medium ${tone.text}` : ''}>{relative}</span>
                    {amount && ` · ${amount}`}
                  </span>
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
