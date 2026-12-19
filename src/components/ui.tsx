import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/state/app';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

const SIZES = { display: 34, h1: 24, h2: 19, title: 16, body: 14, caption: 12, label: 11 } as const;
export type Variant = keyof typeof SIZES;

export const URDU_FONT = 'NotoNastaliqUrdu';

type TxtProps = {
  children: React.ReactNode;
  v?: Variant;
  color?: string;
  muted?: boolean;
  bold?: boolean;
  /** Numbers/amounts: always use the system font and LTR digits. */
  num?: boolean;
  center?: boolean;
  lines?: number;
  style?: StyleProp<TextStyle>;
};

export function Txt({ children, v = 'body', color, muted, bold, num, center, lines, style }: TxtProps) {
  const { palette, isRTL } = useApp();
  const size = SIZES[v];
  const urdu = isRTL && !num;
  const weight: TextStyle['fontWeight'] = bold || v === 'display' || v === 'h1' ? '700' : v === 'h2' || v === 'title' ? '600' : '400';
  return (
    <Text
      numberOfLines={lines}
      style={[
        {
          color: color ?? (muted ? palette.textMuted : palette.text),
          fontSize: urdu ? size * 0.92 : size,
          fontWeight: urdu ? undefined : weight,
          textAlign: center ? 'center' : isRTL ? 'right' : 'left',
          writingDirection: isRTL ? 'rtl' : 'ltr',
        },
        urdu ? { fontFamily: URDU_FONT, lineHeight: size * 1.95 } : num ? { fontVariant: ['tabular-nums'], letterSpacing: v === 'display' ? -0.5 : 0 } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** Horizontal row that mirrors in Urdu (RTL). */
export function Row({ children, style, gap = 8, align = 'center', justify }: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  gap?: number;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
}) {
  const { isRTL } = useApp();
  return (
    <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: align, justifyContent: justify, gap }, style]}>
      {children}
    </View>
  );
}

export function Card({ children, style, onPress, padded = true }: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean;
}) {
  const { palette } = useApp();
  const base: ViewStyle = {
    backgroundColor: palette.surface,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.border,
    padding: padded ? 16 : 0,
  };
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [base, { opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] }, style]}>
        {children}
      </Pressable>
    );
  return <View style={[base, style]}>{children}</View>;
}

export function Screen({ children, scroll = true, padBottom = 120, header }: { children: React.ReactNode; scroll?: boolean; padBottom?: number; header?: React.ReactNode }) {
  const { palette } = useApp();
  return (
    <SafeAreaView edges={header ? ['top', 'bottom'] : ['top']} style={{ flex: 1, backgroundColor: palette.bg }}>
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: padBottom, gap: 14 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{children}</View>
      )}
    </SafeAreaView>
  );
}

/** Header for pushed (non-tab) screens with a back button. */
export function Header({ title, right }: { title: string; right?: React.ReactNode }) {
  const { palette, isRTL } = useApp();
  return (
    <Row justify="space-between" style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
      <Pressable onPress={() => router.back()} hitSlop={12} style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: palette.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.border }}>
        <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={20} color={palette.text} />
      </Pressable>
      <Txt v="title" style={{ flex: 1, marginHorizontal: 12 }} center lines={1}>
        {title}
      </Txt>
      <View style={{ width: 40, alignItems: 'center' }}>{right}</View>
    </Row>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { palette } = useApp();
  return (
    <Row justify="space-between" style={{ marginTop: 6, paddingHorizontal: 2 }}>
      <Txt v="title">{title}</Txt>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <Txt v="caption" color={palette.primary} bold>
            {action}
          </Txt>
        </Pressable>
      ) : null}
    </Row>
  );
}

export function IconBubble({ name, color, size = 40 }: { name: IconName; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2.6, backgroundColor: color + '26', alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={size * 0.5} color={color} />
    </View>
  );
}

