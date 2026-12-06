import { useT } from '../../i18n/translations';
import { percentLabel } from './walletUtils';

export interface SpendSegment {
  id: string;
  name: string;
  displayAmount: string;
  percent: number;
  rawPercent: number;
  /** Brand colour of the app (already contrast-checked for the theme). */
  color: string;
}

export interface SpendProportionBarProps {
  segments: SpendSegment[];
  hoveredId: string | null;
  onHoverChange: (id: string | null) => void;
  onSelectSegment: (id: string) => void;
  selectedId: string | null;
}

/**
 * Interactive 6px segmented spend bar. Each app keeps its brand colour, so the
 * bar, its legend and the app icons below read as one.
 */
export function SpendProportionBar({
  segments,
  hoveredId,
  onHoverChange,
  onSelectSegment,
  selectedId,
}: SpendProportionBarProps) {
  const { t } = useT();

  return (
    <div
      data-testid="spend-proportion-bar"
      className="space-y-2"
    >
      <div
        role="group"
        aria-label={t('spendBreakdownTitle')}
        className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]"
      >
        {/* Grows in from the left on mount (CSS only). */}
        <div className="bar-grow flex h-full w-full gap-[2px]">
        {segments.map((seg) => {
          const isDimmed = hoveredId !== null && hoveredId !== seg.id;
          return (
            <button
              key={seg.id}
              type="button"
              onMouseEnter={() => onHoverChange(seg.id)}
              onMouseLeave={() => onHoverChange(null)}
              onClick={() => onSelectSegment(seg.id)}
              aria-label={`${seg.name}: ${seg.displayAmount} (${percentLabel(seg)})`}
              title={`${seg.name}: ${seg.displayAmount} (${percentLabel(seg)})`}
              style={{
                width: `${Math.max(3, seg.rawPercent)}%`,
                opacity: isDimmed ? 0.32 : 1,
                backgroundColor: seg.color,
              }}
              className="h-full cursor-pointer first:rounded-l-full last:rounded-r-full transition-[width,opacity,background-color] duration-200 focus:outline-none"
            />
          );
        })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:gap-x-4">
        {segments.map((seg) => {
          const isDimmed = hoveredId !== null && hoveredId !== seg.id;
          const isSelectedSeg = selectedId === seg.id;
          return (
            <button
              key={seg.id}
              type="button"
              onMouseEnter={() => onHoverChange(seg.id)}
              onMouseLeave={() => onHoverChange(null)}
              onClick={() => onSelectSegment(seg.id)}
              style={{ opacity: isDimmed ? 0.45 : 1 }}
              className={`inline-flex max-w-full cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md transition-opacity duration-150 ${
                isSelectedSeg
                  ? 'text-fg'
                  : 'text-fg-2 hover:text-fg'
              }`}
            >
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: seg.color }} />
              <span className="font-medium text-fg">
                {seg.name}
              </span>
              <span className="tabular-nums">
                {seg.displayAmount}
              </span>
              <span className="tabular-nums text-fg-3">
                {percentLabel(seg)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
