import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/state/app';
import { Txt, type IconName } from '@/components/ui';
import type { StringKey } from '@/i18n/strings';

const TABS: { name: string; icon: IconName; iconActive: IconName; label: StringKey }[] = [
  { name: 'index', icon: 'home-outline', iconActive: 'home', label: 'tabHome' },
  { name: 'activity', icon: 'receipt-outline', iconActive: 'receipt', label: 'tabActivity' },
  { name: 'insights', icon: 'pie-chart-outline', iconActive: 'pie-chart', label: 'tabInsights' },
  { name: 'settings', icon: 'settings-outline', iconActive: 'settings', label: 'tabSettings' },
];

function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { palette, t, isRTL } = useApp();
  const insets = useSafeAreaInsets();
  const items = TABS.map((tab) => {
    const index = state.routes.findIndex((r) => r.name === tab.name);
    const focused = state.index === index;
    return (
      <Pressable
        key={tab.name}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          const route = state.routes[index];
          if (route && !focused) navigateToTab(route.key);
        }}
        style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 6 }}
      >
        <Ionicons name={focused ? tab.iconActive : tab.icon} size={22} color={focused ? palette.primary : palette.textMuted} />
        <Txt v="label" center color={focused ? palette.primary : palette.textMuted} bold={focused} style={isRTL ? { lineHeight: 20 } : undefined}>
          {t(tab.label)}
        </Txt>
      </Pressable>
    );
  });

  const fab = (
    <View key="fab" style={{ width: 72, alignItems: 'center' }}>
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          router.push('/add');
        }}
        style={({ pressed }) => ({ marginTop: -30, transform: [{ scale: pressed ? 0.94 : 1 }] })}
      >
        <LinearGradient
          colors={[palette.primary, palette.primaryAlt]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width: 62,
            height: 62,
            borderRadius: 22,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 4,
            borderColor: palette.bg,
            elevation: 8,
            shadowColor: palette.primary,
            shadowOpacity: 0.4,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
          }}
        >
          <Ionicons name="add" size={32} color="#fff" />
        </LinearGradient>
      </Pressable>
    </View>
  );

  const row = [items[0], items[1], fab, items[2], items[3]];
  return (
    <View
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: Math.max(insets.bottom, 10),
        backgroundColor: palette.surface,
        borderRadius: 26,
        borderWidth: 1,
        borderColor: palette.border,
        flexDirection: isRTL ? 'row-reverse' : 'row',
        alignItems: 'center',
        paddingHorizontal: 6,
        paddingVertical: 6,
        elevation: 12,
        shadowColor: '#000',
        shadowOpacity: 0.25,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
      }}
    >
      {row}
    </View>
  );
}

export default function TabsLayout() {
  const { palette } = useApp();
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: palette.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="activity" />
      <Tabs.Screen name="insights" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
