export const DAY_MS = 86_400_000;

export function monthKey(d: Date | number = new Date()): string {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
}

export function startOfDay(d: Date | number = new Date()): number {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

export function endOfDay(d: Date | number = new Date()): number {
  return startOfDay(d) + DAY_MS - 1;
}

export function startOfMonth(d: Date | number = new Date()): number {
  const x = new Date(d);
  return new Date(x.getFullYear(), x.getMonth(), 1).getTime();
}

export function endOfMonth(d: Date | number = new Date()): number {
  const x = new Date(d);
  return new Date(x.getFullYear(), x.getMonth() + 1, 1).getTime() - 1;
}

export function startOfYear(year: number): number {
  return new Date(year, 0, 1).getTime();
}

export function endOfYear(year: number): number {
  return new Date(year + 1, 0, 1).getTime() - 1;
}

/** Monday-based week start. */
export function startOfWeek(d: Date | number = new Date()): number {
  const x = new Date(startOfDay(d));
  const day = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - day);
  return x.getTime();
}

export function daysInMonth(d: Date | number = new Date()): number {
  const x = new Date(d);
  return new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
}

/** Calendar days between two timestamps, inclusive of both ends (min 1). */
export function daysBetweenInclusive(from: number, to: number): number {
  return Math.max(1, Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS) + 1);
}

export function addMonths(d: Date | number, n: number): Date {
  const x = new Date(d);
  return new Date(x.getFullYear(), x.getMonth() + n, 1);
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_UR = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];

export function monthName(monthIndex: number, lang: 'en' | 'ur'): string {
  return (lang === 'ur' ? MONTHS_UR : MONTHS_EN)[monthIndex];
}

export function formatDate(ts: number, lang: 'en' | 'ur'): string {
  const d = new Date(ts);
  return `${d.getDate()} ${monthName(d.getMonth(), lang)} ${d.getFullYear()}`;
}

export function formatTime(ts: number): string {
  const d = new Date(ts);
  let h = d.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${String(d.getMinutes()).padStart(2, '0')} ${ampm}`;
}

export function isSameDay(a: number, b: number): boolean {
  return startOfDay(a) === startOfDay(b);
}
