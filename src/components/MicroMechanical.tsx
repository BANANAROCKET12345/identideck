import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Search } from 'lucide-react';
import { usePrefersReducedMotion } from './MotionPrimitives';

/* ============================================================================
 * 1. OpticalFocusRuler — Apple Camera / Leica Gaussian Focal-Length Scale
 * Dense precision hairline ticks gliding smoothly under a center needle;
 * ticks elongate and illuminate along a Gaussian bell curve at center
 * and feather softly out at both ends. Supports:
 * - 1:1 continuous scroll sync via imperative `setProgress(float)` ref
 * - Direct pointer/touch scrubbing anchored to pointerdown startX/startIndex
 * - Click/tap jumps left or right of the center reticle
 * ========================================================================== */
export interface OpticalFocusRulerHandle {
  /** Drive the tick rail & Gaussian envelope smoothly from a continuous card index (0..count-1) with zero React re-renders. */
  setProgress: (progress: number, instant?: boolean) => void;
  /** Release live imperative overrides and hand styling back to `activeIndex`. */
  clearProgress: () => void;
}

export interface OpticalFocusRulerProps {
  count: number;
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  onScrubStart?: () => void;
  onScrubProgress?: (progress: number) => void;
  onScrubEnd?: (targetIndex: number) => void;
  ariaLabel?: string;
  className?: string;
}

const SUB_TICKS_PER_STEP = 5;
const TICK_PITCH_PX = 7;
const STEP_PX = SUB_TICKS_PER_STEP * TICK_PITCH_PX;

export const OpticalFocusRuler = forwardRef<
  OpticalFocusRulerHandle,
  OpticalFocusRulerProps
