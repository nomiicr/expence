import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useApp, useData } from '@/state/app';
import { Badge, Button, Card, Empty, IconBubble, Row, Screen, SectionTitle, Txt } from '@/components/ui';
import { Bar, ProgressRing } from '@/components/charts';
import { TxRow } from '@/components/TxRow';
import { computeBudget, type BudgetLevel } from '@/lib/budget';
import { summarize } from '@/lib/stats';
import { endOfDay, endOfMonth, monthName, startOfDay, startOfMonth } from '@/lib/dates';
import { countNeedsReview, getBudget, latestBalances, listTransactions } from '@/db/repo';
import type { StringKey } from '@/i18n/strings';

const LEVEL_TEXT: Record<BudgetLevel, StringKey> = {
  none: 'levelOk',
  ok: 'levelOk',
  watch: 'levelWatch',
  warning: 'levelWarning',
  exceeded: 'levelExceeded',
};

export default function Home() {
  const { palette, t, fmt, settings, isRTL } = useApp();
  const { data } = useData(async (db) => {
    const now = new Date();
    const [budget, monthTx, recent, balances, review] = await Promise.all([
      getBudget(db),
      listTransactions(db, { from: startOfMonth(now), to: endOfMonth(now) }),
      listTransactions(db, { limit: 6 }),
      latestBalances(db),
      countNeedsReview(db),
    ]);
    return { budget, monthTx, recent, balances, review, now };
  });

  const now = data?.now ?? new Date();
  const monthTx = data?.monthTx ?? [];
  const sum = summarize(monthTx);
  const todayFrom = startOfDay(now);
  const todayTo = endOfDay(now);
  const spentToday = monthTx
    .filter((x) => x.type === 'expense' && !x.isExtra && x.date >= todayFrom && x.date <= todayTo)
    .reduce((s, x) => s + x.amount, 0);
  const status = computeBudget({ budget: data?.budget ?? 0, spentMonth: sum.expense, spentToday, now });
  const levelColor =
    status.level === 'exceeded' ? palette.expense : status.level === 'warning' ? palette.warning : status.level === 'watch' ? palette.warning : palette.income;

  const hour = now.getHours();
  const greet = hour < 12 ? t('goodMorning') : hour < 17 ? t('goodAfternoon') : t('goodEvening');
  const totalBalance = (data?.balances ?? []).reduce((s, b) => s + b.balance, 0);

  return (
    <Screen>
      {/* header */}
      <Row justify="space-between" style={{ marginTop: 4 }}>
        <View>
          <Txt v="caption" muted>
            {greet}
          </Txt>
          <Txt v="h1">{t('appName')}</Txt>
        </View>
        <Pressable
          onPress={() => router.push({ pathname: '/add', params: { voice: '1' } })}
          style={({ pressed }) => ({
            width: 46,
            height: 46,
            borderRadius: 16,
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: palette.border,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Ionicons name="mic" size={22} color={palette.primary} />
        </Pressable>
      </Row>

      {/* hero budget card */}
      <LinearGradient colors={palette.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 20, gap: 16 }}>
        <Row justify="space-between">
          <Txt v="caption" color="rgba(255,255,255,0.85)" bold>
            {monthName(now.getMonth(), settings.lang)} {now.getFullYear()}
          </Txt>
          {status.level !== 'none' ? (
            <View style={{ backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
              <Row gap={6}>
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: levelColor }} />
                <Txt v="label" color="#fff" bold>
                  {t(LEVEL_TEXT[status.level])}
                </Txt>
              </Row>
            </View>
          ) : null}
        </Row>

        {status.level === 'none' ? (
          <View style={{ gap: 10 }}>
            <Txt v="h2" color="#fff">
              {t('noBudgetTitle')}
            </Txt>
            <Txt v="caption" color="rgba(255,255,255,0.85)">
              {t('noBudgetBody')}
            </Txt>
            <Pressable
              onPress={() => router.push('/budget')}
              style={{ alignSelf: isRTL ? 'flex-end' : 'flex-start', backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10 }}
            >
              <Txt v="caption" color="#0F766E" bold>
                {t('setBudget')}
              </Txt>
            </Pressable>
          </View>
        ) : (
          <>
            <Row justify="space-between" align="center">
              <View style={{ flex: 1, gap: 4 }}>
                <Txt v="caption" color="rgba(255,255,255,0.8)">
                  {status.remaining >= 0 ? t('leftThisMonth') : t('overBudgetBy', { amount: '' })}
                </Txt>
                <Txt v="display" num color="#fff">
                  {fmt(Math.abs(status.remaining))}
                </Txt>
                <Txt v="caption" color="rgba(255,255,255,0.8)">
                  {t('ofBudget', { amount: fmt(status.budget) })}
                </Txt>
              </View>
              <ProgressRing progress={status.usedRatio} size={96} stroke={10} color="#fff" track="rgba(255,255,255,0.22)">
                <Txt v="title" num color="#fff" bold>
                  {Math.round(status.usedRatio * 100)}%
                </Txt>
              </ProgressRing>
            </Row>
            <Pressable onPress={() => router.push('/budget')} style={{ backgroundColor: 'rgba(0,0,0,0.18)', borderRadius: 16, padding: 12 }}>
              <Row gap={10}>
                <Ionicons name="sparkles" size={16} color="#FDE68A" />
                <Txt v="caption" color="#fff" style={{ flex: 1 }}>
                  {status.remaining <= 0
                    ? t('overBudgetBy', { amount: fmt(-status.remaining) })
                    : status.daysLeft === 1
                      ? t('perDayLastDay', { amount: fmt(status.dailyAllowance) })
                      : t('perDayFor', { amount: fmt(status.dailyAllowance), days: status.daysLeft })}
                </Txt>
              </Row>
            </Pressable>
          </>
        )}
      </LinearGradient>

      {/* today */}
      {status.level !== 'none' ? (
        <Card>
          <Row justify="space-between" style={{ marginBottom: 10 }}>
            <View>
              <Txt v="caption" muted>
                {t('todaySpent')}
              </Txt>
              <Txt v="h2" num>
                {fmt(status.spentToday)}
              </Txt>
            </View>
            <View style={{ alignItems: isRTL ? 'flex-start' : 'flex-end' }}>
              <Txt v="caption" muted>
                {status.todayLeft >= 0 ? t('todayLeft') : t('todayOver')}
              </Txt>
              <Txt v="h2" num color={status.todayLeft >= 0 ? palette.income : palette.expense}>
                {fmt(Math.abs(status.todayLeft))}
              </Txt>
            </View>
          </Row>
          <Bar
            progress={status.dailyAllowance > 0 ? status.spentToday / status.dailyAllowance : status.spentToday > 0 ? 1 : 0}
            color={status.todayLeft >= 0 ? palette.primary : palette.expense}
          />
          {status.projected > status.budget && status.level !== 'exceeded' ? (
            <Txt v="caption" color={palette.warning} style={{ marginTop: 10 }}>
              {t('projected', { amount: fmt(status.projected) })}
            </Txt>
          ) : null}
        </Card>
      ) : null}

      {/* month totals */}
      <Row gap={10} align="stretch">
        <MiniStat label={t('income')} value={fmt(sum.income)} icon="arrow-down" color={palette.income} />
        <MiniStat label={t('expenses')} value={fmt(sum.expense)} icon="arrow-up" color={palette.expense} />
        <MiniStat label={t('extraHeld')} value={fmt(sum.extraHeld)} icon="swap-horizontal" color={palette.extra} />
      </Row>

      {/* bank balance */}
      {data && data.balances.length > 0 ? (
        <Card>
          <Row gap={12}>
            <IconBubble name="business" color={palette.primaryAlt} />
            <View style={{ flex: 1 }}>
              <Txt v="caption" muted>
                {t('bankBalance')} · {t('fromSms')}
              </Txt>
              <Txt v="h2" num>
                {fmt(totalBalance)}
              </Txt>
            </View>
          </Row>
          {data.balances.length > 1
            ? data.balances.map((b) => (
                <Row key={b.sender} justify="space-between" style={{ marginTop: 8 }}>
                  <Txt v="caption" muted num>
                    {b.sender}
                  </Txt>
                  <Txt v="caption" num bold>
                    {fmt(b.balance)}
                  </Txt>
                </Row>
              ))
            : null}
        </Card>
      ) : null}

      {/* review banner */}
      {data && data.review > 0 ? (
        <Card onPress={() => router.push({ pathname: '/activity', params: { filter: 'review' } })} style={{ borderColor: palette.warning }}>
          <Row gap={12}>
            <IconBubble name="alert-circle" color={palette.warning} size={36} />
            <Txt v="body" style={{ flex: 1 }}>
              {t('reviewBanner', { count: data.review })}
            </Txt>
            <Badge label={t('review')} color={palette.warning} />
          </Row>
        </Card>
      ) : null}

      {/* recent */}
      <SectionTitle title={t('recent')} action={data?.recent.length ? t('seeAll') : undefined} onAction={() => router.push('/activity')} />
      <Card style={{ paddingVertical: 6 }}>
        {data && data.recent.length === 0 ? (
          <View style={{ gap: 12 }}>
            <Empty icon="wallet" title={t('nothingYet')} body={t('nothingYetBody')} />
            {status.level === 'none' ? <Button title={t('setBudget')} kind="soft" onPress={() => router.push('/budget')} /> : null}
          </View>
        ) : (
          data?.recent.map((tx) => <TxRow key={tx.id} tx={tx} />)
        )}
      </Card>
    </Screen>
  );
}

function MiniStat({ label, value, icon, color }: { label: string; value: string; icon: React.ComponentProps<typeof Ionicons>['name']; color: string }) {
  return (
    <Card style={{ flex: 1, padding: 12, gap: 8 }}>
      <IconBubble name={icon} color={color} size={30} />
      <Txt v="label" muted lines={1}>
        {label}
      </Txt>
      <Txt v="caption" num bold lines={1}>
        {value}
      </Txt>
    </Card>
  );
}
