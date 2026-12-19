import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/state/app';
import { Button, Txt } from '@/components/ui';

const RELOCK_AFTER_MS = 60_000;

/** Shows a lock screen when "App lock" is on; unlocks with fingerprint/face or the phone PIN. */
export function LockGate({ children }: { children: React.ReactNode }) {
  const { settings, palette, t } = useApp();
  const [unlocked, setUnlocked] = useState(!settings.appLock);
  const backgroundAt = useRef<number | null>(null);
  const busy = useRef(false);

  const unlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const res = await LocalAuthentication.authenticateAsync({ promptMessage: t('unlock'), disableDeviceFallback: false });
      if (res.success) setUnlocked(true);
    } finally {
      busy.current = false;
    }
  }, [t]);

  useEffect(() => {
    if (!settings.appLock) {
      setUnlocked(true);
      return;
    }
    if (!unlocked) unlock();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') backgroundAt.current = Date.now();
      if (st === 'active' && backgroundAt.current && Date.now() - backgroundAt.current > RELOCK_AFTER_MS) {
        setUnlocked(false);
        unlock();
      }
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.appLock]);

  if (unlocked) return <>{children}</>;
  return (
    <View style={{ flex: 1, backgroundColor: palette.bg, alignItems: 'center', justifyContent: 'center', gap: 18, padding: 24 }}>
      <View style={{ width: 84, height: 84, borderRadius: 28, backgroundColor: palette.primary + '22', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="lock-closed" size={38} color={palette.primary} />
      </View>
      <Txt v="h2" center>
        {t('locked')}
      </Txt>
      <Button title={t('unlock')} icon="finger-print" onPress={unlock} style={{ minWidth: 200 }} />
    </View>
  );
}
