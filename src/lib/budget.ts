/**
 * Budget maths. Pure functions, no imports, so they can be unit-tested with plain Node.
 *
 * "Spent" here always means personal spending: transactions marked as Extra
 * (money held for / forwarded to someone else) must already be excluded by the caller.
 */

export type BudgetLevel = 'none' | 'ok' | 'watch' | 'warning' | 'exceeded';

export type BudgetStatus = {
  budget: number;
  spent: number;
  remaining: number;
  /** 0..1+ share of budget used */
  usedRatio: number;
  daysInMonth: number;
  /** Days left in the month including today */
  daysLeft: number;
  dayOfMonth: number;
  /** Ideal spend per day if the budget were spread evenly over the month */
  idealDaily: number;
  /** What you can spend per day from today (including today) to stay within budget */
  dailyAllowance: number;
  spentToday: number;
  /** How much of today's allowance is left (allowance computed from start of today) */
  todayLeft: number;
  /** Month-end spend if you keep spending at the current pace */
  projected: number;
  level: BudgetLevel;
};

export function computeBudget(params: {
  budget: number;
  spentMonth: number;
  spentToday: number;
  now?: Date;
}): BudgetStatus {
  const now = params.now ?? new Date();
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dom = now.getDate();
  const daysLeft = dim - dom + 1;
  const budget = Math.max(0, params.budget);
  const spent = Math.max(0, params.spentMonth);
  const spentToday = Math.max(0, params.spentToday);
  const remaining = budget - spent;

  // Allowance is based on what was left at the start of today, so spending today
  // reduces "todayLeft" instead of shrinking the allowance itself.
  const remainingAtStartOfToday = budget - (spent - spentToday);
  const dailyAllowance = Math.max(0, remainingAtStartOfToday) / daysLeft;
  const todayLeft = dailyAllowance - spentToday;

  const elapsedDays = Math.max(1, dom);
  const projected = (spent / elapsedDays) * dim;
  const usedRatio = budget > 0 ? spent / budget : 0;

  let level: BudgetLevel;
  if (budget <= 0) level = 'none';
  else if (spent > budget) level = 'exceeded';
  else if (usedRatio >= 0.9) level = 'warning';
  else if (projected > budget || todayLeft < 0) level = 'watch';
  else level = 'ok';

  return {
    budget,
    spent,
    remaining,
    usedRatio,
    daysInMonth: dim,
    daysLeft,
    dayOfMonth: dom,
    idealDaily: budget / dim,
    dailyAllowance,
    spentToday,
    todayLeft,
    projected,
    level,
  };
}

export type BudgetAlert = 'half' | 'eighty' | 'exceeded' | 'daily';

/**
 * Which alerts should fire now, given those already sent this month.
 * `daily` is tracked per day by the caller (pass whether it was sent today).
 */
export function alertsToSend(
  status: BudgetStatus,
  alreadySent: { half: boolean; eighty: boolean; exceeded: boolean; dailyToday: boolean },
): BudgetAlert[] {
  if (status.level === 'none') return [];
  const out: BudgetAlert[] = [];
  if (status.spent > status.budget) {
    if (!alreadySent.exceeded) out.push('exceeded');
    return out;
  }
  if (status.usedRatio >= 0.8 && !alreadySent.eighty) out.push('eighty');
  else if (status.usedRatio >= 0.5 && !alreadySent.half && !alreadySent.eighty) out.push('half');
  if (status.todayLeft < 0 && !alreadySent.dailyToday) out.push('daily');
  return out;
}
