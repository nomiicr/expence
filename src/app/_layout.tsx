import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { migrateDbIfNeeded } from '@/db/schema';
import { AppProvider, useApp } from '@/state/app';
import { LockGate } from '@/components/LockGate';
import { setupNotificationHandler } from '@/lib/notify';

SplashScreen.preventAutoHideAsync().catch(() => {});
setupNotificationHandler();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ NotoNastaliqUrdu: require('../../assets/fonts/NotoNastaliqUrdu.ttf') });
  if (!fontsLoaded) return null;
  return (
    <SQLiteProvider databaseName="hisaab.db" onInit={migrateDbIfNeeded}>
      <AppProvider>
        <Shell />
      </AppProvider>
    </SQLiteProvider>
  );
}

function Shell() {
  const { palette, ready } = useApp();
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return null;
  return (
    <LockGate>
      <StatusBar style={palette.mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="add" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack>
    </LockGate>
  );
}
