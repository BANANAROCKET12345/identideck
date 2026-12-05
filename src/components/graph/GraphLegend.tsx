import { CreditCard, GitBranch } from 'lucide-react';
import { useT } from '../../i18n/translations';

/**
 * Prominent Top Legend Bar (Compact 1-row on mobile, full descriptive on sm+)
 */
export function GraphLegend() {
  const { language } = useT();

  return (
    <div
      data-testid="graph-top-legend"
      className="relative z-20 mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] pb-2 text-xs text-fg-2 sm:mb-3.5 sm:pb-2.5 dark:border-white/[0.07]"
    >
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 sm:gap-x-5 sm:gap-y-1.5">
        <span className="inline-flex items-center gap-1.5 sm:gap-2">
          <span className="inline-block h-0.5 w-4 rounded-full bg-[#27272A] sm:w-5 dark:bg-[#E4E4E7]" />
          <span className="sm:hidden">{language === 'zh' ? '直注' : 'Direct'}</span>
          <span className="hidden sm:inline">
            {language === 'zh' ? '实线 = 直注 / 手机验证' : 'Solid = Direct / SMS'}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 sm:gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-zinc-400 sm:w-5 dark:border-zinc-400" />
          <GitBranch className="hidden h-3.5 w-3.5 opacity-75 sm:inline" />
          <span className="sm:hidden">OAuth</span>
          <span className="hidden sm:inline">
            {language === 'zh' ? '灰虚线 = OAuth 授权' : 'Gray Dashed = OAuth'}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 sm:gap-2">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-amber-500 sm:w-5" />
          <CreditCard className="hidden h-3.5 w-3.5 text-amber-600 sm:inline dark:text-amber-400" />
          <span className="sm:hidden">{language === 'zh' ? '银行扣款' : 'Auto-Debit'}</span>
          <span className="hidden sm:inline">
            {language === 'zh' ? '金虚线 = 银行自动扣款' : 'Gold Dashed = Auto-Debit'}
          </span>
        </span>
      </div>
      <span className="hidden md:inline text-xs text-fg-3">
        {language === 'zh'
          ? '点击任意节点隔离路径 · ESC 恢复'
          : 'Click any node to isolate · ESC resets'}
      </span>
    </div>
  );
}
