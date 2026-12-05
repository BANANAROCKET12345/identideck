/**
 * One amount format for the whole app: thousands separators, whole numbers
 * without decimals ("1,200"), everything else with two ("1,234.50").
 * Pass `fixed` for totals that should always show cents ("222.50", "1,200.00").
 */
export function formatAmount(value: number, { fixed = false }: { fixed?: boolean } = {}): string {
  if (!Number.isFinite(value)) return '0';
  const digits = fixed || !Number.isInteger(value) ? 2 : 0;
  return value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
