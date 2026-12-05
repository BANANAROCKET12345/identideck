/**
 * Tiny haptic tick for confirmations (copy, delete). Uses the Vibration API
 * where it exists (Android Chrome). iOS Safari has no web vibration API, so
 * this is a silent no-op there; visual feedback still carries the meaning.
 */
export function haptic(kind: 'tick' | 'warn' = 'tick'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  try {
    navigator.vibrate(kind === 'warn' ? [12, 40, 12] : 8);
  } catch {
    // Some browsers throw when called without a user gesture; ignore.
  }
}
