export type Currency = {
  code: string;
  symbol: string;
  /** South-Asian grouping: 1,00,000 instead of 100,000 */
  lakhGrouping: boolean;
};

export const CURRENCIES: Currency[] = [
  { code: 'PKR', symbol: 'Rs', lakhGrouping: true },
  { code: 'INR', symbol: '₹', lakhGrouping: true },
  { code: 'USD', symbol: '$', lakhGrouping: false },
  { code: 'AED', symbol: 'AED', lakhGrouping: false },
  { code: 'SAR', symbol: 'SAR', lakhGrouping: false },
  { code: 'GBP', symbol: '£', lakhGrouping: false },
  { code: 'EUR', symbol: '€', lakhGrouping: false },
];

export function getCurrency(code: string): Currency {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

function group(intPart: string, lakh: boolean): string {
  if (intPart.length <= 3) return intPart;
  if (!lakh) return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const last3 = intPart.slice(-3);
  const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

/** Formats a number like "Rs 1,25,000" (no decimals unless needed). */
export function formatMoney(amount: number, currencyCode = 'PKR', opts: { sign?: boolean; decimals?: boolean } = {}): string {
  const c = getCurrency(currencyCode);
  const negative = amount < 0;
  const abs = Math.abs(amount);
  const hasFraction = opts.decimals && Math.round(abs * 100) % 100 !== 0;
  const fixed = hasFraction ? abs.toFixed(2) : Math.round(abs).toString();
  const [i, f] = fixed.split('.');
  const body = `${c.symbol} ${group(i, c.lakhGrouping)}${f ? '.' + f : ''}`;
  if (negative) return `-${body}`;
  if (opts.sign) return `+${body}`;
  return body;
}

/** Short form: 1.2L, 12K, 3.4M (for chart axes / tight spaces). */
export function formatCompact(amount: number, currencyCode = 'PKR'): string {
  const c = getCurrency(currencyCode);
  const abs = Math.abs(amount);
  const s = amount < 0 ? '-' : '';
  const trim = (n: number) => (n >= 100 ? Math.round(n).toString() : n.toFixed(1).replace(/\.0$/, ''));
  if (c.lakhGrouping) {
    if (abs >= 1e7) return `${s}${trim(abs / 1e7)}Cr`;
    if (abs >= 1e5) return `${s}${trim(abs / 1e5)}L`;
  } else {
    if (abs >= 1e6) return `${s}${trim(abs / 1e6)}M`;
  }
  if (abs >= 1e3) return `${s}${trim(abs / 1e3)}K`;
  return `${s}${Math.round(abs)}`;
}

/** Parse user-typed amount: "1,25,000" / "2.5k" / "1.2 lakh" */
export function parseAmountInput(input: string): number | null {
  const t = input.trim().toLowerCase().replace(/,/g, '');
  const m = t.match(/^(\d+(?:\.\d+)?)\s*(k|thousand|hazar|l|lac|lakh|m|million|cr|crore)?$/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  const mult: Record<string, number> = {
    k: 1e3, thousand: 1e3, hazar: 1e3,
    l: 1e5, lac: 1e5, lakh: 1e5,
    m: 1e6, million: 1e6,
    cr: 1e7, crore: 1e7,
  };
  const v = m[2] ? n * mult[m[2]] : n;
  return Number.isFinite(v) && v > 0 ? v : null;
}
