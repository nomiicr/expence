import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/state/app';
import { Badge, IconBubble, Row, Txt, type IconName } from '@/components/ui';
import { formatTime } from '@/lib/dates';
import type { Transaction } from '@/db/repo';

export function TxRow({ tx }: { tx: Transaction }) {
  const { palette, catById, catName, fmt, t } = useApp();
  const cat = tx.categoryId !== null ? catById.get(tx.categoryId) : undefined;
  const color = tx.isExtra ? palette.extra : cat?.color ?? palette.textMuted;
  const amountColor = tx.isExtra ? palette.extra : tx.type === 'income' ? palette.income : palette.text;
  const title = tx.note?.trim() || catName(cat);
  return (
    <Pressable onPress={() => router.push(`/tx/${tx.id}`)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, paddingVertical: 10 })}>
      <Row gap={12}>
        <IconBubble name={(tx.isExtra ? 'swap-horizontal' : cat?.icon ?? 'pricetag') as IconName} color={color} size={42} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt v="body" bold lines={1}>
            {title}
          </Txt>
          <Row gap={6}>
            <Txt v="caption" muted lines={1}>
              {tx.note?.trim() ? catName(cat) : ''}
              {tx.note?.trim() ? ' · ' : ''}
              {formatTime(tx.date)}
            </Txt>
            {tx.source === 'sms' ? <Ionicons name="chatbox-ellipses-outline" size={12} color={palette.textMuted} /> : null}
            {tx.source === 'voice' ? <Ionicons name="mic-outline" size={12} color={palette.textMuted} /> : null}
          </Row>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 3 }}>
          <Txt v="body" num bold color={amountColor}>
            {tx.type === 'income' ? '+' : '−'}
            {fmt(tx.amount)}
          </Txt>
          {tx.needsReview ? <Badge label={t('review')} color={palette.warning} /> : tx.isExtra ? <Badge label={t('extra')} color={palette.extra} /> : null}
        </View>
      </Row>
    </Pressable>
  );
}
