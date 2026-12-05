import { useEffect, useRef, type RefObject } from 'react';

/**
 * One stack for every modal layer, so that:
 * - Escape closes only the top-most layer (never two at once),
 * - Tab stays inside the top-most dialog,
 * - focus moves into a dialog when it opens and returns to the trigger when it closes,
 * - body scroll is locked while any layer is open (counted, so nested layers are safe).
 */

interface Layer {
  id: number;
  close: () => void;
  container: RefObject<HTMLElement | null>;
}

const stack: Layer[] = [];
let nextId = 1;
let lockCount = 0;
let savedOverflow = '';
let listening = false;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.closest('[aria-hidden="true"]') && el.getClientRects().length > 0,
  );
}

function onKeyDown(e: KeyboardEvent) {
  const top = stack[stack.length - 1];
  if (!top) return;
  if (e.key === 'Escape') {
    if (e.isComposing) return; // let IME cancel its candidate first
    e.preventDefault();
    e.stopImmediatePropagation();
    top.close();
    return;
  }
  if (e.key === 'Tab') {
    const root = top.container.current;
    if (!root) return;
    const items = focusables(root);
    if (items.length === 0) {
      e.preventDefault();
      root.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement as HTMLElement | null;
    const inside = active ? root.contains(active) : false;
    if (e.shiftKey && (active === first || !inside)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !inside)) {
      e.preventDefault();
      first.focus();
    }
  }
}

function ensureListener() {
  if (listening || typeof window === 'undefined') return;
  // Capture phase: runs before component-level and App-level key handlers.
  window.addEventListener('keydown', onKeyDown, true);
  listening = true;
}

function lockScroll() {
  if (lockCount === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  lockCount += 1;
}

function unlockScroll() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) document.body.style.overflow = savedOverflow;
}

/** True while any dialog layer is open (used to gate global single-key shortcuts). */
export function hasOpenDialogLayer(): boolean {
  return stack.length > 0;
}

export interface DialogLayerOptions {
  isOpen: boolean;
  onClose: () => void;
  /** The element with role="dialog". */
  containerRef: RefObject<HTMLElement | null>;
  /** Element to focus on open; defaults to the first focusable inside the dialog. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** Lock body scroll (default true). Turn off for non-blocking panels. */
  lockBodyScroll?: boolean;
}

export function useDialogLayer({
  isOpen,
  onClose,
  containerRef,
  initialFocusRef,
  lockBodyScroll = true,
}: DialogLayerOptions) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    ensureListener();
    const layer: Layer = { id: nextId++, close: () => closeRef.current(), container: containerRef };
    stack.push(layer);
    if (lockBodyScroll) lockScroll();

    const opener = document.activeElement as HTMLElement | null;
    // Wait a frame so the dialog (often animated in) is mounted.
    const raf = requestAnimationFrame(() => {
      const root = containerRef.current;
      if (!root) return;
      if (root.contains(document.activeElement)) return; // dialog already focused something
      const target =
        initialFocusRef?.current ??
        root.querySelector<HTMLElement>('[data-autofocus]') ??
        focusables(root)[0] ??
        root;
      if (target === root && !root.hasAttribute('tabindex')) root.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });

    return () => {
      cancelAnimationFrame(raf);
      const idx = stack.findIndex((l) => l.id === layer.id);
      if (idx !== -1) stack.splice(idx, 1);
      if (lockBodyScroll) unlockScroll();
      // Return focus to whatever opened the dialog, if it is still on the page.
      if (opener && opener.isConnected && typeof opener.focus === 'function') {
        opener.focus({ preventScroll: true });
      }
    };
  }, [isOpen, containerRef, initialFocusRef, lockBodyScroll]);
}
