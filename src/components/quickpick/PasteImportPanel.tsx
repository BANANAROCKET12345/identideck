import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ClipboardPaste, Sparkles } from 'lucide-react';
import { getBillingCycleLabel, useT } from '../../i18n/translations';
import { parsePastedServices, type PastedServiceGuess } from '../../utils/pasteImport';
import { formatRenewalSchedule } from '../../utils/renewal';
import { usePrefersReducedMotion } from '../MotionPrimitives';
import { ServiceBadge } from '../ServiceBadge';
import { formatPriceAmount } from '../wallet/walletUtils';

interface PasteImportPanelProps {
  /** Service ids already bound to the target identity (shown as "already added"). */
  existingServiceIds: Set<string>;
  onApply: (guesses: PastedServiceGuess[]) => void;
}

/**
 * Paste a list of apps, receipt lines or statement rows; we recognise services,
 * prices and renewal days locally, show a preview, and only add what is ticked.
 */
export function PasteImportPanel({ existingServiceIds, onApply }: PasteImportPanelProps) {
  const { language } = useT();
  const reduceMotion = usePrefersReducedMotion();
  const zh = language === 'zh';
  const [text, setText] = useState('');
  const [parsedFor, setParsedFor] = useState<string | null>(null);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());

  const result = useMemo(
    () => (parsedFor !== null ? parsePastedServices(parsedFor) : null),
    [parsedFor],
  );
  const chosen = result?.items.filter((g) => !excluded.has(g.service.id)) ?? [];

  const recognise = () => {
    setExcluded(new Set());
    setParsedFor(text);
  };

  const pasteFromClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setText(clip);
        setExcluded(new Set());
        setParsedFor(clip);
      }
    } catch {
      // Clipboard permission denied: the textarea still works with Ctrl/Cmd+V.
    }
  };

  const describe = (g: PastedServiceGuess) => {
    const bits: string[] = [];
    if (g.price !== undefined) bits.push(`${g.currency ?? ''} ${formatPriceAmount(g.price)}`.trim());
    if (g.cycle && g.price !== undefined) bits.push(getBillingCycleLabel(language, g.cycle));
    if (g.renewalDay) {
      bits.push(
        formatRenewalSchedule(
          { renewalDay: g.renewalDay, renewalMonth: g.cycle === 'yearly' ? g.renewalMonth : undefined },
          language,
        ),
      );
    }
    return bits.length ? bits.join(' · ') : zh ? '免费 / 未写价格' : 'No price found';
  };

  return (
    <motion.div
      data-testid="paste-import-panel"
      initial={reduceMotion ? false : { opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden"
    >
      <div className="rounded-2xl border border-black/[0.08] bg-white p-3 dark:border-white/[0.09] dark:bg-[#141418]">
        <textarea
          data-testid="paste-import-text"
          aria-label={zh ? '粘贴要识别的文字' : 'Text to recognise'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              recognise();
            }
          }}
          rows={4}
          placeholder={
            zh
              ? '粘贴 App 清单、扣款短信或账单行，例如：\nNetflix RM54.90 每月3号\nSpotify $11.99 21st\nnotion, github, linear.app'
              : 'Paste a list of apps, receipts or statement lines, e.g.\nNetflix RM54.90 renews 3rd\nSpotify $11.99 21st\nnotion, github, linear.app'
          }
          className="block w-full resize-y rounded-xl border border-black/[0.08] bg-black/[0.02] px-3 py-2 text-xs leading-relaxed text-fg placeholder:text-zinc-400 focus:border-fg focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-white/[0.03] dark:placeholder:text-zinc-500 dark:focus:bg-[#141418]"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-[11px] text-fg-3">
            {zh ? '只在本机识别，不会上传。' : 'Recognised on this device only.'}
          </p>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={pasteFromClipboard}
              className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold text-fg-2 transition-colors hover:bg-black/[0.05] hover:text-fg dark:hover:bg-white/[0.07]"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              {zh ? '从剪贴板' : 'From clipboard'}
            </button>
            <button
              type="button"
              data-testid="paste-import-run"
              onClick={recognise}
              disabled={!text.trim()}
              className="inline-flex h-8 items-center gap-1 rounded-full bg-fg px-3.5 text-xs font-semibold text-white transition-transform hover:bg-zinc-800 active:scale-[0.97] disabled:opacity-40 dark:text-[#09090B] dark:hover:bg-zinc-200"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {zh ? '识别' : 'Recognise'}
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {result && (
            <motion.div
              key={parsedFor}
              initial={reduceMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className="mt-3 border-t border-black/[0.06] pt-3 dark:border-white/[0.07]"
            >
              {result.items.length === 0 ? (
                <p className="text-xs text-fg-2">
                  {zh ? '没认出任何 App。可以写 App 名字或网址再试。' : 'No apps recognised. Try app names or website addresses.'}
                </p>
              ) : (
                <ul className="space-y-1" data-testid="paste-import-results">
                  {result.items.map((g, i) => {
                    const on = !excluded.has(g.service.id);
                    const name = zh ? g.service.nameZh || g.service.name : g.service.name;
                    const already = existingServiceIds.has(g.service.id.toLowerCase());
                    return (
                      <motion.li
                        key={g.service.id}
                        initial={reduceMotion ? false : { opacity: 0, x: -4 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: reduceMotion ? 0 : Math.min(i, 8) * 0.025, duration: 0.16 }}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          onClick={() =>
                            setExcluded((prev) => {
                              const next = new Set(prev);
                              if (next.has(g.service.id)) next.delete(g.service.id);
                              else next.add(g.service.id);
                              return next;
                            })
                          }
                          className={`flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-black/[0.035] dark:hover:bg-white/[0.05] ${
                            on ? '' : 'opacity-45'
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
                              on
                                ? 'border-fg bg-fg text-white dark:text-[#09090B]'
                                : 'border-black/20 dark:border-white/25'
                            }`}
                          >
                            {on && <Check className="icon-pop h-3 w-3" strokeWidth={3} />}
                          </span>
                          <ServiceBadge service={g.service} size="xxs" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-semibold text-fg">
                              {name}
                              {already && (
                                <span className="ml-1.5 font-normal text-fg-3">
                                  {zh ? '已添加过' : 'already added'}
                                </span>
                              )}
                            </span>
                            <span className="block truncate text-[11px] tabular-nums text-fg-3">{describe(g)}</span>
                          </span>
                        </button>
                      </motion.li>
                    );
                  })}
                </ul>
              )}
              {result.unmatched.length > 0 && (
                <p className="mt-2 truncate text-[11px] text-fg-3" title={result.unmatched.join('\n')}>
                  {zh ? `${result.unmatched.length} 行没认出：` : `${result.unmatched.length} line(s) not recognised: `}
                  {result.unmatched.slice(0, 2).join(' · ')}
                </p>
              )}
              {chosen.length > 0 && (
                <div className="mt-2.5 flex justify-end">
                  <button
                    type="button"
                    data-testid="paste-import-apply"
                    onClick={() => onApply(chosen)}
                    className="inline-flex h-8 items-center gap-1 rounded-full bg-fg px-4 text-xs font-semibold text-white transition-transform hover:bg-zinc-800 active:scale-[0.97] dark:text-[#09090B] dark:hover:bg-zinc-200"
                  >
                    {zh ? `加入 ${chosen.length} 个并填写详情` : `Add ${chosen.length} & review details`}
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
