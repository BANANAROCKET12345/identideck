import { useEffect } from 'react';

const PRESSABLE = 'button, [role="button"], [role="tab"], [role="menuitem"], a[href]';
// Elements that already have their own press / drag motion.
const SKIP = '.tactile-press, [data-no-press], [aria-roledescription="sortable"]';

/**
 * One app-wide "physical" press: whatever button the finger or mouse goes down
 * on sinks a little, and springs back when released. Small controls sink more
 * than wide rows, so a full-width row does not visibly shrink.
 *
 * Animates the individual `scale` property with the Web Animations API, so it
 * stacks on top of any transform the element already has (Framer Motion, drag)
 * and never fights a class's `transition` list. Off for reduced motion.
 */
export function usePressFeedback(disabled: boolean) {
  useEffect(() => {
    if (disabled || typeof document === 'undefined') return;
    if (typeof Element === 'undefined' || typeof Element.prototype.animate !== 'function') return;

    let pressed: { el: HTMLElement; anim: Animation; depth: number; microBounce: boolean } | null = null;

    const release = () => {
      if (!pressed) return;
      const { el, anim, depth, microBounce } = pressed;
      pressed = null;
      anim.cancel();
      // Weighted silk settle: small controls get a barely-perceptible 1.006 tactile lift;
      // wide cards/rows settle smoothly to 1.0 with zero rubbery wobble.
      const keyframes = microBounce
        ? [{ scale: String(depth) }, { scale: '1.006' }, { scale: '1' }]
        : [{ scale: String(depth) }, { scale: '1' }];
      el.animate(keyframes, {
        duration: 260,
        easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
      });
    };

    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const target = event.target instanceof Element ? event.target : null;
      const el = target?.closest<HTMLElement>(PRESSABLE);
      if (!el || el.closest(SKIP)) return;
      if (el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true') return;
      release();
      // Width is already laid out at this point (no forced layout).
      const width = el.offsetWidth;
      const depth = width > 320 ? 0.992 : width > 120 ? 0.978 : 0.952;
      const microBounce = width <= 120;
      const anim = el.animate([{ scale: '1' }, { scale: String(depth) }], {
        duration: 90,
        easing: 'cubic-bezier(0.2, 0, 0, 1)',
        fill: 'forwards',
      });
      pressed = { el, anim, depth, microBounce };
    };

    document.addEventListener('pointerdown', onDown, { passive: true, capture: true });
    document.addEventListener('pointerup', release, { passive: true, capture: true });
    document.addEventListener('pointercancel', release, { passive: true, capture: true });
    window.addEventListener('blur', release);
    return () => {
      document.removeEventListener('pointerdown', onDown, { capture: true });
      document.removeEventListener('pointerup', release, { capture: true });
      document.removeEventListener('pointercancel', release, { capture: true });
      window.removeEventListener('blur', release);
      release();
    };
  }, [disabled]);
}
