import { PermissionsAndroid, Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getMessages, isSmsAvailable, type RawSms } from '@modules/sms-reader';
import { parseBankSms, detectBankSenders, counterpartyKey, type SenderCandidate } from '@/lib/smsParser';
import { categoryForSmsKind } from '@/lib/categories';
import { addTransaction, listCategories, listExtraRules, listSenders, getSetting, setSetting } from '@/db/repo';
import { DAY_MS } from '@/lib/dates';

export type SmsPermission = 'granted' | 'denied' | 'unavailable';

export async function requestSmsPermission(): Promise<SmsPermission> {
  if (Platform.OS !== 'android' || !isSmsAvailable) return 'unavailable';
  const res = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.READ_SMS,
    PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
  ]);
  return res[PermissionsAndroid.PERMISSIONS.READ_SMS] === PermissionsAndroid.RESULTS.GRANTED ? 'granted' : 'denied';
}

export async function hasSmsPermission(): Promise<boolean> {
  if (Platform.OS !== 'android' || !isSmsAvailable) return false;
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
}

/** Scans the last ~6 months of inbox (on device) and returns bank-like senders. */
export async function scanSenders(days = 185): Promise<SenderCandidate[]> {
  const msgs = await getMessages(Date.now() - days * DAY_MS, 8000, []);
  return detectBankSenders(msgs);
}

function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** Stable id so the same SMS read from the inbox and from the live listener is stored once. */
function smsKey(sms: RawSms): string {
  const day = Math.floor(sms.date / DAY_MS);
  return `${sms.address}|${day}|${hash(sms.body)}`;
}

type Ctx = {
  catIdByKey: Map<string, number>;
  extraKeys: Set<string>;
};

async function loadCtx(db: SQLiteDatabase): Promise<Ctx> {
  const cats = await listCategories(db);
  const rules = await listExtraRules(db);
  return {
    catIdByKey: new Map(cats.map((c) => [c.key, c.id])),
    extraKeys: new Set(rules.map((r) => r.counterpartyKey)),
  };
}

async function storeOne(db: SQLiteDatabase, sms: RawSms, ctx: Ctx): Promise<boolean> {
  const p = parseBankSms(sms.body);
  if (!p) return false;
  const cpKey = counterpartyKey(p.counterparty);
  const ruleExtra = p.type === 'income' && !!cpKey && ctx.extraKeys.has(cpKey);
  const isExtra = ruleExtra || p.isRemittance;
  const catKey = categoryForSmsKind(p.kind, p.type);
  const id = await addTransaction(db, {
    amount: p.amount,
    type: p.type,
    categoryId: ctx.catIdByKey.get(catKey) ?? null,
    note: p.counterparty,
    date: sms.date,
    source: 'sms',
    isExtra,
    sender: sms.address,
    counterparty: p.counterparty,
    smsId: smsKey(sms),
    raw: sms.body.slice(0, 600),
    balance: p.balance,
    // auto-guessed remittances are shown for a quick confirm
    needsReview: p.isRemittance && !ruleExtra,
  });
  return id !== null;
}

export async function importMessages(db: SQLiteDatabase, messages: RawSms[]): Promise<number> {
  const ctx = await loadCtx(db);
  let n = 0;
  // oldest first, so "latest balance" ends up being the newest message
  const sorted = [...messages].sort((a, b) => a.date - b.date);
  await db.withTransactionAsync(async () => {
    for (const m of sorted) if (await storeOne(db, m, ctx)) n++;
  });
  return n;
}

/** Pulls new messages from the chosen senders since the last sync. */
export async function syncSms(db: SQLiteDatabase, opts: { sinceMs?: number } = {}): Promise<number> {
  if (!(await hasSmsPermission())) return 0;
  const senders = (await listSenders(db)).filter((s) => s.enabled).map((s) => s.address);
  if (!senders.length) return 0;
  const last = Number((await getSetting(db, 'sms_last_sync')) ?? 0);
  // re-read one extra day to cover clock differences; duplicates are ignored by smsId
  const since = opts.sinceMs ?? (last > 0 ? last - DAY_MS : Date.now() - 185 * DAY_MS);
  const msgs = await getMessages(since, 5000, senders);
  const n = await importMessages(db, msgs);
  await setSetting(db, 'sms_last_sync', String(Date.now()));
  return n;
}

/** Handles one live SMS (from the broadcast listener) if it comes from a chosen sender. */
export async function handleLiveSms(db: SQLiteDatabase, sms: RawSms): Promise<boolean> {
  const senders = (await listSenders(db)).filter((s) => s.enabled).map((s) => s.address);
  if (!senders.includes(sms.address)) return false;
  return (await importMessages(db, [sms])) > 0;
}
