/**
 * Card expiry as typed on a numeric keypad: digits only, "/" inserted after the month.
 * "1227" → "12/27"; "12" stays "12" so backspace never fights a lone slash;
 * "3/27" (typed with a slash) → "03/27".
 */
export function formatExpiryInput(raw: string): string {
  const padded = raw.match(/^(\d)\/(\d*)$/);
  const digits = (padded ? `0${padded[1]}${padded[2]}` : raw).replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}
