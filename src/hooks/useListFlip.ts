import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

const FLIP_ATTR = 'data-flip-key';

/**
 * Glides list rows to their new place when the same rows are re-ordered or one
 * is removed (sort, delete), without the per-row layout measuring that Framer
 * Motion's `layout` prop does on every mount.
 *
 * Positions are recorded in an animation frame after each commit, when layout is
 * already clean, so reading them costs nothing. Only when the order actually
 * changes do we measure the new layout and play a transform-only animation.
 * A completely new set of rows (switching cards or filters) is not animated.
 */
export function useListFlip(
  containerRef: RefObject<HTMLElement | null>,
  keys: readonly string[],
  { disabled = false, duration = 320 }: { disabled?: boolean; duration?: number } = {},
) {
  const lastTops = useRef<Map<string, number>>(new Map());
  const lastKeys = useRef<readonly string[]>([]);
  const signature = keys.join('|');

  useLayoutEffect(() => {
    const container = containerRef.current;
    const prevKeys = lastKeys.current;
    lastKeys.current = keys;
    if (!container || disabled || prevKeys.length === 0) return;

    const kept = keys.filter((k) => prevKeys.includes(k));
    const sameOrder =
      kept.length === keys.length &&
      kept.length === prevKeys.length &&
      kept.every((k, i) => prevKeys[i] === k);
    // New set of rows, or nothing moved: no glide.
    if (kept.length === 0 || sameOrder) return;

    const rows = container.querySelectorAll<HTMLElement>(`[${FLIP_ATTR}]`);
    rows.forEach((row) => {
      const key = row.getAttribute(FLIP_ATTR);
      if (!key) return;
      const before = lastTops.current.get(key);
      if (before === undefined) return;
      const delta = before - row.getBoundingClientRect().top;
      if (Math.abs(delta) < 1 || typeof row.animate !== 'function') return;
      row.animate(
        [{ transform: `translate3d(0, ${delta}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
        { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    });
    // `keys` is represented by `signature`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, disabled, duration, containerRef]);

  // Record positions after the frame has been laid out (free to read then).
  const scheduleRef = useRef<() => void>(() => {});
  const observed = useRef<HTMLElement | null>(null);
  const roRef = useRef<ResizeObserver | null>(null);
  useEffect(() => {
    let raf = 0;
    const record = () => {
      const container = containerRef.current;
      if (!container) return;
      const next = new Map<string, number>();
      container.querySelectorAll<HTMLElement>(`[${FLIP_ATTR}]`).forEach((row) => {
        const key = row.getAttribute(FLIP_ATTR);
        if (key) next.set(key, row.getBoundingClientRect().top);
      });
      lastTops.current = next;
    };
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(record);
      });
    };
    scheduleRef.current = schedule;
    // Rows move when the page scrolls or a row above expands; keep the record fresh.
    window.addEventListener('scroll', schedule, { passive: true });
    roRef.current = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      roRef.current?.disconnect();
      roRef.current = null;
      observed.current = null;
    };
  }, [containerRef]);

  // Only re-record when the list membership/order changes or ResizeObserver fires,
  // avoiding pointless double-rAF layout reads on unrelated clicks/hovers.
  useEffect(() => {
    const container = containerRef.current;
    if (container !== observed.current) {
      if (observed.current) roRef.current?.unobserve(observed.current);
      if (container) roRef.current?.observe(container);
      observed.current = container;
    }
    scheduleRef.current();
  }, [containerRef, signature]);
}

export const flipKeyProps = (key: string) => ({ [FLIP_ATTR]: key });
