import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/state/app';
import { Button, Card, Divider, Field, Header, IconBubble, Row, Screen, Segmented, SectionTitle, Txt, type IconName } from '@/components/ui';
import { addCategory, deleteCategory, updateCategory, type Category, type TxType } from '@/db/repo';
import { ALLOWED_ICONS } from '@/lib/gemini';
import { categoryColors } from '@/theme/colors';

type Draft = { id: number | null; type: TxType; nameEn: string; nameUr: string; icon: string; color: string; keywords: string };

const empty = (type: TxType): Draft => ({ id: null, type, nameEn: '', nameUr: '', icon: 'pricetag', color: categoryColors[0], keywords: '' });

export default function CategoriesScreen() {
  const params = useLocalSearchParams<{ new?: TxType }>();
  const { db, palette, t, categories, catName, isRTL, afterChange } = useApp();
  const [draft, setDraft] = useState<Draft | null>(params.new ? empty(params.new === 'income' ? 'income' : 'expense') : null);

  function edit(c: Category) {
    setDraft({ id: c.id, type: c.type, nameEn: c.nameEn, nameUr: c.nameUr, icon: c.icon, color: c.color, keywords: c.keywords.join(', ') });
  }

  async function save() {
    if (!draft || !draft.nameEn.trim()) return;
    const keywords = draft.keywords.split(/[,،]/).map((k) => k.trim().toLowerCase()).filter(Boolean);
    if (draft.id) {
      await updateCategory(db, draft.id, { nameEn: draft.nameEn.trim(), nameUr: draft.nameUr.trim() || draft.nameEn.trim(), icon: draft.icon, color: draft.color, keywords });
    } else {
      await addCategory(db, { nameEn: draft.nameEn.trim(), nameUr: draft.nameUr.trim(), icon: draft.icon, color: draft.color, type: draft.type, keywords });
    }
    setDraft(null);
    await afterChange();
  }

  function remove(c: Category) {
    Alert.alert(t('delete'), catName(c), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          await deleteCategory(db, c.id);
          setDraft(null);
          await afterChange();
        },
      },
    ]);
  }

  const list = (type: TxType) =>
    categories
      .filter((c) => c.type === type)
      .map((c, i, arr) => (
        <View key={c.id}>
          <Pressable onPress={() => edit(c)} style={({ pressed }) => ({ paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}>
            <Row gap={12}>
              <IconBubble name={c.icon as IconName} color={c.color} size={36} />
              <View style={{ flex: 1 }}>
                <Txt v="body" bold>
                  {catName(c)}
                </Txt>
                {c.keywords.length ? (
                  <Txt v="label" muted lines={1}>
                    {c.keywords.slice(0, 6).join(' · ')}
                  </Txt>
                ) : null}
              </View>
              <Ionicons name="create-outline" size={18} color={palette.textMuted} />
            </Row>
          </Pressable>
          {i < arr.length - 1 ? <Divider /> : null}
        </View>
      ));

  return (
    <Screen
      header={<Header title={t('categories')} right={<Pressable onPress={() => setDraft(empty('expense'))} hitSlop={10}><Ionicons name="add-circle" size={28} color={palette.primary} /></Pressable>} />}
      padBottom={40}
    >
      {draft ? (
        <Card style={{ gap: 12, borderColor: palette.primary }}>
          <Txt v="title">{draft.id ? catName(categories.find((c) => c.id === draft.id)) : t('addCategory')}</Txt>
          {!draft.id ? (
            <Segmented
              options={[
                { value: 'expense' as TxType, label: t('expense') },
                { value: 'income' as TxType, label: t('income') },
              ]}
              value={draft.type}
              onChange={(v) => setDraft({ ...draft, type: v })}
            />
          ) : null}
          <Field label={t('nameEnglish')} value={draft.nameEn} onChangeText={(s) => setDraft({ ...draft, nameEn: s })} />
          <Field label={t('nameUrdu')} value={draft.nameUr} onChangeText={(s) => setDraft({ ...draft, nameUr: s })} style={{ textAlign: 'right' }} />
          <Field label={t('keywords')} value={draft.keywords} onChangeText={(s) => setDraft({ ...draft, keywords: s })} placeholder={t('keywordsHint')} />
          <Txt v="caption" muted>
            {t('icon')}
          </Txt>
          <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 8 }}>
            {ALLOWED_ICONS.map((ic) => (
              <Pressable key={ic} onPress={() => setDraft({ ...draft, icon: ic })} style={{ borderRadius: 14, borderWidth: 2, borderColor: draft.icon === ic ? draft.color : 'transparent' }}>
                <IconBubble name={ic as IconName} color={draft.icon === ic ? draft.color : palette.textMuted} size={36} />
              </Pressable>
            ))}
          </View>
          <Txt v="caption" muted>
            {t('color')}
          </Txt>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {categoryColors.map((c) => (
              <Pressable key={c} onPress={() => setDraft({ ...draft, color: c })} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c, borderWidth: 3, borderColor: draft.color === c ? palette.text : 'transparent' }} />
            ))}
          </Row>
          <Row gap={10}>
            <Button title={t('cancel')} kind="ghost" onPress={() => setDraft(null)} style={{ flex: 1 }} />
            <Button title={t('save')} icon="checkmark" onPress={save} disabled={!draft.nameEn.trim()} style={{ flex: 1 }} />
          </Row>
          {draft.id && categories.find((c) => c.id === draft.id)?.isCustom ? (
            <Button title={t('delete')} kind="danger" icon="trash" onPress={() => remove(categories.find((c) => c.id === draft.id)!)} />
          ) : null}
        </Card>
      ) : null}

      <SectionTitle title={t('expenseCats')} />
      <Card style={{ paddingVertical: 4 }}>{list('expense')}</Card>
      <SectionTitle title={t('incomeCats')} />
      <Card style={{ paddingVertical: 4 }}>{list('income')}</Card>
    </Screen>
  );
}
