import type { Dispatch, RefObject, SetStateAction } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Filter, RotateCcw } from 'lucide-react';
import { getCategoryLabel, useT } from '../../i18n/translations';
import type { ServiceCategory } from '../../types/vault';
import { SPRING_FAST, type GraphMode } from './graphUtils';

export interface GraphToolbarProps {
  linkCount: number;
  isolationActive: boolean;
  onResetFocus: () => void;
  hasBankCards: boolean;
  graphMode: GraphMode;
  onGraphModeChange: (mode: GraphMode) => void;
  paidOnly: boolean;
  onPaidOnlyChange: (paidOnly: boolean) => void;
  availableCategories: ReadonlyArray<{ id: ServiceCategory }>;
  selectedCategory: ServiceCategory | 'all';
  onSelectedCategoryChange: (category: ServiceCategory | 'all') => void;
  isCategoryMenuOpen: boolean;
  onCategoryMenuOpenChange: Dispatch<SetStateAction<boolean>>;
  categoryDropdownRef: RefObject<HTMLDivElement | null>;
  prefersReducedMotion: boolean | null;
}

/**
 * Compact Single-Screen Header & Balanced Mobile/Desktop Filters
 * (title + link count, graph-mode switcher, paid-only toggle, category popover).
 */
export function GraphToolbar({
  linkCount,
  isolationActive,
  onResetFocus,
  hasBankCards,
  graphMode,
  onGraphModeChange,
  paidOnly,
  onPaidOnlyChange,
  availableCategories,
  selectedCategory,
  onSelectedCategoryChange,
  isCategoryMenuOpen,
  onCategoryMenuOpenChange,
  categoryDropdownRef,
  prefersReducedMotion,
}: GraphToolbarProps) {
  const { t, language } = useT();

  return (
    <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-xl sm:text-[22px] font-semibold tracking-[-0.025em] text-fg">
            {t('graphTitle')}
          </h1>
          <span className="text-xs tabular-nums text-fg-3">
            {linkCount} {language === 'zh' ? '条链路' : 'links'}
          </span>
        </div>

        {isolationActive && (
          <button
            type="button"
            onClick={onResetFocus}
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
                  onClick={() => onGraphModeChange(mode.id)}
                  className={`relative inline-flex h-7.5 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'text-white dark:text-[#FAFAFA]'
                      : 'text-fg-2 hover:text-fg'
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
              onClick={() => onPaidOnlyChange(false)}
              className={`relative inline-flex h-7.5 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors ${
                !paidOnly
                  ? 'text-fg'
                  : 'text-fg-2 hover:text-fg'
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
              onClick={() => onPaidOnlyChange(true)}
              className={`relative inline-flex h-7.5 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors ${
                paidOnly
                  ? 'text-fg'
                  : 'text-fg-2 hover:text-fg'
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
                onClick={() => onCategoryMenuOpenChange((open) => !open)}
                className={`inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-all ${
                  selectedCategory !== 'all' || isCategoryMenuOpen
                    ? 'border-black/22 bg-white text-fg dark:border-white/25 dark:bg-[#1A1A21]'
                    : 'border-black/[0.08] bg-white/80 text-fg-2 hover:border-black/18 hover:text-fg dark:border-white/[0.09] dark:bg-[#121216]/85 dark:hover:border-white/18'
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
                            onSelectedCategoryChange(option.id);
                            onCategoryMenuOpenChange(false);
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                            isOptionSelected
                              ? 'bg-black/[0.06] font-semibold text-fg dark:bg-white/[0.1]'
                              : 'text-zinc-600 hover:bg-black/[0.04] hover:text-fg dark:text-zinc-300 dark:hover:bg-white/[0.06]'
                          }`}
                        >
                          <span className="truncate">{option.label}</span>
                          {isOptionSelected && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-fg" />
                          )}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {isolationActive && (
            <button
              type="button"
              onClick={onResetFocus}
              className="hidden sm:inline-flex h-8.5 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#111113] px-3 text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-colors hover:bg-zinc-800 dark:border dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-[#FAFAFA] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] dark:hover:bg-white/[0.18]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('graphResetFocus')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
