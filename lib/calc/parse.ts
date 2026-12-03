/** Parses German or English decimals ("12,5" / "12.5"). null for empty/invalid. */
export function parseDecimal(input: string | null | undefined): number | null {
  if (input == null) return null;
  const s = String(input).trim().replace(",", ".");
  if (!s || !/^-?\d*\.?\d+$|^-?\d+\.$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Parses an integer, null for empty/invalid. */
export function parseIntOrNull(input: string | null | undefined): number | null {
  if (input == null) return null;
  const s = String(input).trim();
  if (!/^\d+$/.test(s)) return null;
  return Number(s);
}
