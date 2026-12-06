import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';

export interface ContextMenuItem {
  id: string;
  label: string;
  icon: ReactNode;
  hint?: string;
  tone?: 'danger';
  onSelect: () => void;
}

interface RowContextMenuProps {
  x: number;
  y: number;
  title?: string;
  items: ContextMenuItem[];
  onClose: () => void;
  reduceMotion?: boolean;
}

const MENU_WIDTH = 220;

/**
 * Small glass context menu opened by right-click (or the keyboard Menu key /
 * Shift+F10) on a list row. Arrow keys move, Enter selects, Escape closes, and
 * focus returns to whatever had it before.
 */
export function RowContextMenu({ x, y, title, items, onClose, reduceMotion }: RowContextMenuProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  const [active, setActive] = useState(0);
  const openerRef = useRef<HTMLElement | null>(
    typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null,
  );

  // Keep the menu inside the viewport.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const h = el.offsetHeight;
    const left = Math.max(8, Math.min(x, window.innerWidth - MENU_WIDTH - 8));
    const top = y + h + 8 > window.innerHeight ? Math.max(8, y - h) : y;
    setPos({ left, top });
  }, [x, y]);

  // The parent passes a new onClose on every render; read the latest from a ref so
  // the effect below runs once per opening (it focuses the first item).
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const onClose = () => onCloseRef.current();
    const buttons = () => Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    buttons()[0]?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const list = buttons();
        const cur = list.findIndex((b) => b === document.activeElement);
        const next = (cur + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
        list[next]?.focus();
        setActive(next);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        onClose();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onScrollOrResize = () => onClose();
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    const opener = openerRef.current;
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <motion.div
      ref={ref}
      role="menu"
      aria-label={title}
      data-testid="row-context-menu"
      initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: pos.left, top: pos.top, width: MENU_WIDTH }}
      className="glass-pop fixed z-[70] origin-top-left overflow-hidden rounded-2xl p-1.5"
    >
      {title && (
        <div className="truncate px-2.5 pb-1 pt-1 text-[11px] font-semibold text-fg-3">{title}</div>
      )}
      {items.map((item, i) => (
        <button
          key={item.id}
          type="button"
          role="menuitem"
          data-testid={`row-menu-${item.id}`}
          onMouseEnter={() => setActive(i)}
          onFocus={() => setActive(i)}
          onClick={() => {
            onClose();
            item.onSelect();
          }}
          className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium outline-none transition-colors ${
            item.tone === 'danger' ? 'text-rose-600 dark:text-rose-400' : 'text-fg'
          } ${
            active === i
              ? item.tone === 'danger'
                ? 'bg-rose-500/10'
                : 'bg-black/[0.05] dark:bg-white/[0.08]'
              : ''
          }`}
        >
          <span className="flex h-4 w-4 shrink-0 items-center justify-center opacity-80">{item.icon}</span>
          <span className="flex-1 truncate">{item.label}</span>
          {item.hint && <span className="font-mono text-[10px] text-fg-3">{item.hint}</span>}
        </button>
      ))}
    </motion.div>,
    document.body,
  );
}
