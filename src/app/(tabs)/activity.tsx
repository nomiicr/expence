import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp, useData } from '@/state/app';
import { Chip, Empty, Field, Row, Txt } from '@/components/ui';
import { TxRow } from '@/components/TxRow';
import { addMonths, endOfMonth, formatDate, isSameDay, monthName, startOfDay, startOfMonth, DAY_MS } from '@/lib/dates';
import { listTransactions, type Transaction } from '@/db/repo';
import { summarize } from '@/lib/stats';

type Filter = 'all' | 'expense' | 'income' | 'extra' | 'review';

export default function Activity() {
  const params = useLocalSearchParams<{ filter?: Filter }>();
  const { palette, t, fmt, settings, isRTL, catById } = useApp();
  const [month, setMonth] = useState(() => new Date(startOfMonth()));
  const [filter, setFilter] = useState<Filter>(params.filter ?? 'all');
  const [query, setQuery] = useState('');

  React.useEffect(() => {
    if (params.filter) setFilter(params.filter);
  }, [params.filter]);

  const isReview = filter === 'review';
  const { data } = useData(
    (db) => (isReview ? listTransactions(db) : listTransactions(db, { from: startOfMonth(month), to: endOfMonth(month) })),
    [month.getTime(), isReview],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter((x) => {
      if (filter === 'expense' && (x.type !== 'expense' || x.isExtra)) return false;
      if (filter === 'income' && (x.type !== 'income' || x.isExtra)) return false;
      if (filter === 'extra' && !x.isExtra) return false;
      if (filter === 'review' && !x.needsReview) return false;
      if (q) {
        const cat = x.categoryId !== null ? catById.get(x.categoryId) : undefined;
        const hay = `${x.note ?? ''} ${x.counterparty ?? ''} ${cat?.nameEn ?? ''} ${cat?.nameUr ?? ''} ${x.amount}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, filter, query, catById]);

  const sections = useMemo(() => {
    const map = new Map<number, Transaction[]>();
    for (const x of filtered) {
      const k = startOfDay(x.date);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(x);
    }
    return [...map.entries()].map(([day, items]) => ({
      day,
      data: items,
      spent: items.filter((i) => i.type === 'expense' && !i.isExtra).reduce((s, i) => s + i.amount, 0),
    }));
  }, [filtered]);

  const sum = summarize(filtered);
  const now = Date.now();
  const dayLabel = (d: number) =>
    isSameDay(d, now) ? t('today') : isSameDay(d, now - DAY_MS) ? t('yesterday') : formatDate(d, settings.lang);
  const isCurrentMonth = startOfMonth(month) === startOfMonth();

  const filters: { k: Filter; label: string; color?: string }[] = [
    { k: 'all', label: t('all') },
    { k: 'expense', label: t('expense'), color: palette.expense },
    { k: 'income', label: t('income'), color: palette.income },
    { k: 'extra', label: t('extra'), color: palette.extra },
    { k: 'review', label: t('needsReview'), color: palette.warning },
  ];

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: palette.bg }}>
      <View style={{ padding: 16, paddingBottom: 6, gap: 12 }}>
        <Row justify="space-between">
          <Txt v="h1">{t('tabActivity')}</Txt>
          {!isReview ? (
            <Row gap={4} style={{ backgroundColor: palette.surface, borderRadius: 999, borderWidth: 1, borderColor: palette.border, paddingHorizontal: 4 }}>
              <Pressable hitSlop={8} onPress={() => setMonth((m) => addMonths(m, -1))} style={{ padding: 8 }}>
                <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={16} color={palette.text} />
              </Pressable>
              <Txt v="caption" bold>
                {monthName(month.getMonth(), settings.lang)} {month.getFullYear()}
              </Txt>
              <Pressable hitSlop={8} disabled={isCurrentMonth} onPress={() => setMonth((m) => addMonths(m, 1))} style={{ padding: 8, opacity: isCurrentMonth ? 0.3 : 1 }}>
                <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={16} color={palette.text} />
              </Pressable>
            </Row>
          ) : null}
        </Row>
        <Field value={query} onChangeText={setQuery} placeholder={t('search')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, flexDirection: isRTL ? 'row-reverse' : 'row' }}>
          {filters.map((f) => (
            <Chip key={f.k} label={f.label} active={filter === f.k} color={f.color} onPress={() => setFilter(f.k)} />
          ))}
        </ScrollView>
        <Row gap={16}>
          <Txt v="caption" num color={palette.income}>
            + {fmt(sum.income + (filter === 'extra' ? sum.extraIn : 0))}
          </Txt>
          <Txt v="caption" num color={palette.expense}>
            − {fmt(sum.expense + (filter === 'extra' ? sum.extraOut : 0))}
          </Txt>
        </Row>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(x) => String(x.id)}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 130 }}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <Row justify="space-between" style={{ marginTop: 14, marginBottom: 2 }}>
            <Txt v="caption" muted bold>
              {dayLabel(section.day)}
            </Txt>
            {section.spent > 0 ? (
              <Txt v="caption" num muted>
                − {fmt(section.spent)}
              </Txt>
            ) : null}
          </Row>
        )}
        renderItem={({ item }) => (
          <View style={{ backgroundColor: palette.surface, paddingHorizontal: 12, borderRadius: 18, marginTop: 6, borderWidth: 1, borderColor: palette.border }}>
            <TxRow tx={item} />
          </View>
        )}
        ListEmptyComponent={data ? <Empty icon="search" title={t('noResults')} /> : undefined}
      />
    </SafeAreaView>
  );
}
