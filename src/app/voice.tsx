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

  return (
    <Screen header={<Header title={t('voiceAi')} />} padBottom={40}>
      <Card style={{ gap: 10 }}>
        <Row gap={12}>
          <IconBubble name="sparkles" color={palette.extra} />
          <Txt v="title" style={{ flex: 1 }}>
            {t('geminiTitle')}
          </Txt>
        </Row>
        <Txt v="caption" muted>
          {t('geminiIntro')}
        </Txt>
        <Button title="aistudio.google.com" kind="ghost" small icon="open-outline" onPress={() => Linking.openURL('https://aistudio.google.com/apikey')} />
      </Card>

      <Card style={{ gap: 12 }}>
        <Field
          label={t('geminiKey')}
          value={key}
          onChangeText={setKey}
          placeholder={hasKey ? '••••••••••••••••' : 'AIza…'}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          style={{ textAlign: 'left' }}
        />
        <Field label={t('geminiModel')} value={model} onChangeText={setModel} autoCapitalize="none" autoCorrect={false} style={{ textAlign: 'left' }} />
        <Button title={t('geminiTest')} icon="flash" onPress={saveAndTest} disabled={testing || (!hasKey && !key.trim())} />
        {testing ? <ActivityIndicator color={palette.primary} /> : null}
        {status ? (
          <Txt v="caption" color={status.ok ? palette.income : palette.expense}>
            {status.text}
          </Txt>
        ) : null}
        {hasKey ? <Button title={t('removeKey')} kind="danger" icon="trash" small onPress={removeKey} /> : null}
      </Card>

      <Card>
        <Txt v="caption" muted>
          {t('privacyNote')}
        </Txt>
      </Card>
    </Screen>
  );
}
