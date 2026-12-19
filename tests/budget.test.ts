import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeBudget, alertsToSend } from '../src/lib/budget.ts';
import { formatMoney, formatCompact, parseAmountInput } from '../src/lib/money.ts';
import { averages, summarize } from '../src/lib/stats.ts';

test('the user example: 1 lakh budget, 90k spent on the 25th', () => {
  const s = computeBudget({ budget: 100000, spentMonth: 90000, spentToday: 0, now: new Date(2026, 11, 25, 12) });
  assert.equal(s.remaining, 10000);
  assert.equal(s.daysLeft, 7);
  assert.equal(Math.round(s.dailyAllowance), 1429);
  assert.equal(s.level, 'warning');
});

test('spending today reduces todayLeft, not the allowance', () => {
  const s = computeBudget({ budget: 31000, spentMonth: 1500, spentToday: 1500, now: new Date(2026, 11, 1, 12) });
  assert.equal(s.dailyAllowance, 1000);
  assert.equal(s.todayLeft, -500);
  assert.deepEqual(alertsToSend(s, { half: false, eighty: false, exceeded: false, dailyToday: false }), ['daily']);
});

test('exceeded fires once', () => {
  const s = computeBudget({ budget: 1000, spentMonth: 1200, spentToday: 0, now: new Date(2026, 11, 10) });
  assert.equal(s.level, 'exceeded');
  assert.deepEqual(alertsToSend(s, { half: true, eighty: true, exceeded: false, dailyToday: false }), ['exceeded']);
  assert.deepEqual(alertsToSend(s, { half: true, eighty: true, exceeded: true, dailyToday: false }), []);
});

test('money formatting', () => {
  assert.equal(formatMoney(125000, 'PKR'), 'Rs 1,25,000');
  assert.equal(formatMoney(125000, 'USD'), '$ 125,000');
  assert.equal(formatMoney(-500, 'PKR'), '-Rs 500');
  assert.equal(formatCompact(1250000, 'PKR'), '12.5L');
  assert.equal(parseAmountInput('2.5k'), 2500);
  assert.equal(parseAmountInput('1,25,000'), 125000);
  assert.equal(parseAmountInput('abc'), null);
});

test('6 months 12 lakh -> about 2 lakh a month', () => {
  const a = averages(1200000, new Date(2026, 5, 20).getTime(), new Date(2026, 11, 19).getTime());
  assert.ok(a.perMonth > 195000 && a.perMonth < 205000, String(a.perMonth));
  assert.ok(Math.abs(a.perWeek - a.perDay * 7) < 1e-6);
});

test('extra money is kept out of income and spending', () => {
  const s = summarize([
    { amount: 100000, type: 'income', date: 1, isExtra: false, categoryId: 1 },
    { amount: 50000, type: 'income', date: 2, isExtra: true, categoryId: 2 },
    { amount: 30000, type: 'expense', date: 3, isExtra: true, categoryId: 2 },
    { amount: 20000, type: 'expense', date: 4, isExtra: false, categoryId: 3 },
  ]);
  assert.equal(s.income, 100000);
  assert.equal(s.expense, 20000);
  assert.equal(s.savings, 80000);
  assert.equal(s.extraHeld, 20000);
});
