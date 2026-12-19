import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useApp, useData } from '@/state/app';
import { Card, Chip, Empty, IconBubble, Row, Screen, Segmented, SectionTitle, Txt, type IconName } from '@/components/ui';
import { BarChart, Bar, Donut } from '@/components/charts';
import { listTransactions } from '@/db/repo';
import { addMonths, endOfYear, monthName, startOfMonth, startOfYear } from '@/lib/dates';
import { averages, byCategory, monthlySeries, pctChange, summarize, type StatTx } from '@/lib/stats';
import type { StringKey } from '@/i18n/strings';

type Range = 'thisMonth' | 'last3' | 'last6' | 'thisYear' | 'lastYear' | 'allTime';
type Per = 'day' | 'week' | 'month';

const RANGES: { k: Range; label: StringKey }[] = [
  { k: 'thisMonth', label: 'thisMonth' },
  { k: 'last3', label: 'last3' },
  { k: 'last6', label: 'last6' },
  { k: 'thisYear', label: 'thisYear' },
  { k: 'lastYear', label: 'lastYear' },
  { k: 'allTime', label: 'allTime' },
];

export default function Insights() {
  const { palette, t, fmt, fmtCompact, settings, isRTL, catById, catName } = useApp();
  const [range, setRange] = useState<Range>('thisMonth');
  const [per, setPer] = useState<Per>('month');
  const { data } = useData((db) => listTransactions(db));

  const all: StatTx[] = useMemo(
    () => (data ?? []).map((x) => ({ amount: x.amount, type: x.type, date: x.date, isExtra: x.isExtra, categoryId: x.categoryId })),
    [data],
  );

  const now = new Date();
  const year = now.getFullYear();
  const earliest = all.length ? Math.min(...all.map((x) => x.date)) : now.getTime();

  const [from, to] = useMemo((): [number, number] => {
    const n = Date.now();
    switch (range) {
      case 'thisMonth':
        return [startOfMonth(n), n];
      case 'last3':
        return [startOfMonth(addMonths(n, -2)), n];
      case 'last6':
        return [startOfMonth(addMonths(n, -5)), n];
      case 'thisYear':
        return [startOfYear(year), n];
      case 'lastYear':
        return [startOfYear(year - 1), endOfYear(year - 1)];
      case 'allTime':
        return [Math.min(earliest, n), n];
    }
  }, [range, year, earliest]);

  const inRange = useMemo(() => all.filter((x) => x.date >= from && x.date <= to), [all, from, to]);
  const sum = summarize(inRange);
  const avgExp = averages(sum.expense, from, to);
  const avgInc = averages(sum.income, from, to);
  const pick = (a: typeof avgExp) => (per === 'day' ? a.perDay : per === 'week' ? a.perWeek : a.perMonth);

  const cats = byCategory(inRange).slice(0, 7);
  const chartYear = range === 'lastYear' ? year - 1 : year;
  const series = monthlySeries(all, chartYear);
  const thisY = summarize(all.filter((x) => new Date(x.date).getFullYear() === year));
  const lastY = summarize(all.filter((x) => new Date(x.date).getFullYear() === year - 1));
  const monthLetters = settings.lang === 'ur' ? series.map((_, i) => String(i + 1)) : series.map((_, i) => monthName(i, 'en').slice(0, 1));

  return (
    <Screen>
      <Txt v="h1" style={{ marginTop: 4 }}>
        {t('tabInsights')}
      </Txt>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, flexDirection: isRTL ? 'row-reverse' : 'row' }}>
        {RANGES.map((r) => (
          <Chip key={r.k} label={t(r.label)} active={range === r.k} onPress={() => setRange(r.k)} />
        ))}
      </ScrollView>

      {/* averages */}
      <Card style={{ gap: 14 }}>
        <Row justify="space-between">
          <Txt v="caption" muted>
            {t('viewAs')}
          </Txt>
          <Txt v="caption" muted num>
            {t('totalFor', { days: avgExp.days })}
          </Txt>
        </Row>
        <Segmented
          options={[
            { value: 'day' as Per, label: t('perDay') },
            { value: 'week' as Per, label: t('perWeek') },
            { value: 'month' as Per, label: t('perMonth') },
          ]}
          value={per}
          onChange={setPer}
        />
        <Row gap={12} align="stretch">
          <View style={{ flex: 1, gap: 4 }}>
            <Txt v="caption" muted>
              {t('avgSpending')}
            </Txt>
            <Txt v="h2" num color={palette.expense}>
              {fmt(pick(avgExp))}
            </Txt>
            <Txt v="label" muted num>
              {fmt(sum.expense)}
            </Txt>
          </View>
          <View style={{ width: 1, backgroundColor: palette.border }} />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt v="caption" muted>
              {t('avgIncome')}
            </Txt>
            <Txt v="h2" num color={palette.income}>
              {fmt(pick(avgInc))}
            </Txt>
            <Txt v="label" muted num>
              {fmt(sum.income)}
            </Txt>
          </View>
        </Row>
      </Card>

      {/* summary */}
      <Row gap={10}>
        <Stat label={t('earned')} value={fmt(sum.income)} color={palette.income} icon="trending-up" />
        <Stat label={t('spent')} value={fmt(sum.expense)} color={palette.expense} icon="trending-down" />
      </Row>
      <Row gap={10}>
        <Stat label={t('saved_')} value={fmt(sum.savings)} color={sum.savings >= 0 ? palette.primary : palette.expense} icon="shield-checkmark" />
        <Stat label={t('extraHeld')} value={fmt(sum.extraHeld)} color={palette.extra} icon="swap-horizontal" />
      </Row>

      {/* categories */}
      <SectionTitle title={t('byCategory')} />
      <Card>
        {cats.length === 0 ? (
          <Empty icon="pie-chart" title={t('noData')} />
        ) : (
          <View style={{ gap: 16 }}>
            <View style={{ alignItems: 'center' }}>
              <Donut segments={cats.map((c) => ({ value: c.total, color: (c.categoryId !== null && catById.get(c.categoryId)?.color) || palette.textMuted }))}>
                <Txt v="label" muted center>
                  {t('spent')}
                </Txt>
                <Txt v="title" num bold center>
                  {fmtCompact(sum.expense)}
                </Txt>
              </Donut>
            </View>
            {cats.map((c) => {
              const cat = c.categoryId !== null ? catById.get(c.categoryId) : undefined;
              const color = cat?.color ?? palette.textMuted;
              return (
                <View key={String(c.categoryId)} style={{ gap: 6 }}>
                  <Row gap={10}>
                    <IconBubble name={(cat?.icon ?? 'pricetag') as IconName} color={color} size={30} />
                    <Txt v="body" style={{ flex: 1 }} lines={1}>
                      {catName(cat)}
                    </Txt>
                    <Txt v="caption" muted num>
                      {Math.round(c.share * 100)}%
                    </Txt>
                    <Txt v="body" num bold>
                      {fmt(c.total)}
                    </Txt>
                  </Row>
                  <Bar progress={c.share} color={color} height={6} />
                </View>
              );
            })}
          </View>
        )}
      </Card>

      {/* month by month */}
      <SectionTitle title={`${t('monthly')} · ${chartYear}`} />
      <Card style={{ gap: 10 }}>
        <Row gap={14}>
          <Legend color={palette.income} label={t('income')} />
          <Legend color={palette.expense} label={t('expense')} />
        </Row>
        <BarChart
          data={series.map((p, i) => ({ label: monthLetters[i], a: p.income, b: p.expense }))}
          colorA={palette.income}
          colorB={palette.expense}
          height={170}
          highlight={chartYear === year ? now.getMonth() : undefined}
        />
      </Card>

      {/* year vs year */}
      <SectionTitle title={t('yearCompare')} />
      <Card style={{ gap: 12 }}>
        <Row justify="space-between">
          <Txt v="caption" muted style={{ flex: 1 }}>
            {' '}
          </Txt>
          <Txt v="caption" muted num style={{ width: 96, textAlign: 'right' }}>
            {year - 1}
          </Txt>
          <Txt v="caption" bold num style={{ width: 96, textAlign: 'right' }}>
            {year}
          </Txt>
        </Row>
        {yearRow({ label: t('earned'), prev: lastY.income, cur: thisY.income, color: palette.income, goodWhenUp: true })}
        {yearRow({ label: t('spent'), prev: lastY.expense, cur: thisY.expense, color: palette.expense, goodWhenUp: false })}
        {yearRow({ label: t('saved_'), prev: lastY.savings, cur: thisY.savings, color: palette.primary, goodWhenUp: true })}
        {yearRow({ label: t('extra'), prev: lastY.extraIn, cur: thisY.extraIn, color: palette.extra, goodWhenUp: true })}
      </Card>
    </Screen>
  );

  function yearRow({ label, prev, cur, color, goodWhenUp }: { label: string; prev: number; cur: number; color: string; goodWhenUp: boolean }) {
    const ch = pctChange(cur, prev);
    const good = ch === null ? null : goodWhenUp ? ch >= 0 : ch <= 0;
    return (
      <View style={{ gap: 2 }}>
        <Row justify="space-between">
          <Row gap={8} style={{ flex: 1 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
            <Txt v="body">{label}</Txt>
          </Row>
          <Txt v="caption" num muted style={{ width: 96, textAlign: 'right' }}>
            {fmtCompact(prev)}
          </Txt>
          <Txt v="body" num bold style={{ width: 96, textAlign: 'right' }}>
            {fmtCompact(cur)}
          </Txt>
        </Row>
        {ch !== null ? (
          <Txt v="label" num color={good ? palette.income : palette.expense} style={{ textAlign: isRTL ? 'left' : 'right' }}>
            {ch >= 0 ? '▲' : '▼'} {Math.abs(Math.round(ch))}% {t('vsLastYear')}
          </Txt>
        ) : null}
      </View>
    );
  }
}

function Stat({ label, value, color, icon }: { label: string; value: string; color: string; icon: IconName }) {
  return (
    <Card style={{ flex: 1, gap: 8, padding: 14 }}>
      <Row gap={8}>
        <IconBubble name={icon} color={color} size={28} />
        <Txt v="caption" muted lines={1} style={{ flex: 1 }}>
          {label}
        </Txt>
      </Row>
      <Txt v="title" num bold color={color} lines={1}>
        {value}
      </Txt>
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <Row gap={6}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
      <Txt v="caption" muted>
        {label}
      </Txt>
    </Row>
  );
}
