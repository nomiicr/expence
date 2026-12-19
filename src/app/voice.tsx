import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking } from 'react-native';
import { useApp } from '@/state/app';
import { Button, Card, Field, Header, IconBubble, Row, Screen, Txt } from '@/components/ui';
import { DEFAULT_MODEL, getGeminiKey, setGeminiKey, testGemini } from '@/lib/gemini';

export default function VoiceScreen() {
  const { palette, t, settings, updateSetting, afterChange } = useApp();
  const [key, setKey] = useState('');
  const [hasKey, setHasKey] = useState(false);
  const [model, setModel] = useState(settings.geminiModel);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    getGeminiKey().then((k) => setHasKey(!!k));
  }, []);

  async function saveAndTest() {
    setStatus(null);
    if (key.trim()) {
      await setGeminiKey(key.trim());
      setKey('');
      setHasKey(true);
    }
    const m = model.trim() || DEFAULT_MODEL;
    await updateSetting('geminiModel', m);
    setTesting(true);
    try {
      await testGemini(m);
      setStatus({ ok: true, text: t('geminiOk') });
    } catch (e) {
      setStatus({ ok: false, text: t('geminiFail', { error: e instanceof Error ? e.message : String(e) }) });
    } finally {
      setTesting(false);
      await afterChange();
    }
  }

  async function removeKey() {
    await setGeminiKey(null);
    setHasKey(false);
    setStatus(null);
    await afterChange();
  }

  const [advanced, setAdvanced] = useState(false);

  return (
    <Screen header={<Header title={t('voiceAi')} />} padBottom={40}>
      <Card style={{ gap: 8 }}>
        <Row gap={12}>
          <IconBubble name={hasKey && status?.ok ? 'checkmark-circle' : 'sparkles'} color={hasKey && status?.ok ? palette.income : palette.extra} />
          <Txt v="title" style={{ flex: 1 }}>
            {t('geminiTitle')}
          </Txt>
        </Row>
        <Txt v="caption" muted>
          {status?.ok ? t('aiWorking') : t('aiHowTo')}
        </Txt>
      </Card>

      <Card style={{ gap: 10 }}>
        <Txt v="title">{t('aiStep1')}</Txt>
        <Txt v="caption" muted>
          {t('aiStep1Body')}
        </Txt>
        <Button title={t('aiOpen')} kind="soft" icon="open-outline" onPress={() => Linking.openURL('https://aistudio.google.com/apikey')} />
      </Card>

      <Card style={{ gap: 10 }}>
        <Txt v="title">{t('aiStep2')}</Txt>
        <Txt v="caption" muted>
          {t('aiStep2Body')}
        </Txt>
        <Field
          value={key}
          onChangeText={setKey}
          placeholder={hasKey ? '••••••••••••••••  (saved)' : 'AIza…'}
          autoCapitalize="none"
          autoCorrect={false}
          style={{ textAlign: 'left' }}
        />
      </Card>

      <Card style={{ gap: 10 }}>
        <Txt v="title">{t('aiStep3')}</Txt>
        <Button title={t('geminiTest')} icon="flash" onPress={saveAndTest} disabled={testing || (!hasKey && !key.trim())} />
        {testing ? <ActivityIndicator color={palette.primary} /> : null}
        {status ? (
          <Txt v="caption" color={status.ok ? palette.income : palette.expense}>
            {status.text}
          </Txt>
        ) : null}
        {hasKey ? <Button title={t('removeKey')} kind="danger" icon="trash" small onPress={removeKey} /> : null}
      </Card>

      <Button title={t('aiAdvanced')} kind="ghost" small onPress={() => setAdvanced((a) => !a)} />
      {advanced ? (
        <Card>
          <Field label={t('geminiModel')} value={model} onChangeText={setModel} autoCapitalize="none" autoCorrect={false} style={{ textAlign: 'left' }} />
        </Card>
      ) : null}

      <Card>
        <Txt v="caption" muted>
          {t('privacyNote')}
        </Txt>
      </Card>
    </Screen>
  );
}
