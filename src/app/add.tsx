import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useApp } from '@/state/app';
import { Button, Card, Chip, Field, IconBubble, Row, Segmented, Txt, type IconName } from '@/components/ui';
import { parseAmountInput } from '@/lib/money';
import { parseVoiceMulti } from '@/lib/voiceParser';
import { askGemini, getGeminiKey } from '@/lib/gemini';
import { categoryColors } from '@/theme/colors';
import { DAY_MS, formatDate, isSameDay, startOfDay } from '@/lib/dates';
import { addCategory, addTransaction, deleteTransaction, getTransaction, listCategories, updateTransaction, type TxSource, type TxType } from '@/db/repo';

type VoiceState = 'idle' | 'listening' | 'thinking';
type Draft = { amount: number; type: TxType; categoryKey: string | null; note: string };
type SavedRow = { id: number; amount: number; name: string; icon: string; color: string; review: boolean };

// errors after which listening cannot continue
const FATAL_ERRORS = new Set(['not-allowed', 'service-not-allowed', 'language-not-supported', 'bad-grammar']);

export default function AddScreen() {
  const params = useLocalSearchParams<{ id?: string; voice?: string; type?: TxType }>();
  const editId = params.id ? Number(params.id) : null;
  const { db, palette, t, fmt, categories, catName, settings, isRTL, afterChange } = useApp();

  const [type, setType] = useState<TxType>(params.type === 'income' ? 'income' : 'expense');
  const [amountText, setAmountText] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [date, setDate] = useState<number>(Date.now());
  const [isExtra, setIsExtra] = useState(false);
  const [source, setSource] = useState<TxSource>('manual');
  const [error, setError] = useState<string | null>(null);

  const [voice, setVoice] = useState<VoiceState>('idle');
  const [voiceLang, setVoiceLang] = useState<'ur' | 'en'>(settings.lang);
  const [transcript, setTranscript] = useState('');
  const [voiceMsg, setVoiceMsg] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedRow[] | null>(null);
  const [hasKey, setHasKey] = useState(false);
  const [showManual, setShowManual] = useState(!!editId || params.voice !== '1');
  const [showMore, setShowMore] = useState(!!editId);
  // continuous listening: the recogniser stops by itself after a short silence, so we restart it
  // until the user taps Done
  const wantListening = useRef(false);
  const finishing = useRef(false);
  const acc = useRef('');
  const interim = useRef('');
  const failures = useRef(0);
  const restartTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // load the entry when editing
  useEffect(() => {
    if (!editId) return;
    getTransaction(db, editId).then((tx) => {
      if (!tx) return;
      setType(tx.type);
      setAmountText(String(tx.amount));
      setCategoryId(tx.categoryId);
      setNote(tx.note ?? '');
      setDate(tx.date);
      setIsExtra(tx.isExtra);
      setSource(tx.source);
    });
  }, [db, editId]);

  // start listening right away when opened from a mic button
  useEffect(() => {
    getGeminiKey().then((k) => setHasKey(!!k));
    if (params.voice === '1' && !editId) startListening();
    return () => {
      wantListening.current = false;
      finishing.current = false;
      if (restartTimer.current) clearTimeout(restartTimer.current);
      if (finishTimer.current) clearTimeout(finishTimer.current);
      ExpoSpeechRecognitionModule.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visibleCats = useMemo(() => categories.filter((c) => c.type === type), [categories, type]);

  useSpeechRecognitionEvent('result', (e) => {
    const text = e.results[0]?.transcript ?? '';
    failures.current = 0;
    if (e.isFinal) {
      acc.current = `${acc.current} ${text}`.trim();
      interim.current = '';
      setTranscript(acc.current);
    } else {
      interim.current = text;
      setTranscript(`${acc.current} ${text}`.trim());
    }
  });
  useSpeechRecognitionEvent('end', () => {
    if (wantListening.current) scheduleRestart();
    else if (finishing.current) finishListening();
  });
  useSpeechRecognitionEvent('error', (e) => {
    if (FATAL_ERRORS.has(e.error)) {
      wantListening.current = false;
      setVoiceMsg(e.error === 'not-allowed' ? t('voicePermission') : t('voiceError', { error: e.message || e.error }));
      finishListening();
      return;
    }
    // silence / network blips: keep going, but give up after many failures in a row
    if (wantListening.current) {
      failures.current += 1;
      if (failures.current > 8) {
        wantListening.current = false;
        setVoiceMsg(t('voiceError', { error: e.message || e.error }));
        finishListening();
      } else scheduleRestart();
    }
  });

  function scheduleRestart() {
    if (restartTimer.current) clearTimeout(restartTimer.current);
    restartTimer.current = setTimeout(() => {
      if (wantListening.current) beginSession();
    }, 350);
  }

  function beginSession() {
    try {
      ExpoSpeechRecognitionModule.start({
        lang: voiceLang === 'ur' ? 'ur-PK' : 'en-US',
        interimResults: true,
        continuous: true,
        androidIntentOptions: {
          EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 20000,
          EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 20000,
          EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS: 60000,
        },
      });
    } catch (err) {
      wantListening.current = false;
      setVoice('idle');
      setVoiceMsg(t('voiceError', { error: err instanceof Error ? err.message : String(err) }));
    }
  }

  async function startListening() {
    setVoiceMsg(null);
    setSaved(null);
    setTranscript('');
    acc.current = '';
    interim.current = '';
    failures.current = 0;
    try {
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) {
        setVoiceMsg(t('voicePermission'));
        return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      wantListening.current = true;
      finishing.current = false;
      setVoice('listening');
      beginSession();
    } catch (e) {
      wantListening.current = false;
      setVoice('idle');
      setVoiceMsg(t('voiceError', { error: e instanceof Error ? e.message : String(e) }));
    }
  }

  /** The user tapped Done (or listening failed): stop the recogniser, then process what was heard. */
  function stopListening() {
    wantListening.current = false;
    if (restartTimer.current) clearTimeout(restartTimer.current);
    finishing.current = true;
    setVoice('thinking');
    ExpoSpeechRecognitionModule.stop();
    // safety net in case no 'end' event arrives
    if (finishTimer.current) clearTimeout(finishTimer.current);
    finishTimer.current = setTimeout(finishListening, 1500);
  }

  function finishListening() {
    if (finishTimer.current) clearTimeout(finishTimer.current);
    finishing.current = false;
    wantListening.current = false;
    const text = `${acc.current} ${interim.current}`.trim();
    acc.current = '';
    interim.current = '';
    if (!text) {
      setVoice('idle');
      return;
    }
    setTranscript(text);
    handleSpoken(text);
  }

  async function resolveAi(text: string): Promise<Draft[]> {
    if (!(await getGeminiKey())) return [];
    try {
      const ai = await askGemini(
        text,
        categories.map((c) => ({ key: c.key, nameEn: c.nameEn, type: c.type })),
        settings.geminiModel,
      );
      const created = new Map<string, string>();
      const out: Draft[] = [];
      for (const e of ai) {
        if (!e.amount) continue;
        let key = e.categoryKey;
        if (!key && e.newCategory) {
          const nk = e.newCategory.nameEn.toLowerCase();
          let made = created.get(nk);
          if (!made) {
            const id = await addCategory(db, {
              nameEn: e.newCategory.nameEn,
              nameUr: e.newCategory.nameUr,
              icon: e.newCategory.icon,
              color: categoryColors[Math.floor(Math.random() * categoryColors.length)],
              type: e.type,
            });
            made = (await listCategories(db)).find((c) => c.id === id)?.key;
            if (made) created.set(nk, made);
          }
          key = made ?? null;
        }
        out.push({ amount: e.amount, type: e.type, categoryKey: key, note: e.note || '' });
      }
      return out;
    } catch {
      return []; // offline, quota or a bad key: use the offline rules instead
    }
  }

  async function handleSpoken(text: string) {
    setVoice('thinking');
    let drafts = await resolveAi(text);
    if (!drafts.length) {
      const voiceCats = categories.map((c) => ({ key: c.key, type: c.type, keywords: [...c.keywords, c.nameEn.toLowerCase(), c.nameUr] }));
      drafts = parseVoiceMulti(text, voiceCats)
        .filter((r) => r.amount)
        .map((r) => ({ amount: r.amount as number, type: r.type, categoryKey: r.categoryKey, note: r.note }));
    }

    if (!drafts.length || editId) {
      setNote(text.trim());
      setSource('voice');
      setShowManual(true);
      setVoiceMsg(t('voiceNoAmount', { text: text.trim() }));
      setVoice('idle');
      return;
    }

    const all = await listCategories(db);
    const rows: SavedRow[] = [];
    for (const d of drafts) {
      const cat = d.categoryKey ? all.find((c) => c.key === d.categoryKey) : undefined;
      const finalType = cat?.type ?? d.type;
      const fallback = all.find((c) => c.key === (finalType === 'income' ? 'other_income' : 'other'));
      const use = cat ?? fallback;
      const id = await addTransaction(db, {
        amount: d.amount,
        type: finalType,
        categoryId: use?.id ?? null,
        note: d.note || null,
        date: Date.now(),
        source: 'voice',
        needsReview: !cat,
      });
      if (id) rows.push({ id, amount: d.amount, name: use ? catName(use) : '', icon: use?.icon ?? 'pricetag', color: use?.color ?? palette.primary, review: !cat });
    }
    await afterChange();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setSaved(rows);
    setVoice('idle');
  }

  async function undoVoice() {
    if (!saved) return;
    for (const r of saved) await deleteTransaction(db, r.id);
    await afterChange();
    setSaved(null);
    setTranscript('');
  }

  async function save() {
    const amount = parseAmountInput(amountText);
    if (!amount) {
      setError(t('enterAmount'));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      return;
    }
    const catId = categoryId ?? visibleCats.find((c) => c.key === (type === 'income' ? 'other_income' : 'other'))?.id ?? null;
    if (editId) {
      await updateTransaction(db, editId, { amount, type, categoryId: catId, note: note.trim() || null, date, isExtra, needsReview: false });
    } else {
      await addTransaction(db, { amount, type, categoryId: catId, note: note.trim() || null, date, source, isExtra });
    }
    await afterChange();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    router.back();
  }

  const today = Date.now();
  const accent = type === 'income' ? palette.income : palette.expense;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* header */}
        <Row justify="space-between" style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="close" size={26} color={palette.text} />
          </Pressable>
          <Txt v="title">{editId ? t('editEntry') : t('addEntry')}</Txt>
          <View style={{ width: 26 }} />
        </Row>

        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {/* voice card */}
          {!editId ? (
            <LinearGradient colors={[palette.surface, palette.surface2]} style={{ borderRadius: 24, padding: 18, borderWidth: 1, borderColor: palette.border, gap: 14 }}>
              {saved ? (
                <View style={{ gap: 12 }}>
                  <Row gap={10}>
                    <IconBubble name="checkmark-circle" color={palette.income} />
                    <Txt v="title" style={{ flex: 1 }}>
                      {saved.length === 1 ? t('savedOne') : t('savedMany', { count: saved.length })}
                    </Txt>
                  </Row>
                  {saved.map((r) => (
                    <Row key={r.id} gap={10}>
                      <IconBubble name={r.icon as IconName} color={r.color} size={34} />
                      <View style={{ flex: 1 }}>
                        <Txt v="body" bold lines={1}>
                          {r.name}
                        </Txt>
                        {r.review ? (
                          <Txt v="caption" color={palette.warning}>
                            {t('checkCategory')}
                          </Txt>
                        ) : null}
                      </View>
                      <Txt v="body" num bold>
                        {fmt(r.amount)}
                      </Txt>
                    </Row>
                  ))}
                  <Row gap={8}>
                    <Button title={t('undo')} kind="soft" small onPress={undoVoice} style={{ flex: 1 }} />
                    <Button title={t('speakMore')} kind="soft" icon="mic" small onPress={startListening} style={{ flex: 1 }} />
                    <Button title={t('done')} icon="checkmark" small onPress={() => router.back()} style={{ flex: 1 }} />
                  </Row>
                </View>
              ) : (
                <>
                  <View style={{ alignItems: 'center', gap: 12 }}>
                    <Pressable onPress={voice === 'listening' ? stopListening : startListening} disabled={voice === 'thinking'}>
                      <LinearGradient
                        colors={voice === 'listening' ? [palette.income, '#4ADE80'] : [palette.primary, palette.primaryAlt]}
                        style={{ width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Ionicons name={voice === 'listening' ? 'checkmark' : voice === 'thinking' ? 'hourglass' : 'mic'} size={42} color="#fff" />
                      </LinearGradient>
                    </Pressable>
                    <Txt v="title" center>
                      {voice === 'listening' ? t('tapWhenDone') : voice === 'thinking' ? t('thinking') : t('tapToSpeak')}
                    </Txt>
                    <Txt v="caption" muted center>
                      {transcript ? `“${transcript}”` : voice === 'listening' ? t('listening') : t('voiceExample')}
                    </Txt>
                  </View>
                  {voice === 'idle' ? (
                    <Row gap={8} justify="center">
                      <Chip label="اردو" active={voiceLang === 'ur'} onPress={() => setVoiceLang('ur')} />
                      <Chip label="English" active={voiceLang === 'en'} onPress={() => setVoiceLang('en')} />
                    </Row>
                  ) : null}
                  <Pressable onPress={() => router.push('/voice')} style={{ alignSelf: 'center' }}>
                    <Row gap={6}>
                      <Ionicons name="sparkles" size={14} color={hasKey ? palette.income : palette.extra} />
                      <Txt v="caption" color={hasKey ? palette.income : palette.extra}>
                        {hasKey ? t('aiOn') : t('aiOff')}
                      </Txt>
                    </Row>
                  </Pressable>
                </>
              )}
              {voiceMsg ? (
                <Txt v="caption" color={palette.warning} center>
                  {voiceMsg}
                </Txt>
              ) : null}
            </LinearGradient>
          ) : null}

          {!showManual ? <Button title={t('typeInstead')} kind="ghost" icon="create-outline" onPress={() => setShowManual(true)} /> : null}

          {showManual ? (
            <>
          <Segmented
            options={[
              { value: 'expense' as TxType, label: t('expense') },
              { value: 'income' as TxType, label: t('income') },
            ]}
            value={type}
            onChange={(v) => {
              setType(v);
              setCategoryId(null);
            }}
          />

          {/* amount */}
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Txt v="caption" muted center>
              {t('amount')}
            </Txt>
            <Field
              big
              value={amountText}
              onChangeText={(s) => {
                setAmountText(s.replace(/[^0-9.,kKlL ]/g, ''));
                setError(null);
              }}
              placeholder="0"
              keyboardType="decimal-pad"
              autoFocus={!params.voice && !editId}
              style={{ color: accent, minWidth: 220, backgroundColor: 'transparent' }}
            />
            {parseAmountInput(amountText) ? (
              <Txt v="caption" num muted center>
                {fmt(parseAmountInput(amountText)!)}
              </Txt>
            ) : null}
            {error ? (
              <Txt v="caption" color={palette.expense} center>
                {error}
              </Txt>
            ) : null}
          </View>

          {/* categories */}
          <View style={{ gap: 10 }}>
            <Txt v="caption" muted>
              {t('category')}
            </Txt>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 10 }}>
              {visibleCats.map((c) => {
                const active = c.id === categoryId;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setCategoryId(c.id);
                    }}
                    style={{
                      width: '22.5%',
                      alignItems: 'center',
                      gap: 6,
                      paddingVertical: 10,
                      borderRadius: 18,
                      backgroundColor: active ? c.color + '22' : palette.surface,
                      borderWidth: 1.5,
                      borderColor: active ? c.color : palette.border,
                    }}
                  >
                    <IconBubble name={c.icon as IconName} color={c.color} size={34} />
                    <Txt v="label" center lines={1} color={active ? c.color : palette.textMuted} bold={active}>
                      {catName(c)}
                    </Txt>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => router.push({ pathname: '/categories', params: { new: type } })}
                style={{ width: '22.5%', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: palette.border }}
              >
                <Ionicons name="add" size={26} color={palette.textMuted} />
              </Pressable>
            </View>
          </View>

          {!showMore ? <Button title={t('moreOptions')} kind="ghost" small icon="chevron-down" onPress={() => setShowMore(true)} /> : null}
          {showMore ? (
            <>
          <Field label={t('note')} value={note} onChangeText={setNote} placeholder={t('notePlaceholder')} />

          {/* date */}
          <View style={{ gap: 8 }}>
            <Txt v="caption" muted>
              {t('date')}
            </Txt>
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              <Chip label={t('today')} active={isSameDay(date, today)} onPress={() => setDate(Date.now())} />
              <Chip label={t('yesterday')} active={isSameDay(date, today - DAY_MS)} onPress={() => setDate(startOfDay(today - DAY_MS) + 12 * 3600_000)} />
              <Row gap={4} style={{ backgroundColor: palette.surface2, borderRadius: 999, paddingHorizontal: 6 }}>
                <Pressable hitSlop={8} onPress={() => setDate((d) => d - DAY_MS)} style={{ padding: 6 }}>
                  <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={16} color={palette.text} />
                </Pressable>
                <Txt v="caption" num>
                  {formatDate(date, settings.lang)}
                </Txt>
                <Pressable hitSlop={8} disabled={date + DAY_MS > Date.now()} onPress={() => setDate((d) => Math.min(Date.now(), d + DAY_MS))} style={{ padding: 6, opacity: date + DAY_MS > Date.now() ? 0.3 : 1 }}>
                  <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={16} color={palette.text} />
                </Pressable>
              </Row>
            </Row>
          </View>

          {/* extra */}
          <Card style={{ borderColor: isExtra ? palette.extra : palette.border }}>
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
              <Switch value={isExtra} onValueChange={setIsExtra} trackColor={{ true: palette.extra, false: palette.surface2 }} thumbColor="#fff" />
            </Row>
          </Card>

            </>
          ) : null}

          <Button title={t('save')} icon="checkmark" onPress={save} />
            </>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
