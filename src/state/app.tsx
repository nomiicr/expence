import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, useColorScheme } from 'react-native';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { getLocales } from 'expo-localization';
import { dark, light, type Palette } from '@/theme/colors';
import { translate, type Lang, type StringKey } from '@/i18n/strings';
import { CURRENCIES, formatMoney, formatCompact } from '@/lib/money';
import { getAllSettings, listCategories, setSetting, type Category } from '@/db/repo';
import { checkBudgetAlerts } from '@/lib/notify';
import { syncSms, handleLiveSms } from '@/lib/smsSync';
import { addSmsListener } from '@modules/sms-reader';
import { DEFAULT_MODEL } from '@/lib/gemini';

export type ThemePref = 'system' | 'dark' | 'light';

export type Settings = {
  lang: Lang;
  currency: string;
  theme: ThemePref;
  appLock: boolean;
  geminiModel: string;
};

type Ctx = {
  db: SQLiteDatabase;
  ready: boolean;
  settings: Settings;
  updateSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => Promise<void>;
  palette: Palette;
  t: (key: StringKey, params?: Record<string, string | number>) => string;
  isRTL: boolean;
  fmt: (n: number, opts?: { sign?: boolean; decimals?: boolean }) => string;
  fmtCompact: (n: number) => string;
  categories: Category[];
  catById: Map<number, Category>;
  catName: (c: Category | undefined | null) => string;
  /** Increments whenever data changes; screens reload when it changes. */
  version: number;
  /** Call after any data change: refreshes screens and checks budget alerts. */
  afterChange: () => Promise<void>;
};

const AppCtx = createContext<Ctx | null>(null);

function defaultSettings(): Settings {
  const loc = getLocales()[0];
  const cur = loc?.currencyCode && CURRENCIES.some((c) => c.code === loc.currencyCode) ? loc.currencyCode : 'PKR';
  return {
    lang: loc?.languageCode === 'ur' ? 'ur' : 'en',
    currency: cur,
    theme: 'system',
    appLock: false,
    geminiModel: DEFAULT_MODEL,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const scheme = useColorScheme();
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [ready, setReady] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [version, setVersion] = useState(0);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // load settings once
  useEffect(() => {
    (async () => {
      const raw = await getAllSettings(db);
      const d = defaultSettings();
      setSettings({
        lang: raw.lang === 'ur' || raw.lang === 'en' ? raw.lang : d.lang,
        currency: raw.currency ?? d.currency,
        theme: raw.theme === 'dark' || raw.theme === 'light' || raw.theme === 'system' ? raw.theme : d.theme,
        appLock: raw.appLock === '1',
        geminiModel: raw.geminiModel || d.geminiModel,
      });
      setReady(true);
    })();
  }, [db]);

  // categories follow data version
  useEffect(() => {
    listCategories(db).then(setCategories);
  }, [db, version]);

  const updateSetting = useCallback(
    async <K extends keyof Settings>(key: K, value: Settings[K]) => {
      setSettings((s) => ({ ...s, [key]: value }));
      await setSetting(db, key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
    },
    [db],
  );

  const afterChange = useCallback(async () => {
    setVersion((v) => v + 1);
    const s = settingsRef.current;
    await checkBudgetAlerts(db, s.lang, s.currency);
  }, [db]);

  // SMS: sync on start and whenever the app comes to the foreground; listen while open
  useEffect(() => {
    if (!ready) return;
    let busy = false;
    const run = async () => {
      if (busy) return;
      busy = true;
      try {
        const n = await syncSms(db);
        if (n > 0) await afterChange();
      } catch {
        // SMS is best effort
      } finally {
        busy = false;
      }
    };
    run();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') run();
    });
    const live = addSmsListener(async (sms) => {
      try {
        if (await handleLiveSms(db, sms)) await afterChange();
      } catch {}
    });
    return () => {
      sub.remove();
      live.remove();
    };
  }, [db, ready, afterChange]);

  const value = useMemo<Ctx>(() => {
    const palette = settings.theme === 'system' ? (scheme === 'light' ? light : dark) : settings.theme === 'light' ? light : dark;
    const catById = new Map(categories.map((c) => [c.id, c]));
    return {
      db,
      ready,
      settings,
      updateSetting,
      palette,
      t: (key, params) => translate(settings.lang, key, params),
      isRTL: settings.lang === 'ur',
      fmt: (n, opts) => formatMoney(n, settings.currency, opts),
      fmtCompact: (n) => formatCompact(n, settings.currency),
      categories,
      catById,
      catName: (c) => (c ? (settings.lang === 'ur' ? c.nameUr : c.nameEn) : settings.lang === 'ur' ? 'دیگر' : 'Other'),
      version,
      afterChange,
    };
  }, [db, ready, settings, updateSetting, scheme, categories, version, afterChange]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp must be used inside AppProvider');
  return c;
}

/** Loads data with `loader`, re-running whenever app data changes or `deps` change. */
export function useData<T>(loader: (db: SQLiteDatabase) => Promise<T>, deps: React.DependencyList = []) {
  const { db, version } = useApp();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    loaderRef.current(db)
      .then((d) => alive && setData(d))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, version, ...deps]);

  return { data, loading };
}