>(function OpticalFocusRuler(
  {
    count,
    activeIndex,
    onSelectIndex,
    onScrubStart,
    onScrubProgress,
    onScrubEnd,
    ariaLabel = 'Optical card ruler',
    className = '',
  },
  ref,
) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const tickRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const indexDigitRef = useRef<HTMLSpanElement | null>(null);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startProgress: number;
    lastProgress: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startProgress: activeIndex,
    lastProgress: activeIndex,
    moved: false,
  });

  // Build fine ticks with extra padding ticks on both ends for optical continuity
  const padTicks = 12;
  const coreTicks = Math.max(0, (count - 1) * SUB_TICKS_PER_STEP + 1);
  const totalTicks = coreTicks + padTicks * 2;
  const activeTickPos = padTicks + activeIndex * SUB_TICKS_PER_STEP;

  const isCardNotchAt = useCallback(
    (idx: number) =>
      idx >= padTicks &&
      idx <= padTicks + (count - 1) * SUB_TICKS_PER_STEP &&
      (idx - padTicks) % SUB_TICKS_PER_STEP === 0,
    [count],
  );

  const applyProgressDOM = useCallback(
    (rawProgress: number, instant = true) => {
      const clamped = Math.min(Math.max(0, count - 1), Math.max(0, rawProgress));
      const pos = padTicks + clamped * SUB_TICKS_PER_STEP;
      const rail = railRef.current;
      if (rail) {
        if (instant) {
          rail.style.transition = 'none';
        } else {
          rail.style.transition = '';
        }
        rail.style.transform = `translate3d(${(totalTicks / 2 - pos - 0.5) * TICK_PITCH_PX}px, 0, 0)`;
      }

      for (let idx = 0; idx < totalTicks; idx += 1) {
        const tickEl = tickRefs.current[idx];
        if (!tickEl) continue;
        const isNotch = isCardNotchAt(idx);
        const dist = Math.abs(idx - pos);
        const gaussian = Math.exp(-(dist * dist) / (2 * 3.1 * 3.1));
        const baseHeight = isNotch ? 8 : 5;
        const heightPx = Math.round((baseHeight + gaussian * 9.5) * 10) / 10;
        const opacity = Math.min(1, 0.2 + gaussian * 0.8);

        tickEl.style.transition = instant ? 'none' : '';
        tickEl.style.height = `${heightPx}px`;
        tickEl.style.opacity = String(opacity);
        if (dist < 0.5) {
          tickEl.style.width = '1.5px';
        } else if (isNotch) {
          tickEl.style.width = '1.25px';
        } else {
          tickEl.style.width = '1px';
        }
      }

      if (indexDigitRef.current) {
        indexDigitRef.current.textContent = String(Math.round(clamped) + 1).padStart(2, '0');
      }
    },
    [count, totalTicks, isCardNotchAt],
  );

  const clearProgressDOM = useCallback(() => {
    const rail = railRef.current;
    if (rail) {
      rail.style.transition = '';
      rail.style.transform = `translate3d(${(totalTicks / 2 - activeTickPos - 0.5) * TICK_PITCH_PX}px, 0, 0)`;
    }
    for (let idx = 0; idx < totalTicks; idx += 1) {
      const tickEl = tickRefs.current[idx];
      if (!tickEl) continue;
      const isNotch = isCardNotchAt(idx);
      const dist = Math.abs(idx - activeTickPos);
      const gaussian = Math.exp(-(dist * dist) / (2 * 3.1 * 3.1));
      const baseHeight = isNotch ? 8 : 5;
      const heightPx = Math.round((baseHeight + gaussian * 9.5) * 10) / 10;
      const opacity = Math.min(1, 0.2 + gaussian * 0.8);

      tickEl.style.transition = '';
      tickEl.style.height = `${heightPx}px`;
      tickEl.style.opacity = String(opacity);
      tickEl.style.width = '';
    }
    if (indexDigitRef.current) {
      indexDigitRef.current.textContent = String(activeIndex + 1).padStart(2, '0');
    }
  }, [activeIndex, activeTickPos, totalTicks, isCardNotchAt]);

  useImperativeHandle(
    ref,
    () => ({
      setProgress: (progress: number, instant = true) => {
        if (dragRef.current.active) return;
        applyProgressDOM(progress, instant);
      },
      clearProgress: () => {
        if (dragRef.current.active) return;
        clearProgressDOM();
      },
    }),
    [applyProgressDOM, clearProgressDOM],
  );

  useLayoutEffect(() => {
    if (count <= 1 || dragRef.current.active) return;
    clearProgressDOM();
  }, [activeIndex, count, clearProgressDOM]);

  if (count <= 1) return null;

  const finishScrub = (el: HTMLDivElement | null, clientX: number, cancelled = false) => {
    if (!dragRef.current.active) return;
    const { pointerId, moved, lastProgress, startProgress } = dragRef.current;
    dragRef.current.active = false;
    dragRef.current.pointerId = null;

    if (el && pointerId !== null) {
      try {
        if (el.hasPointerCapture?.(pointerId)) {
          el.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore synthetic events without capture
      }
    }

    let targetIndex = Math.min(count - 1, Math.max(0, Math.round(lastProgress)));
    if (cancelled) {
      targetIndex = Math.min(count - 1, Math.max(0, Math.round(startProgress)));
    } else if (!moved && el) {
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const stepDelta = Math.round((clientX - centerX) / STEP_PX);
      targetIndex = Math.min(count - 1, Math.max(0, activeIndex + stepDelta));
    }

    clearProgressDOM();
    if (onScrubEnd) {
      onScrubEnd(targetIndex);
    } else if (targetIndex !== activeIndex) {
      onSelectIndex(targetIndex);
    }
  };

  return (
    <div
      data-testid="optical-focus-ruler"
      aria-label={ariaLabel}
      className={`flex items-center justify-center gap-2.5 select-none ${className}`}
    >
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={1}
        aria-valuemax={count}
        aria-valuenow={activeIndex + 1}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            e.preventDefault();
            onSelectIndex((activeIndex + 1) % count);
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault();
            onSelectIndex((activeIndex - 1 + count) % count);
          }
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          dragRef.current = {
            active: true,
            pointerId: e.pointerId,
            startX: e.clientX,
            startProgress: activeIndex,
            lastProgress: activeIndex,
            moved: false,
          };
          try {
            e.currentTarget.setPointerCapture?.(e.pointerId);
          } catch {
            // Ignore synthetic events without capture
          }
          onScrubStart?.();
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.startX;
          if (Math.abs(dx) > 3) {
            dragRef.current.moved = true;
          }
          // Natural Leica / Carousel direction: drag left -> advance right to next card
          const nextProgress = Math.min(
            count - 1,
            Math.max(0, dragRef.current.startProgress - dx / STEP_PX),
          );
          dragRef.current.lastProgress = nextProgress;
          applyProgressDOM(nextProgress, true);

          if (onScrubProgress) {
            onScrubProgress(nextProgress);
          } else {
            const snapped = Math.round(nextProgress);
            if (snapped !== activeIndex) {
              onSelectIndex(snapped);
            }
          }
        }}
        onPointerUp={(e) => finishScrub(e.currentTarget, e.clientX, false)}
        onPointerCancel={(e) => finishScrub(e.currentTarget, e.clientX, true)}
        onLostPointerCapture={(e) => finishScrub(e.currentTarget, e.clientX, false)}
        className="hit-area touch-none relative flex h-6 w-[184px] cursor-ew-resize items-center justify-center overflow-hidden rounded-full focus:outline-none focus-visible:ring-1 focus-visible:ring-black/25 dark:focus-visible:ring-white/25"
        style={{
          WebkitMaskImage:
            'linear-gradient(90deg, transparent 0%, #000 18%, #000 82%, transparent 100%)',
          maskImage:
            'linear-gradient(90deg, transparent 0%, #000 18%, #000 82%, transparent 100%)',
        }}
      >
        {/* Fixed Center Leica Optical Reticle Needle */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 z-10 h-1 w-1 -translate-x-1/2 rounded-full bg-fg"
        />

        {/* Sliding Gaussian-Illuminated Tick Rail */}
        <div
          ref={railRef}
          className={`flex shrink-0 items-end ${
            prefersReducedMotion
              ? ''
              : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
          }`}
          style={{
            transform: `translate3d(${(totalTicks / 2 - activeTickPos - 0.5) * TICK_PITCH_PX}px, 0, 0)`,
          }}
        >
          {Array.from({ length: totalTicks }).map((_, idx) => {
            const isCardNotch = isCardNotchAt(idx);
            const dist = Math.abs(idx - activeTickPos);
            const gaussian = Math.exp(-(dist * dist) / (2 * 3.1 * 3.1));
            const baseHeight = isCardNotch ? 8 : 5;
            const heightPx = Math.round((baseHeight + gaussian * 9.5) * 10) / 10;
            const opacity = Math.min(1, 0.2 + gaussian * 0.8);

            return (
              <span
                key={idx}
                aria-hidden="true"
                className="flex shrink-0 items-end justify-center"
                style={{ width: `${TICK_PITCH_PX}px`, height: '18px' }}
              >
                <span
                  ref={(el) => {
                    tickRefs.current[idx] = el;
                  }}
                  className={`block rounded-full ${
                    dist < 0.5
                      ? 'w-[1.5px] bg-fg'
                      : isCardNotch
                        ? 'w-[1.25px] bg-fg'
                        : 'w-px bg-fg-2'
                  } ${
                    prefersReducedMotion
                      ? ''
                      : 'transition-[height,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]'
                  }`}
                  style={{ height: `${heightPx}px`, opacity }}
                />
              </span>
            );
          })}
        </div>
      </div>

      {/* Precision Monospace Card Index Readout */}
      <span className="text-xs tabular-nums tracking-tight text-fg-2">
        <span ref={indexDigitRef}>{String(activeIndex + 1).padStart(2, '0')}</span>
        <span className="text-fg-3">/{String(count).padStart(2, '0')}</span>
      </span>
    </div>
  );
});

