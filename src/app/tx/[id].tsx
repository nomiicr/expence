import { Alert, ScrollView, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useApp, useData } from '@/state/app';
import { Badge, Button, Card, Chip, Divider, Header, IconBubble, Row, Screen, Txt, type IconName } from '@/components/ui';
import { addExtraRule, deleteTransaction, getTransaction, updateTransaction } from '@/db/repo';
import { formatDate, formatTime } from '@/lib/dates';
import { counterpartyKey } from '@/lib/smsParser';

export default function TxDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const txId = Number(id);
  const { db, palette, t, fmt, settings, catById, catName, categories, isRTL, afterChange } = useApp();
  const { data: tx } = useData((d) => getTransaction(d, txId), [txId]);

  if (!tx) return <Screen header={<Header title="" />}>{null}</Screen>;

  const cat = tx.categoryId !== null ? catById.get(tx.categoryId) : undefined;
  const color = tx.isExtra ? palette.extra : cat?.color ?? palette.textMuted;
  const sameType = categories.filter((c) => c.type === tx.type);

  async function setExtra(v: boolean) {
    if (!tx) return;
    await updateTransaction(db, tx.id, { isExtra: v, needsReview: false });
    await afterChange();
    const key = counterpartyKey(tx.counterparty);
    if (v && tx.type === 'income' && key && tx.counterparty) {
      Alert.alert(t('alwaysExtraTitle'), t('alwaysExtraBody', { name: tx.counterparty }), [
        { text: t('no'), style: 'cancel' },
        {
          text: t('yes'),
          onPress: async () => {
            await addExtraRule(db, key, tx.counterparty);
          },
        },
      ]);
    }
  }

  async function setCategory(categoryId: number) {
    if (!tx) return;
    await updateTransaction(db, tx.id, { categoryId });
    await afterChange();
  }

  async function confirmReview() {
    if (!tx) return;
    await updateTransaction(db, tx.id, { needsReview: false });
    await afterChange();
  }

  function remove() {
    Alert.alert(t('delete'), t('deleteConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          await deleteTransaction(db, txId);
          await afterChange();
          router.back();
        },
      },
    ]);
  }

  const sourceLabel = tx.source === 'sms' ? t('sourceSms') : tx.source === 'voice' ? t('sourceVoice') : t('sourceManual');

  return (
    <Screen header={<Header title={catName(cat)} />} padBottom={40}>
      <View style={{ alignItems: 'center', gap: 10, paddingVertical: 8 }}>
        <IconBubble name={(tx.isExtra ? 'swap-horizontal' : cat?.icon ?? 'pricetag') as IconName} color={color} size={64} />
        <Txt v="display" num color={tx.isExtra ? palette.extra : tx.type === 'income' ? palette.income : palette.text} center>
          {tx.type === 'income' ? '+' : '−'}
          {fmt(tx.amount, { decimals: true })}
        </Txt>
        <Row gap={8} justify="center">
          <Badge label={tx.type === 'income' ? t('income') : t('expense')} color={tx.type === 'income' ? palette.income : palette.expense} />
          {tx.isExtra ? <Badge label={t('extra')} color={palette.extra} /> : null}
          {tx.needsReview ? <Badge label={t('needsReview')} color={palette.warning} /> : null}
        </Row>
      </View>

      {tx.needsReview ? (
        <Card style={{ borderColor: palette.warning, gap: 12 }}>
          <Txt v="body">{t('remittanceGuess')}</Txt>
          <Row gap={10}>
            <Button title={t('looksGood')} small kind="soft" icon="checkmark" onPress={confirmReview} style={{ flex: 1 }} />
            <Button title={t('myMoney')} small kind="ghost" onPress={() => setExtra(false)} style={{ flex: 1 }} />
          </Row>
        </Card>
      ) : null}

      <Card style={{ borderColor: tx.isExtra ? palette.extra : palette.border }}>
        <Row gap={12}>
          <IconBubble name="swap-horizontal" color={palette.extra} size={36} />
          <View style={{ flex: 1 }}>
            <Txt v="body" bold>
              {t('markExtra')}
            </Txt>
            <Txt v="caption" muted>
              {t('markExtraHint')}
            </Txt>
          </View>
          <Switch value={tx.isExtra} onValueChange={setExtra} trackColor={{ true: palette.extra, false: palette.surface2 }} thumbColor="#fff" />
        </Row>
      </Card>

      <Card style={{ gap: 10 }}>
        <Txt v="caption" muted>
          {t('category')}
        </Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, flexDirection: isRTL ? 'row-reverse' : 'row' }}>
          {sameType.map((c) => (
            <Chip key={c.id} label={catName(c)} icon={c.icon as IconName} color={c.color} active={c.id === tx.categoryId} onPress={() => setCategory(c.id)} />
          ))}
        </ScrollView>
      </Card>

      <Card style={{ gap: 12 }}>
        <Info label={t('date')} value={`${formatDate(tx.date, settings.lang)} · ${formatTime(tx.date)}`} />
        <Divider />
        <Info label={t('source')} value={tx.sender ? `${sourceLabel} · ${tx.sender}` : sourceLabel} />
        {tx.counterparty ? (
          <>
            <Divider />
            <Info label={tx.type === 'income' ? t('from') : t('to')} value={tx.counterparty} />
          </>
        ) : null}
        {tx.note && tx.note !== tx.counterparty ? (
          <>
            <Divider />
            <Info label={t('note')} value={tx.note} />
          </>
        ) : null}
        {tx.balance !== null ? (
          <>
            <Divider />
            <Info label={t('balanceAfter')} value={fmt(tx.balance, { decimals: true })} num />
          </>
        ) : null}
      </Card>

      {tx.raw ? (
        <Card style={{ gap: 8 }}>
          <Txt v="caption" muted>
            {t('originalSms')}
          </Txt>
          <Txt v="caption" num style={{ textAlign: 'left', writingDirection: 'ltr' }}>
            {tx.raw}
          </Txt>
        </Card>
      ) : null}

      <Row gap={10}>
        <Button title={t('editEntry')} icon="create" kind="soft" onPress={() => router.push({ pathname: '/add', params: { id: String(tx.id) } })} style={{ flex: 1 }} />
        <Button title={t('delete')} icon="trash" kind="danger" onPress={remove} style={{ flex: 1 }} />
      </Row>
    </Screen>
  );
}

function Info({ label, value, num }: { label: string; value: string; num?: boolean }) {
  const { isRTL } = useApp();
  return (
    <Row justify="space-between" gap={12}>
      <Txt v="caption" muted>
        {label}
      </Txt>
      <Txt v="body" num={num} bold style={{ flex: 1, textAlign: isRTL ? 'left' : 'right' }} lines={2}>
        {value}
      </Txt>
    </Row>
  );
}
