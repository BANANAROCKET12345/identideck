import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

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

/*
 * Back button / back gesture closes the top-most layer instead of leaving the app
 * (Android back, iOS edge swipe, mouse back button). Every history entry we push
 * records how many layers were open ("depth"). On each popstate the open layers are
 * brought in line with the depth of the entry we landed on, so the two can never
 * drift apart, even when several closes or a close-and-open happen in one tick.
 */
const DEPTH_KEY = 'identideckLayerDepth';
let backPending = false;

function historyDepth(): number {
  const depth = (window.history.state as Record<string, unknown> | null)?.[DEPTH_KEY];
  return typeof depth === 'number' ? depth : 0;
}

function syncHistoryUp() {
  if (historyDepth() >= stack.length) return;
  try {
    window.history.pushState({ ...(window.history.state ?? {}), [DEPTH_KEY]: stack.length }, '');
  } catch {
    /* history unavailable (sandboxed iframe): Escape and close buttons still work */
  }
}

function syncHistoryDown() {
  if (backPending || historyDepth() <= stack.length) return;
  backPending = true;
  window.history.back();
}

function onPopState() {
  if (backPending) {
    // Our own back() landed. Layers may have opened meanwhile (close-then-open in one
    // tick), so only re-align the history; never close anything here.
    backPending = false;
    syncHistoryUp();
    syncHistoryDown();
    return;
  }
  const closing = stack.slice(historyDepth()).reverse();
  for (const layer of closing) layer.close();
  // A layer may refuse to close: give it its entry back so the next back press works too.
  if (closing.length > 0) setTimeout(syncHistoryUp, 150);
}

function ensureListener() {
  if (listening || typeof window === 'undefined') return;
  // Capture phase: runs before component-level and App-level key handlers.
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('popstate', onPopState);
  listening = true;
}

function lockScroll() {
  if (lockCount === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Lets CSS pause ambient motion hidden behind the layer (see .aura-glow).
    document.documentElement.setAttribute('data-layer-open', '');
  }
  lockCount += 1;
}

function unlockScroll() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    document.body.style.overflow = savedOverflow;
    document.documentElement.removeAttribute('data-layer-open');
  }
}

/** Mark a closing dialog inert (no focus, no pointer) while it animates out. */
function setExiting(root: HTMLElement | null, exiting: boolean) {
  if (!root) return;
  if (exiting) {
    root.setAttribute('inert', '');
    root.style.pointerEvents = 'none';
  } else if (root.hasAttribute('inert')) {
    root.removeAttribute('inert');
    root.style.pointerEvents = '';
  }
}

/** True while any dialog layer is open (used to gate global single-key shortcuts). */
export function hasOpenDialogLayer(): boolean {
  return stack.length > 0;
}

/**
 * For dialogs inside <AnimatePresence>: a key that changes every time the dialog
 * opens. Reopening while the previous instance is still animating out then mounts
 * a fresh dialog (fresh input, fresh handlers) instead of reviving the exiting one,
 * whose props are frozen at the moment it closed.
 */
export function useOpenSessionKey(isOpen: boolean): number {
  const [session, setSession] = useState(0);
  const [prevOpen, setPrevOpen] = useState(isOpen);
  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) setSession((s) => s + 1);
  }
  return session;
}

/**
 * A ref that two short-lived instances can share (the exiting dialog and the new
 * one): the old node unmounting later never clears the new node out of the ref.
 */
export function useSharedNodeRef<T extends HTMLElement>(): [RefObject<T | null>, (node: T | null) => () => void] {
  const ref = useRef<T | null>(null);
  const attach = useCallback((node: T | null) => {
    if (node) ref.current = node;
    return () => {
      if (ref.current === node) ref.current = null;
    };
  }, []);
  return [ref, attach];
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
    syncHistoryUp();
    if (lockBodyScroll) lockScroll();

    const opener = document.activeElement as HTMLElement | null;
    // A dialog reopened mid exit-animation reuses the same node: make it live again.
    setExiting(containerRef.current, false);
    // Wait a frame so the dialog (often animated in) is mounted.
    const raf = requestAnimationFrame(() => {
      const root = containerRef.current;
      if (!root) return;
      setExiting(root, false);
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
      syncHistoryDown();
      if (lockBodyScroll) unlockScroll();
      // The dialog may stay on screen for its exit animation. During that time it
      // must not keep keyboard focus or swallow clicks meant for the page below.
      const root = containerRef.current;
      setExiting(root, true);
      // Return focus to whatever opened the dialog, if it is still on the page.
      if (opener && opener.isConnected && typeof opener.focus === 'function') {
        opener.focus({ preventScroll: true });
      }
      const active = document.activeElement as HTMLElement | null;
      if (root && active && root.contains(active)) active.blur();
    };
  }, [isOpen, containerRef, initialFocusRef, lockBodyScroll]);
}