/* ============================================================================
 * 2. SplitFlapValue — Mechanical 3D Split-Flap Digit Counter
 * Splits each changing digit into independent top/bottom physical flaps:
 * top flap folds down with cast shadow (first half), bottom flap unfolds
 * smoothly (second half) with 65ms stagger. Quiet & flush when idle.
 * ========================================================================== */
function SplitFlapChar({
  char,
  fromChar,
  delayMs,
  prefersReducedMotion,
}: {
  char: string;
  /** Digit shown before this one mounted (the same place in the previous card's total). */
  fromChar?: string;
  delayMs: number;
  prefersReducedMotion: boolean;
}) {
  const startsFlipped =
    fromChar !== undefined && fromChar !== char && !prefersReducedMotion && /\d/.test(char);
  const [prevChar, setPrevChar] = useState(startsFlipped ? fromChar : char);
  const [flipping, setFlipping] = useState(startsFlipped);
  const prevRef = useRef(startsFlipped ? fromChar : char);

  useEffect(() => {
    if (prevRef.current === char) return;
    const oldChar = prevRef.current;
    prevRef.current = char;

    if (prefersReducedMotion || !/\d/.test(char)) {
      setPrevChar(char);
      setFlipping(false);
      return;
    }

    setPrevChar(oldChar);
    setFlipping(true);
    const settleTimer = window.setTimeout(() => {
      setPrevChar(char);
      setFlipping(false);
    }, 340 + delayMs);
    return () => window.clearTimeout(settleTimer);
  }, [char, delayMs, prefersReducedMotion]);

  if (!/\d/.test(char)) {
    return (
      <span aria-hidden="true" className="inline-block px-[0.5px]">
        {char}
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="relative mx-[0.5px] inline-flex h-[1.18em] w-[0.66em] items-center justify-center rounded-[5px] bg-black/[0.035] align-baseline ring-1 ring-inset ring-black/[0.06] dark:bg-white/[0.045] dark:ring-white/[0.08]"
      style={{ perspective: '420px' }}
    >
      {/* Invisible baseline anchor so MYR / digits / /月 lock to the exact same typographic baseline */}
      <span className="invisible leading-[1.18em]">{char}</span>

      {/* Static upper half: target digit */}
      <span
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 overflow-hidden leading-[1.18em] text-center"
      >
        <span className="block">{char}</span>
      </span>

      {/* Static lower half: old digit during first half, target digit once settled */}
      <span
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 overflow-hidden leading-[1.18em] text-center"
      >
        <span className="block -translate-y-1/2">{flipping ? prevChar : char}</span>
      </span>

      {/* Center ultra-fine mechanical hinge seam */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 z-20 h-px -translate-y-1/2 bg-black/[0.1] dark:bg-black/45"
      />

      {/* Animated Top Flap Folding Down (0 -> -90deg with cast shadow) */}
      {flipping && (
        <motion.span
          key={`top-${prevChar}-${char}`}
          initial={{ rotateX: 0 }}
          animate={{ rotateX: -90 }}
          transition={{
            duration: 0.14,
            delay: delayMs / 1000,
            ease: [0.55, 0.06, 0.68, 0.19],
          }}
          style={{ transformOrigin: '50% 100%', backfaceVisibility: 'hidden' }}
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-1/2 overflow-hidden rounded-t-[5px] bg-[#ECECEF] leading-[1.18em] text-center shadow-inner dark:bg-[#17171C]"
        >
          <span className="block">{prevChar}</span>
        </motion.span>
      )}

      {/* Animated Bottom Flap Unfolding (90 -> 0deg) */}
      {flipping && (
        <motion.span
          key={`bot-${prevChar}-${char}`}
          initial={{ rotateX: 90 }}
          animate={{ rotateX: 0 }}
          transition={{
            duration: 0.16,
            delay: (delayMs + 135) / 1000,
            ease: [0.22, 1, 0.36, 1],
          }}
          style={{ transformOrigin: '50% 0%', backfaceVisibility: 'hidden' }}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-1/2 overflow-hidden rounded-b-[5px] bg-[#F4F4F6] leading-[1.18em] text-center dark:bg-[#1C1C22]"
        >
          <span className="block -translate-y-1/2">{char}</span>
        </motion.span>
      )}
    </span>
  );
}

export interface SplitFlapValueProps {
  text: string;
  className?: string;
  /**
   * Remembers the last text shown under this key, so a value that re-mounts
   * (e.g. the total when switching cards) flips over from the previous value
   * instead of just appearing.
   */
  memoryKey?: string;
}

const lastFlapText = new Map<string, string>();

export function SplitFlapValue({ text, className = '', memoryKey }: SplitFlapValueProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const chars = useMemo(() => Array.from(text), [text]);
  // Previous text, read once on mount; aligned from the right so the decimals line up.
  const [fromChars] = useState(() => {
    const prev = memoryKey ? lastFlapText.get(memoryKey) : undefined;
    return prev !== undefined && prev !== text ? Array.from(prev) : null;
  });
  useEffect(() => {
    if (memoryKey) lastFlapText.set(memoryKey, text);
  }, [memoryKey, text]);

  return (
    <span
      data-testid="split-flap-value"
      className={`inline-flex items-baseline tabular-nums ${className}`}
    >
      <span className="sr-only">{text}</span>
      {chars.map((ch, idx) => {
        const fromRight = chars.length - idx;
        const fromIdx = fromChars ? fromChars.length - fromRight : -1;
        return (
          <SplitFlapChar
            key={fromRight}
            char={ch}
            fromChar={fromChars ? (fromIdx >= 0 ? fromChars[fromIdx] : ' ') : undefined}
            delayMs={idx * 65}
            prefersReducedMotion={prefersReducedMotion}
          />
        );
      })}
    </span>
  );
}

/* ============================================================================
 * 3. SelectionFloatCapsule — Contextual Text Selection Velvet-Black Toolbar
 * Springs smoothly above any user-selected text without shifting layout;
 * offers instant 1-click Copy & Vault Search, then cleanly dismisses.
 * ========================================================================== */
export interface SelectionFloatCapsuleProps {
  language: 'zh' | 'en';
  onSearchText: (query: string) => void;
}

export function SelectionFloatCapsule({
  language,
  onSearchText,
}: SelectionFloatCapsuleProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [selectionState, setSelectionState] = useState<{
    text: string;
    x: number;
    y: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const capsuleRef = useRef<HTMLDivElement | null>(null);

  const dismiss = useCallback(() => {
    setSelectionState(null);
    setCopied(false);
  }, []);

  useEffect(() => {
    const syncSelection = () => {
      if (typeof window === 'undefined') return;
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setSelectionState(null);
        return;
      }

      const anchorEl =
        sel.anchorNode instanceof HTMLElement
          ? sel.anchorNode
          : sel.anchorNode?.parentElement;
      if (
        anchorEl &&
        (anchorEl.closest('input, textarea, select, [contenteditable="true"]') ||
          anchorEl.closest('[data-testid="selection-float-capsule"]'))
      ) {
        return;
      }

      const rawText = sel.toString().trim();
      if (rawText.length < 2 || rawText.length > 120) {
        setSelectionState(null);
        return;
      }

      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setSelectionState(null);
        return;
      }

      const clampedX = Math.min(
        window.innerWidth - 96,
        Math.max(96, rect.left + rect.width / 2),
      );
      const topY = Math.max(58, rect.top - 10);
      setCopied(false);
      setSelectionState({ text: rawText, x: clampedX, y: topY });
    };

    const handleMouseUp = () => {
      window.setTimeout(syncSelection, 16);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };

    const handlePointerDown = (e: MouseEvent) => {
      if (
        capsuleRef.current &&
        !capsuleRef.current.contains(e.target as Node)
      ) {
        setSelectionState(null);
      }
    };

    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('scroll', dismiss, { passive: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('scroll', dismiss);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [dismiss]);

  if (typeof document === 'undefined') return null;

  const handleCopy = async () => {
    if (!selectionState) return;
    try {
      await navigator.clipboard.writeText(selectionState.text);
      setCopied(true);
      window.setTimeout(() => {
        window.getSelection()?.removeAllRanges();
        dismiss();
      }, 650);
    } catch {
      dismiss();
    }
  };

  const handleSearch = () => {
    if (!selectionState) return;
    const text = selectionState.text;
    window.getSelection()?.removeAllRanges();
    dismiss();
    onSearchText(text);
  };

  return createPortal(
    <AnimatePresence>
      {selectionState && (
        <motion.div
          ref={capsuleRef}
          data-testid="selection-float-capsule"
          role="toolbar"
          aria-label={language === 'zh' ? '选区快捷操作' : 'Selection actions'}
          style={{
            position: 'fixed',
            left: `${selectionState.x}px`,
            top: `${selectionState.y}px`,
          }}
          initial={
            prefersReducedMotion
              ? { opacity: 0, x: '-50%', y: '-100%' }
              : { opacity: 0, x: '-50%', y: 'calc(-100% + 6px)', scale: 0.94 }
          }
          animate={{ opacity: 1, x: '-50%', y: '-100%', scale: 1 }}
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, x: '-50%', y: 'calc(-100% + 4px)', scale: 0.95 }
          }
          transition={
            prefersReducedMotion
              ? { duration: 0.08 }
              : { type: 'spring', stiffness: 480, damping: 32 }
          }
          className="z-[95] inline-flex items-center gap-0.5 rounded-full bg-[#111114]/96 p-1 text-[#FAFAFA] shadow-[0_14px_34px_-8px_rgba(0,0,0,0.62)] ring-1 ring-inset ring-white/[0.14] backdrop-blur-xl"
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => void handleCopy()}
            className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-[#FAFAFA] transition-colors hover:bg-white/[0.12]"
          >
            {copied ? (
              <>
                <Check className="icon-pop h-3.5 w-3.5 text-emerald-400" />
                <span>{language === 'zh' ? '已复制' : 'Copied'}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 opacity-80" />
                <span>{language === 'zh' ? '复制' : 'Copy'}</span>
              </>
            )}
          </button>

          <span aria-hidden="true" className="h-3.5 w-px bg-white/[0.14]" />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleSearch}
            className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-[#E4E4E7] transition-colors hover:bg-white/[0.12] hover:text-white"
          >
            <Search className="h-3.5 w-3.5 opacity-80" />
            <span>{language === 'zh' ? '搜索' : 'Search'}</span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ============================================================================
 * 4. SwissPrecisionDial — 270° 60-Tick Radial Precision Instrument
 * 60 radial ticks along a 270-degree arc; active ticks illuminate cleanly up
 * to `ratio` (0..1) alongside a razor-sharp monospace center readout.
 * ========================================================================== */
export interface SwissPrecisionDialProps {
  ratio: number; // 0..1
  primaryLabel: string;
  secondaryLabel: string;
  caption?: string;
  size?: number;
}

const DIAL_TICKS = 60;
const DIAL_START_DEG = -135;
const DIAL_SPAN_DEG = 270;

function renderDialTicks(toneClass: string) {
  const cx = 80;
  const cy = 80;
  return Array.from({ length: DIAL_TICKS }).map((_, idx) => {
    const deg = DIAL_START_DEG + (idx / (DIAL_TICKS - 1)) * DIAL_SPAN_DEG;
    const isMajor = idx % 10 === 0 || idx === DIAL_TICKS - 1;
    return (
      <line
        key={idx}
        x1={cx}
        y1={cy - 72}
        x2={cx}
        y2={cy - (isMajor ? 61 : 65)}
        transform={`rotate(${deg} ${cx} ${cy})`}
        stroke="currentColor"
        strokeWidth={isMajor ? 1.6 : 1}
        strokeLinecap="round"
        className={toneClass}
      />
    );
  });
}

export function SwissPrecisionDial({
  ratio,
  primaryLabel,
  secondaryLabel,
  caption,
  size = 148,
}: SwissPrecisionDialProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const clamped = Math.min(1, Math.max(0, ratio));
  // Sweeps up from empty when it first appears, and from the old value on change.
  // The first sweep waits for the sheet/dialog it sits in to finish sliding in,
  // so the two animations don't compete for the same frames.
  const [shown, setShown] = useState(prefersReducedMotion ? clamped : 0);
  const sweptOnce = useRef(false);
  useEffect(() => {
    if (prefersReducedMotion) {
      setShown(clamped);
      return;
    }
    const delay = sweptOnce.current ? 0 : 380;
    sweptOnce.current = true;
    const timer = window.setTimeout(() => setShown(clamped), delay);
    return () => window.clearTimeout(timer);
  }, [clamped, prefersReducedMotion]);
  const needleAngle = DIAL_START_DEG + shown * DIAL_SPAN_DEG;

  return (
    <div
      data-testid="swiss-precision-dial"
      className="relative inline-flex shrink-0 flex-col items-center justify-center select-none"
      style={{ width: `${size}px`, height: `${size}px` }}
    >
      {/* Two identical tick rings: a dim one, and a lit one cut by a conic mask at
          the value. On appearing, the pointer glides round (a GPU layer) while the
          lit arc fades in: both are compositor-only, unlike animating the mask or
          60 separate ticks, which re-paints the dial on every frame. */}
      <svg viewBox="0 0 160 160" className="h-full w-full overflow-visible" aria-hidden="true">
        {renderDialTicks('text-[#71717A] opacity-25 dark:text-[#71717A]')}
      </svg>
      <svg
        viewBox="0 0 160 160"
        className="dial-lit absolute inset-0 h-full w-full overflow-visible"
        style={{
          ['--dial' as string]: clamped,
          opacity: shown > 0 || clamped === 0 ? 1 : 0,
          transition: prefersReducedMotion
            ? undefined
            : 'opacity 900ms cubic-bezier(0.22, 1, 0.36, 1) 120ms',
        }}
        aria-hidden="true"
      >
        {renderDialTicks('text-fg opacity-95')}
      </svg>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          transform: `rotate(${needleAngle}deg)`,
          transition: prefersReducedMotion
            ? undefined
            : 'transform 900ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform',
        }}
      >
        <span
          className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg"
          style={{
            top: `${(26 / 160) * 100}%`,
            width: `${(4.8 / 160) * size}px`,
            height: `${(4.8 / 160) * size}px`,
          }}
        />
      </div>

      {/* Center Monospace Instrument Readout */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
        <span className="text-xs font-medium tracking-wider text-fg-3">
          {secondaryLabel}
        </span>
        <span className="mt-0.5 text-[15px] font-semibold tracking-tight tabular-nums text-fg">
          {primaryLabel}
        </span>
        {caption && (
          <span className="mt-0.5 max-w-[92px] truncate text-xs text-fg-3">
            {caption}
          </span>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. VariableWeightWave — Pure Variable Font `wght` Axis Typography Ripple
 * Zero neon, zero glow: smoothly ripples each letter's variable font weight
 * from 240 -> 740 -> 600 on trigger or hover.
 * ========================================================================== */
export interface VariableWeightWaveProps {
  text: string;
  trigger?: 'mount' | 'hover';
  className?: string;
}

export function VariableWeightWave({
  text,
  trigger = 'mount',
  className = '',
}: VariableWeightWaveProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [waveSeed, setWaveSeed] = useState(trigger === 'mount' ? 1 : 0);
  const chars = useMemo(() => Array.from(text), [text]);

  if (prefersReducedMotion) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span
      data-testid="variable-weight-wave"
      onMouseEnter={
        trigger === 'hover' ? () => setWaveSeed((s) => s + 1) : undefined
      }
      className={`inline-flex ${className}`}
      style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
    >
      {chars.map((ch, idx) => (
        <span
          key={`${waveSeed}-${idx}`}
          className={waveSeed > 0 ? 'identideck-wght-wave-char inline-block' : 'inline-block'}
          style={
            waveSeed > 0
              ? {
                  animationDelay: `${idx * 42}ms`,
                  whiteSpace: ch === ' ' ? 'pre' : undefined,
                }
              : { whiteSpace: ch === ' ' ? 'pre' : undefined }
          }
        >
          {ch}
        </span>
      ))}
    </span>
  );
}
