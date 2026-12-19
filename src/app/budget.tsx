import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '@/state/app';
import { Button, Card, Chip, Field, Header, IconBubble, Row, Screen, Txt } from '@/components/ui';
import { getBudget, getSetting, setBudget, setSetting } from '@/db/repo';
import { daysInMonth, monthKey, monthName } from '@/lib/dates';
import { parseAmountInput } from '@/lib/money';
import { ensureNotificationPermission, resetMonthAlerts } from '@/lib/notify';

const PRESETS = [50000, 75000, 100000, 150000, 200000];

export default function BudgetScreen() {
  const { db, palette, t, fmt, settings, afterChange } = useApp();
  const [text, setText] = useState('');
  const [sameEveryMonth, setSameEveryMonth] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const now = new Date();

  useEffect(() => {
    (async () => {
      const b = await getBudget(db);
      if (b > 0) setText(String(b));
      setSameEveryMonth((await getSetting(db, 'budgetSameEveryMonth')) !== '0');
    })();
  }, [db]);

  const amount = parseAmountInput(text);

  async function save() {
    if (!amount) {
      setError(t('enterAmount'));
      return;
    }
    await setBudget(db, amount, monthKey(now));
    if (sameEveryMonth) await setBudget(db, amount, 'default');
    await setSetting(db, 'budgetSameEveryMonth', sameEveryMonth ? '1' : '0');
    await resetMonthAlerts(db);
    await ensureNotificationPermission();
    await afterChange();
    router.back();
  }

  return (
    <Screen header={<Header title={t('monthlyBudget')} />} padBottom={40}>
      <Card style={{ gap: 14 }}>
        <Txt v="caption" muted center>
          {t('budgetThisMonth', { month: `${monthName(now.getMonth(), settings.lang)} ${now.getFullYear()}` })}
        </Txt>
        <Field
          big
          value={text}
          onChangeText={(s) => {
            setText(s.replace(/[^0-9.,kKlL ]/g, ''));
            setError(null);
          }}
          keyboardType="decimal-pad"
          placeholder="0"
          autoFocus
          style={{ color: palette.primary, backgroundColor: 'transparent' }}
        />
        {amount ? (
          <Txt v="caption" muted center num>
            {fmt(amount)} · ≈ {fmt(amount / daysInMonth(now))} / {t('perDay')}
          </Txt>
        ) : null}
        {error ? (
          <Txt v="caption" color={palette.expense} center>
            {error}
          </Txt>
        ) : null}
        <Row gap={8} justify="center" style={{ flexWrap: 'wrap' }}>
          {PRESETS.map((p) => (
            <Chip key={p} label={fmt(p)} active={amount === p} onPress={() => setText(String(p))} />
          ))}
        </Row>
      </Card>

      <Card>
        <Row gap={12}>
          <IconBubble name="repeat" color={palette.primary} size={36} />
          <Txt v="body" bold style={{ flex: 1 }}>
            {t('budgetDefault')}
          </Txt>
          <Switch value={sameEveryMonth} onValueChange={setSameEveryMonth} trackColor={{ true: palette.primary, false: palette.surface2 }} thumbColor="#fff" />
        </Row>
      </Card>

      <Card style={{ borderColor: palette.extra }}>
        <Row gap={12}>
          <IconBubble name="swap-horizontal" color={palette.extra} size={36} />
          <View style={{ flex: 1 }}>
            <Txt v="caption" muted>
              {t('budgetHelp')}
            </Txt>
          </View>
        </Row>
      </Card>

      <Button title={t('save')} icon="checkmark" onPress={save} />
    </Screen>
  );
}
