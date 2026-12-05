import { useEffect, useRef, type ReactNode } from 'react';
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { haptic } from '../../utils/haptics';

export interface SwipeAction {
  id: string;
  label: string;
  icon: ReactNode;
  tone: 'neutral' | 'danger';
  onSelect: () => void;
}

interface SwipeableRowProps {
  /** Only enable on touch-first devices; otherwise children render untouched. */
  enabled: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  actions: SwipeAction[];
  reduceMotion?: boolean;
  testId?: string;
  children: ReactNode;
}

const ACTION_WIDTH = 72;
const SPRING = { type: 'spring', stiffness: 520, damping: 42 } as const;

/**
 * iOS-style swipe-to-reveal actions. Swipe left to show the actions; tap the
 * row, swipe right, tap elsewhere, scroll or press Escape to close. Vertical scrolling keeps working because the
 * drag is direction-locked and the element allows `pan-y` touches.
 */
export function SwipeableRow({
  enabled,
  isOpen,
  onOpenChange,
  actions,
  reduceMotion,
  testId,
  children,
}: SwipeableRowProps) {
  const width = ACTION_WIDTH * actions.length;
  const x = useMotionValue(0);
  const actionsOpacity = useTransform(x, [-width, -16, 0], [1, 1, 0]);
  const draggedRef = useRef(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  // Like iOS Mail: an open row closes on a tap anywhere else, on scroll, or on Escape.
  useEffect(() => {
    if (!enabled || !isOpen) return;
    const close = () => onOpenChangeRef.current(false);
    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('scroll', close, { capture: true, passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('scroll', close, { capture: true });
      window.removeEventListener('keydown', onKey);
    };
  }, [enabled, isOpen]);

  useEffect(() => {
    if (!enabled) {
      x.set(0);
      return;
    }
    const target = isOpen ? -width : 0;
    if (reduceMotion) {
      x.set(target);
      return;
    }
    const controls = animate(x, target, SPRING);
    return () => controls.stop();
  }, [enabled, isOpen, width, reduceMotion, x]);

  if (!enabled) return <>{children}</>;

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const shouldOpen = info.offset.x < -width / 2 || info.velocity.x < -450;
    const shouldClose = info.offset.x > width / 3 || info.velocity.x > 450;
    const next = isOpen ? !shouldClose : shouldOpen;
    if (next && !isOpen) haptic();
    onOpenChange(next);
    // `isOpen` may not change (snap back), so animate explicitly too.
    animate(x, next ? -width : 0, reduceMotion ? { duration: 0 } : SPRING);
    // A drag is followed by a click on some browsers; swallow it.
    window.setTimeout(() => {
      draggedRef.current = false;
    }, 0);
  };

  return (
    <div ref={containerRef} className="relative overflow-hidden" data-testid={testId} data-swipe-open={isOpen || undefined}>
      <motion.div
        aria-hidden={!isOpen}
        style={{ opacity: actionsOpacity, width }}
        className="absolute inset-y-0 right-0 flex"
      >
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            tabIndex={isOpen ? 0 : -1}
            data-testid={testId ? `${testId}-${action.id}` : undefined}
            onClick={() => {
              onOpenChange(false);
              action.onSelect();
            }}
            className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors active:brightness-95 ${
              action.tone === 'danger'
                ? 'bg-rose-500 text-white dark:bg-rose-500/90'
                : 'bg-zinc-200 text-fg dark:bg-zinc-700'
            }`}
            style={{ width: ACTION_WIDTH }}
          >
            {action.icon}
            {action.label}
          </button>
        ))}
      </motion.div>

      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -width, right: 0 }}
        dragElastic={{ left: 0.08, right: 0.02 }}
        dragMomentum={false}
        onDragStart={() => {
          draggedRef.current = true;
        }}
        onDragEnd={onDragEnd}
        onClickCapture={(e) => {
          // While open (or right after a drag), a tap closes instead of activating the row.
          if (isOpen || draggedRef.current) {
            e.preventDefault();
            e.stopPropagation();
            if (isOpen) onOpenChange(false);
          }
        }}
        style={{ x, touchAction: 'pan-y' }}
        className="relative bg-white dark:bg-[#111116]"
      >
        {children}
      </motion.div>
    </div>
  );
}
