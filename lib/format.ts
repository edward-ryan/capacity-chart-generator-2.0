/** Removes floating point noise such as 0.30000000000000004. */
export const cleanNumber = (v: number): number => {
  if (!Number.isFinite(v)) return 0;
  return Number(v.toPrecision(12));
};

const trimDecimals = (n: number, places: number) => {
  const r = Number(n.toFixed(places));
  return r.toString();
};

/**
 * Abbreviates large numbers (1,050 → 1.05K, 999,999 → 1M).
 * Rounds first so a value never shows as 1000K.
 */
export const abbreviate = (val: number): string => {
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(cleanNumber(val));
  if (abs < 1000) return sign + trimDecimals(abs, 2);
  const tiers: [number, string][] = [[1e3, 'K'], [1e6, 'M'], [1e9, 'B']];
  let i = abs >= 1e9 ? 2 : abs >= 1e6 ? 1 : 0;
  let n = Number((abs / tiers[i][0]).toFixed(2));
  // Rounding can reach the next tier (999,999 → 1000K), so move up a tier.
  if (n >= 1000 && i < 2) { i++; n = Number((abs / tiers[i][0]).toFixed(2)); }
  return sign + trimDecimals(n, 2) + tiers[i][1];
};

export const formatPlain = (val: number): string =>
  cleanNumber(val).toLocaleString('en-US', { maximumFractionDigits: 2 });

export const formatValue = (
  val: number,
  unit: 'none' | 'dollar' | 'percent' = 'none',
  shouldAbbreviate = true,
): string => {
  const v = cleanNumber(val);
  if (unit === 'percent') return formatPlain(v) + '%';
  const body = shouldAbbreviate ? abbreviate(v) : formatPlain(v);
  if (unit === 'dollar') return v < 0 ? '-$' + body.replace('-', '') : '$' + body;
  return body;
};

/** Parses numbers people paste: "1,234", "$12.5", "45%", " 7 ". Returns NaN if not a number. */
export const parseLooseNumber = (raw: string): number => {
  if (raw == null) return NaN;
  let s = String(raw).trim();
  if (!s) return NaN;
  s = s.replace(/[$\u20AC\u00A3%\s]/g, '').replace(/,/g, '');
  if (/^\(.*\)$/.test(s)) s = '-' + s.slice(1, -1);
  if (!/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(s)) return NaN;
  return parseFloat(s);
};
