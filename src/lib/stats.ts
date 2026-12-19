/** Aggregations over transactions. Pure (no imports). */

export type StatTx = {
  amount: number;
  type: 'income' | 'expense';
  date: number;
  isExtra: boolean;
  categoryId: number | null;
};

export type Summary = {
  income: number;
  expense: number;
  /** income - expense (personal only) */
  savings: number;
  extraIn: number;
  extraOut: number;
  /** Extra money still held (received for others but not yet forwarded) */
  extraHeld: number;
  count: number;
};

export function summarize(txs: StatTx[]): Summary {
  let income = 0, expense = 0, extraIn = 0, extraOut = 0;
  for (const t of txs) {
    if (t.isExtra) {
      if (t.type === 'income') extraIn += t.amount;
      else extraOut += t.amount;
    } else if (t.type === 'income') income += t.amount;
    else expense += t.amount;
  }
  return {
    income,
    expense,
    savings: income - expense,
    extraIn,
    extraOut,
    extraHeld: extraIn - extraOut,
    count: txs.length,
  };
}

export type Averages = { days: number; perDay: number; perWeek: number; perMonth: number; perYear: number };

const DAY = 86_400_000;
const AVG_MONTH_DAYS = 365.25 / 12;

/** Averages of `total` across the calendar days from `from` to `to` (inclusive). */
export function averages(total: number, from: number, to: number): Averages {
  const a = new Date(from); a.setHours(0, 0, 0, 0);
  const b = new Date(to); b.setHours(0, 0, 0, 0);
  const days = Math.max(1, Math.round((b.getTime() - a.getTime()) / DAY) + 1);
  const perDay = total / days;
  return { days, perDay, perWeek: perDay * 7, perMonth: perDay * AVG_MONTH_DAYS, perYear: perDay * 365.25 };
}

export type MonthPoint = { month: number; income: number; expense: number };

/** 12 points (Jan..Dec) of personal income/expense for one year. */
export function monthlySeries(txs: StatTx[], year: number): MonthPoint[] {
  const pts: MonthPoint[] = Array.from({ length: 12 }, (_, m) => ({ month: m, income: 0, expense: 0 }));
  for (const t of txs) {
    if (t.isExtra) continue;
    const d = new Date(t.date);
    if (d.getFullYear() !== year) continue;
    if (t.type === 'income') pts[d.getMonth()].income += t.amount;
    else pts[d.getMonth()].expense += t.amount;
  }
  return pts;
}

/** Personal expense per day for each day of a month. */
export function dailySeries(txs: StatTx[], year: number, month: number): number[] {
  const dim = new Date(year, month + 1, 0).getDate();
  const out = new Array<number>(dim).fill(0);
  for (const t of txs) {
    if (t.isExtra || t.type !== 'expense') continue;
    const d = new Date(t.date);
    if (d.getFullYear() === year && d.getMonth() === month) out[d.getDate() - 1] += t.amount;
  }
  return out;
}

export type CategoryShare = { categoryId: number | null; total: number; share: number };

export function byCategory(txs: StatTx[], type: 'income' | 'expense' = 'expense'): CategoryShare[] {
  const map = new Map<number | null, number>();
  let sum = 0;
  for (const t of txs) {
    if (t.isExtra || t.type !== type) continue;
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount);
    sum += t.amount;
  }
  return [...map.entries()]
    .map(([categoryId, total]) => ({ categoryId, total, share: sum > 0 ? total / sum : 0 }))
    .sort((a, b) => b.total - a.total);
}

/** Percentage change helper; null when there is nothing to compare with. */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}