export function Button({ title, onPress, icon, kind = 'primary', disabled, style, small }: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  kind?: 'primary' | 'ghost' | 'danger' | 'soft';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const { palette } = useApp();
  const bg = kind === 'primary' ? palette.primary : kind === 'danger' ? palette.danger + '1F' : kind === 'soft' ? palette.primary + '1F' : 'transparent';
  const fg = kind === 'primary' ? palette.onPrimary : kind === 'danger' ? palette.danger : palette.primary;
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderRadius: 16,
          paddingVertical: small ? 9 : 14,
          paddingHorizontal: small ? 14 : 18,
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
          borderWidth: kind === 'ghost' ? 1 : 0,
          borderColor: palette.border,
        },
        style,
      ]}
    >
      <Row gap={8} justify="center">
        {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={fg} /> : null}
        <Txt v={small ? 'caption' : 'title'} color={fg} bold center>
          {title}
        </Txt>
      </Row>
    </Pressable>
  );
}

export function Chip({ label, active, onPress, color, icon }: { label: string; active: boolean; onPress: () => void; color?: string; icon?: IconName }) {
  const { palette } = useApp();
  const c = color ?? palette.primary;
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: active ? c + '26' : palette.surface2,
        borderWidth: 1,
        borderColor: active ? c : 'transparent',
      }}
    >
      <Row gap={6}>
        {icon ? <Ionicons name={icon} size={14} color={active ? c : palette.textMuted} /> : null}
        <Txt v="caption" color={active ? c : palette.textMuted} bold={active}>
          {label}
        </Txt>
      </Row>
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const { palette, isRTL } = useApp();
  return (
    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', backgroundColor: palette.surface2, borderRadius: 14, padding: 4 }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(o.value);
            }}
            style={{ flex: 1, paddingVertical: 9, borderRadius: 11, backgroundColor: active ? palette.surface : 'transparent' }}
          >
            <Txt v="caption" center bold={active} color={active ? palette.text : palette.textMuted}>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field(props: TextInputProps & { label?: string; big?: boolean }) {
  const { palette, isRTL } = useApp();
  const { label, big, style, ...rest } = props;
  return (
    <View style={{ gap: 6 }}>
      {label ? <Txt v="caption" muted>{label}</Txt> : null}
      <TextInput
        placeholderTextColor={palette.textMuted}
        {...rest}
        style={[
          {
            backgroundColor: palette.surface2,
            color: palette.text,
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: big ? 14 : 12,
            fontSize: big ? 30 : 15,
            fontWeight: big ? '700' : '400',
            textAlign: isRTL && !big ? 'right' : big ? 'center' : 'left',
          },
          style,
        ]}
      />
    </View>
  );
}

export function ListItem({ icon, iconColor, title, subtitle, value, onPress, right, danger }: {
  icon: IconName;
  iconColor?: string;
  title: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  right?: React.ReactNode;
  danger?: boolean;
}) {
  const { palette, isRTL } = useApp();
  return (
    <Pressable onPress={onPress} disabled={!onPress && !right} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, paddingVertical: 12 })}>
      <Row gap={12}>
        <IconBubble name={icon} color={danger ? palette.danger : iconColor ?? palette.primary} size={36} />
        <View style={{ flex: 1 }}>
          <Txt v="body" color={danger ? palette.danger : undefined} bold>
            {title}
          </Txt>
          {subtitle ? <Txt v="caption" muted>{subtitle}</Txt> : null}
        </View>
        {value ? <Txt v="caption" muted>{value}</Txt> : null}
        {right}
        {onPress && !right ? <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={palette.textMuted} /> : null}
      </Row>
    </Pressable>
  );
}

export function Divider() {
  const { palette } = useApp();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: palette.border }} />;
}

export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ backgroundColor: color + '24', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
      <Txt v="label" color={color} bold>
        {label}
      </Txt>
    </View>
  );
}

export function Empty({ icon, title, body }: { icon: IconName; title: string; body?: string }) {
  const { palette } = useApp();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28, gap: 8 }}>
      <IconBubble name={icon} color={palette.primary} size={56} />
      <Txt v="title" center>
        {title}
      </Txt>
      {body ? (
        <Txt v="caption" muted center style={{ maxWidth: 280 }}>
          {body}
        </Txt>
      ) : null}
    </View>
  );
}
