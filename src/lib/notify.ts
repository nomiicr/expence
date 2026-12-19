import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { computeBudget, alertsToSend, type BudgetAlert } from '@/lib/budget';
import { formatMoney } from '@/lib/money';
import { monthKey, startOfDay, startOfMonth, endOfMonth, endOfDay } from '@/lib/dates';
import { getBudget, getSetting, setSetting, sumExpense } from '@/db/repo';
import { translate, type Lang } from '@/i18n/strings';

const CHANNEL = 'budget';

export function setupNotificationHandler() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Budget alerts',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 120, 200],
        lightColor: '#14B8A6',
      });
    }
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted') return true;
    const req = await Notifications.requestPermissionsAsync();
    return req.status === 'granted';
  } catch {
    return false;
  }
}

async function show(title: string, body: string) {
  try {
    await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null });
  } catch {
    // notifications are best-effort
  }
}

/** Checks the current month's budget and sends each alert at most once (daily alert once per day). */
export async function checkBudgetAlerts(db: SQLiteDatabase, lang: Lang, currency: string) {
  const now = new Date();
  const budget = await getBudget(db);
  if (budget <= 0) return;
  const spentMonth = await sumExpense(db, startOfMonth(now), endOfMonth(now));
  const spentToday = await sumExpense(db, startOfDay(now), endOfDay(now));
  const status = computeBudget({ budget, spentMonth, spentToday, now });

  const m = monthKey(now);
  const dayKey = `${m}-${now.getDate()}`;
  const flag = async (k: string) => (await getSetting(db, `alert:${k}`)) === '1';
  const sent = {
    half: await flag(`${m}:half`),
    eighty: await flag(`${m}:eighty`),
    exceeded: await flag(`${m}:exceeded`),
    dailyToday: await flag(`${dayKey}:daily`),
  };
  const toSend = alertsToSend(status, sent);
  if (!toSend.length) return;

  const f = (n: number) => formatMoney(n, currency);
  const t = (k: Parameters<typeof translate>[1], p?: Record<string, string | number>) => translate(lang, k, p);
  const daily = f(Math.max(0, status.remaining) / status.daysLeft);

  for (const a of toSend as BudgetAlert[]) {
    if (a === 'half') {
      await show(t('nHalfTitle'), t('nHalfBody', { spent: f(status.spent), left: f(status.remaining), days: status.daysLeft, daily }));
      await setSetting(db, `alert:${m}:half`, '1');
    } else if (a === 'eighty') {
      await show(t('nEightyTitle'), t('nEightyBody', { left: f(status.remaining), daily }));
      await setSetting(db, `alert:${m}:eighty`, '1');
      await setSetting(db, `alert:${m}:half`, '1');
    } else if (a === 'exceeded') {
      await show(t('nExceededTitle'), t('nExceededBody', { over: f(status.spent - status.budget) }));
      await setSetting(db, `alert:${m}:exceeded`, '1');
    } else if (a === 'daily') {
      await show(t('nDailyTitle'), t('nDailyBody', { spent: f(status.spentToday), daily: f(status.dailyAllowance) }));
      await setSetting(db, `alert:${dayKey}:daily`, '1');
    }
  }
}

/** When the budget changes, allow alerts to fire again for the new numbers. */
export async function resetMonthAlerts(db: SQLiteDatabase) {
  const m = monthKey();
  for (const k of ['half', 'eighty', 'exceeded']) await setSetting(db, `alert:${m}:${k}`, null);
}
