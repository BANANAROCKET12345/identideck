import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpDown, Check } from 'lucide-react';
import { useT } from '../../i18n/translations';
import { BINDING_SORT_MODES, type BindingSortMode } from './walletUtils';

const LABELS: Record<BindingSortMode, { zh: string; en: string }> = {
  default: { zh: '默认顺序', en: 'Default' },
  price: { zh: '金额从高到低', en: 'Price, high to low' },
  renewal: { zh: '最近续费', en: 'Next renewal' },
  name: { zh: '名称 A–Z', en: 'Name A–Z' },
};
const SHORT: Record<BindingSortMode, { zh: string; en: string }> = {
  default: { zh: '排序', en: 'Sort' },
  price: { zh: '金额', en: 'Price' },
  renewal: { zh: '续费', en: 'Renewal' },
  name: { zh: '名称', en: 'Name' },
};

interface SortMenuProps {
  value: BindingSortMode;
  onChange: (mode: BindingSortMode) => void;
  reduceMotion?: boolean;
}

/** Quiet "Sort" text button with a small radio menu. */
export function SortMenu({ value, onChange, reduceMotion }: SortMenuProps) {
  const { language } = useT();
  const lang = language === 'zh' ? 'zh' : 'en';
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [dropUp, setDropUp] = useState(false);

  // Open upward when the menu would run under the screen edge or the phone’s bottom dock.
  useLayoutEffect(() => {
    if (!open || !wrapRef.current || !menuRef.current) return;
    const trigger = wrapRef.current.getBoundingClientRect();
    const dock = document.querySelector('[data-testid="mobile-bottom-dock"]')?.getBoundingClientRect();
    const floor = dock && dock.height > 0 ? Math.min(window.innerHeight, dock.top) : window.innerHeight;
    const need = menuRef.current.offsetHeight + 8;
    setDropUp(floor - trigger.bottom < need && trigger.top > need);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        wrapRef.current?.querySelector<HTMLButtonElement>('[data-testid="sort-menu-trigger"]')?.focus();
      }
    };
    window.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('keydown', onKey, true);
    // Focus the selected option for keyboard users.
    wrapRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        data-testid="sort-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`hit-area inline-flex items-center gap-1 whitespace-nowrap pb-1 text-xs font-medium transition-colors ${
          value !== 'default' || open ? 'text-fg' : 'text-fg-3 hover:text-fg'
        }`}
      >
        <ArrowUpDown className="h-3 w-3" />
        {SHORT[value][lang]}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={menuRef}
            role="menu"
            data-testid="sort-menu"
            data-placement={dropUp ? 'top' : 'bottom'}
            initial={reduceMotion ? false : { opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
              e.preventDefault();
              const items = Array.from(
                e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'),
              );
              const cur = items.findIndex((b) => b === document.activeElement);
              const next = (cur + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
              items[next]?.focus();
            }}
            className={`glass-pop absolute right-0 z-40 w-44 overflow-hidden rounded-2xl p-1.5 ${
              dropUp ? 'bottom-full mb-1.5 origin-bottom-right' : 'top-full mt-1.5 origin-top-right'
            }`}
          >
            {BINDING_SORT_MODES.map((mode) => {
              const checked = mode === value;
              return (
                <button
                  key={mode}
                  type="button"
                  role="menuitemradio"
                  aria-checked={checked}
                  data-testid={`sort-option-${mode}`}
                  onClick={() => {
                    onChange(mode);
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-fg outline-none transition-colors hover:bg-black/[0.05] focus-visible:bg-black/[0.05] dark:hover:bg-white/[0.08] dark:focus-visible:bg-white/[0.08]"
                >
                  <span className="flex-1">{LABELS[mode][lang]}</span>
                  {checked && <Check className="icon-pop h-3.5 w-3.5" />}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
