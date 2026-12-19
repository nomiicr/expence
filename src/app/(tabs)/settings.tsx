import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import * as LocalAuthentication from 'expo-local-authentication';
import { useApp, useData } from '@/state/app';
import { Card, Chip, Divider, ListItem, Row, Screen, Segmented, SectionTitle, Txt } from '@/components/ui';
import { CURRENCIES } from '@/lib/money';
import { getBudget, listSenders, wipeAllData } from '@/db/repo';
import { getGeminiKey } from '@/lib/gemini';
import type { ThemePref } from '@/state/app';
import type { Lang } from '@/i18n/strings';

export default function SettingsScreen() {
  const { db, palette, t, fmt, settings, updateSetting, isRTL, afterChange } = useApp();
  const [showCurrencies, setShowCurrencies] = useState(false);
  const { data } = useData(async (d) => ({
    budget: await getBudget(d),
    senders: (await listSenders(d)).filter((s) => s.enabled).length,
    hasKey: !!(await getGeminiKey()),
  }));

  async function toggleLock(v: boolean) {
    if (v) {
      // confirm the phone can actually unlock the app before turning the lock on
      const res = await LocalAuthentication.authenticateAsync({ promptMessage: t('appLock'), disableDeviceFallback: false });
      if (!res.success) return;
    }
    await updateSetting('appLock', v);
  }

  function wipe() {
    Alert.alert(t('wipeData'), t('wipeConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          await wipeAllData(db);
          await afterChange();
        },
      },
    ]);
  }

  return (
    <Screen>
      <Txt v="h1" style={{ marginTop: 4 }}>
        {t('tabSettings')}
      </Txt>

      <SectionTitle title={t('general')} />
      <Card style={{ gap: 14 }}>
        <View style={{ gap: 8 }}>
          <Txt v="caption" muted>
            {t('language')}
          </Txt>
          <Segmented
            options={[
              { value: 'en' as Lang, label: 'English' },
              { value: 'ur' as Lang, label: 'اردو' },
            ]}
            value={settings.lang}
            onChange={(v) => updateSetting('lang', v)}
          />
        </View>
        <View style={{ gap: 8 }}>
          <Txt v="caption" muted>
            {t('theme')}
          </Txt>
          <Segmented
            options={[
              { value: 'system' as ThemePref, label: t('themeSystem') },
              { value: 'dark' as ThemePref, label: t('themeDark') },
              { value: 'light' as ThemePref, label: t('themeLight') },
            ]}
            value={settings.theme}
            onChange={(v) => updateSetting('theme', v)}
          />
        </View>
        <Divider />
        <ListItem icon="cash" iconColor={palette.income} title={t('currency')} value={settings.currency} onPress={() => setShowCurrencies((s) => !s)} />
        {showCurrencies ? (
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {CURRENCIES.map((c) => (
              <Chip
                key={c.code}
                label={`${c.symbol} · ${c.code}`}
                active={settings.currency === c.code}
                onPress={() => {
                  updateSetting('currency', c.code);
                  setShowCurrencies(false);
                }}
              />
            ))}
          </Row>
        ) : null}
      </Card>

      <SectionTitle title={t('money')} />
      <Card style={{ paddingVertical: 4 }}>
        <ListItem icon="wallet" title={t('monthlyBudget')} value={data?.budget ? fmt(data.budget) : t('notSet')} onPress={() => router.push('/budget')} />
        <Divider />
        <ListItem icon="grid" iconColor="#F97316" title={t('categories')} onPress={() => router.push('/categories')} />
      </Card>

      <SectionTitle title={t('automation')} />
      <Card style={{ paddingVertical: 4 }}>
        <ListItem
          icon="chatbox-ellipses"
          iconColor={palette.primaryAlt}
          title={t('bankSms')}
          subtitle={t('bankSmsHint')}
          value={data?.senders ? String(data.senders) : t('off')}
          onPress={() => router.push('/sms')}
        />
        <Divider />
        <ListItem
          icon="mic"
          iconColor={palette.extra}
          title={t('voiceAi')}
          subtitle={t('voiceAiHint')}
          value={data?.hasKey ? 'Gemini' : t('off')}
          onPress={() => router.push('/voice')}
        />
      </Card>

      <SectionTitle title={t('security')} />
      <Card style={{ gap: 6 }}>
        <ListItem
          icon="finger-print"
          title={t('appLock')}
          right={<Switch value={settings.appLock} onValueChange={toggleLock} trackColor={{ true: palette.primary, false: palette.surface2 }} thumbColor="#fff" />}
        />
        <Txt v="caption" muted style={{ paddingBottom: 6 }}>
          {t('privacyNote')}
        </Txt>
      </Card>

      <SectionTitle title={t('dangerZone')} />
      <Card style={{ paddingVertical: 4 }}>
        <ListItem icon="trash" danger title={t('wipeData')} onPress={wipe} />
      </Card>

      <Txt v="caption" muted center style={{ marginTop: 8, writingDirection: isRTL ? 'rtl' : 'ltr' }}>
        {t('appName')} · {t('version')} {Constants.expoConfig?.version ?? '1.0.0'}
      </Txt>
    </Screen>
  );
}
