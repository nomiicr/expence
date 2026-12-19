import type { SQLiteDatabase } from 'expo-sqlite';
import { monthKey } from '@/lib/dates';

export type TxType = 'expense' | 'income';
export type TxSource = 'manual' | 'sms' | 'voice';

export type Category = {
  id: number;
  key: string;
  nameEn: string;
  nameUr: string;
  icon: string;
  color: string;
  type: TxType;
  keywords: string[];
  isCustom: boolean;
};

export type Transaction = {
  id: number;
  amount: number;
  type: TxType;
  categoryId: number | null;
  note: string | null;
  date: number;
  source: TxSource;
  isExtra: boolean;
  sender: string | null;
  counterparty: string | null;
  smsId: string | null;
  raw: string | null;
  balance: number | null;
  needsReview: boolean;
  createdAt: number;
};

type CategoryRow = {
  id: number; key: string; name_en: string; name_ur: string; icon: string; color: string;
  type: TxType; keywords: string; is_custom: number;
};

type TxRow = {
  id: number; amount: number; type: TxType; category_id: number | null; note: string | null; date: number;
  source: TxSource; is_extra: number; sender: string | null; counterparty: string | null; sms_id: string | null;
  raw: string | null; balance: number | null; needs_review: number; created_at: number;
};

const toCategory = (r: CategoryRow): Category => ({
  id: r.id,
  key: r.key,
  nameEn: r.name_en,
  nameUr: r.name_ur,
  icon: r.icon,
  color: r.color,
  type: r.type,
  keywords: r.keywords ? r.keywords.split('|').filter(Boolean) : [],
  isCustom: !!r.is_custom,
});

const toTx = (r: TxRow): Transaction => ({
  id: r.id,
  amount: r.amount,
  type: r.type,
  categoryId: r.category_id,
  note: r.note,
  date: r.date,
  source: r.source,
  isExtra: !!r.is_extra,
  sender: r.sender,
  counterparty: r.counterparty,
  smsId: r.sms_id,
  raw: r.raw,
  balance: r.balance,
  needsReview: !!r.needs_review,
  createdAt: r.created_at,
});

/* ---------------- categories ---------------- */

export async function listCategories(db: SQLiteDatabase): Promise<Category[]> {
  const rows = await db.getAllAsync<CategoryRow>('SELECT * FROM categories ORDER BY type DESC, is_custom ASC, id ASC');
  return rows.map(toCategory);
}

export async function addCategory(
  db: SQLiteDatabase,
  c: { nameEn: string; nameUr: string; icon: string; color: string; type: TxType; keywords?: string[] },
): Promise<number> {
  const base = c.nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'custom';
  let key = base;
  for (let i = 2; await db.getFirstAsync('SELECT id FROM categories WHERE key = ?', key); i++) key = `${base}_${i}`;
  const kw = [c.nameEn.toLowerCase(), c.nameUr, ...(c.keywords ?? [])].filter(Boolean);
  const r = await db.runAsync(
    'INSERT INTO categories (key, name_en, name_ur, icon, color, type, keywords, is_custom) VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
    key, c.nameEn, c.nameUr || c.nameEn, c.icon, c.color, c.type, [...new Set(kw)].join('|'),
  );
  return r.lastInsertRowId;
}

export async function updateCategory(
  db: SQLiteDatabase,
  id: number,
  c: { nameEn: string; nameUr: string; icon: string; color: string; keywords: string[] },
) {
  await db.runAsync(
    'UPDATE categories SET name_en = ?, name_ur = ?, icon = ?, color = ?, keywords = ? WHERE id = ?',
    c.nameEn, c.nameUr, c.icon, c.color, c.keywords.join('|'), id,
  );
}

export async function deleteCategory(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM categories WHERE id = ? AND is_custom = 1', id);
}

/** Teach a category a new keyword (used when the user corrects a voice entry). */
export async function addKeyword(db: SQLiteDatabase, categoryId: number, keyword: string) {
  const row = await db.getFirstAsync<{ keywords: string }>('SELECT keywords FROM categories WHERE id = ?', categoryId);
  if (!row) return;
  const list = row.keywords ? row.keywords.split('|') : [];
  const k = keyword.trim().toLowerCase();
  if (!k || list.includes(k)) return;
  list.push(k);
  await db.runAsync('UPDATE categories SET keywords = ? WHERE id = ?', list.join('|'), categoryId);
}

/* ---------------- transactions ---------------- */

export type NewTx = {
  amount: number;
  type: TxType;
  categoryId: number | null;
  note?: string | null;
  date: number;
  source: TxSource;
  isExtra?: boolean;
  sender?: string | null;
  counterparty?: string | null;
  smsId?: string | null;
  raw?: string | null;
  balance?: number | null;
  needsReview?: boolean;
};

export async function addTransaction(db: SQLiteDatabase, t: NewTx): Promise<number | null> {
  const r = await db.runAsync(
    `INSERT OR IGNORE INTO transactions
      (amount, type, category_id, note, date, source, is_extra, sender, counterparty, sms_id, raw, balance, needs_review, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    t.amount, t.type, t.categoryId, t.note ?? null, t.date, t.source, t.isExtra ? 1 : 0,
    t.sender ?? null, t.counterparty ?? null, t.smsId ?? null, t.raw ?? null, t.balance ?? null,
    t.needsReview ? 1 : 0, Date.now(),
  );
  return r.changes > 0 ? r.lastInsertRowId : null;
}

export async function updateTransaction(
  db: SQLiteDatabase,
  id: number,
  patch: Partial<Pick<Transaction, 'amount' | 'type' | 'categoryId' | 'note' | 'date' | 'isExtra' | 'needsReview'>>,
) {
  const sets: string[] = [];
  const vals: (string | number | null)[] = [];
  const map: Record<string, string> = {
    amount: 'amount', type: 'type', categoryId: 'category_id', note: 'note', date: 'date',
    isExtra: 'is_extra', needsReview: 'needs_review',
  };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    sets.push(`${map[k]} = ?`);
    vals.push(typeof v === 'boolean' ? (v ? 1 : 0) : (v as string | number | null));
  }
  if (!sets.length) return;
  vals.push(id);
  await db.runAsync(`UPDATE transactions SET ${sets.join(', ')} WHERE id = ?`, vals);
}

export async function deleteTransaction(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM transactions WHERE id = ?', id);
}

export async function getTransaction(db: SQLiteDatabase, id: number): Promise<Transaction | null> {
  const r = await db.getFirstAsync<TxRow>('SELECT * FROM transactions WHERE id = ?', id);
  return r ? toTx(r) : null;
}

export async function listTransactions(
  db: SQLiteDatabase,
  opts: { from?: number; to?: number; limit?: number } = {},
): Promise<Transaction[]> {
  const where: string[] = [];
  const params: number[] = [];
  if (opts.from !== undefined) { where.push('date >= ?'); params.push(opts.from); }
  if (opts.to !== undefined) { where.push('date <= ?'); params.push(opts.to); }
  const sql = `SELECT * FROM transactions ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ORDER BY date DESC, id DESC ${opts.limit ? 'LIMIT ' + Math.floor(opts.limit) : ''}`;
  const rows = await db.getAllAsync<TxRow>(sql, params);
  return rows.map(toTx);
}

export async function countNeedsReview(db: SQLiteDatabase): Promise<number> {
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM transactions WHERE needs_review = 1');
  return r?.n ?? 0;
}

/** Personal (non-extra) expense totals for a time range. */
export async function sumExpense(db: SQLiteDatabase, from: number, to: number): Promise<number> {
  const r = await db.getFirstAsync<{ s: number | null }>(
    "SELECT SUM(amount) AS s FROM transactions WHERE type = 'expense' AND is_extra = 0 AND date >= ? AND date <= ?",
    from, to,
  );
  return r?.s ?? 0;
}

export async function firstTransactionDate(db: SQLiteDatabase): Promise<number | null> {
  const r = await db.getFirstAsync<{ d: number | null }>('SELECT MIN(date) AS d FROM transactions');
  return r?.d ?? null;
}

/** Latest known account balance per bank sender (from SMS). */
export async function latestBalances(db: SQLiteDatabase): Promise<{ sender: string; balance: number; date: number }[]> {
  return db.getAllAsync<{ sender: string; balance: number; date: number }>(
    `SELECT t.sender AS sender, t.balance AS balance, t.date AS date FROM transactions t
     JOIN (SELECT sender, MAX(date) AS md FROM transactions WHERE balance IS NOT NULL AND sender IS NOT NULL GROUP BY sender) x
       ON x.sender = t.sender AND x.md = t.date
     WHERE t.balance IS NOT NULL
     GROUP BY t.sender`,
  );
}

/* ---------------- budgets ---------------- */

export async function getBudget(db: SQLiteDatabase, month = monthKey()): Promise<number> {
  const r = await db.getFirstAsync<{ amount: number }>(
    "SELECT amount FROM budgets WHERE month = ? UNION ALL SELECT amount FROM budgets WHERE month = 'default' LIMIT 1",
    month,
  );
  return r?.amount ?? 0;
}

export async function setBudget(db: SQLiteDatabase, amount: number, month: string | 'default') {
  await db.runAsync('INSERT INTO budgets (month, amount) VALUES (?, ?) ON CONFLICT(month) DO UPDATE SET amount = excluded.amount', month, amount);
}

/* ---------------- settings ---------------- */

export async function getAllSettings(db: SQLiteDatabase): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<{ key: string; value: string | null }>('SELECT key, value FROM settings');
  const out: Record<string, string> = {};
  for (const r of rows) if (r.value !== null) out[r.key] = r.value;
  return out;
}

export async function getSetting(db: SQLiteDatabase, key: string): Promise<string | null> {
  const r = await db.getFirstAsync<{ value: string | null }>('SELECT value FROM settings WHERE key = ?', key);
  return r?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string | null) {
  if (value === null) await db.runAsync('DELETE FROM settings WHERE key = ?', key);
  else await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value);
}

/* ---------------- sms senders & extra rules ---------------- */

export async function listSenders(db: SQLiteDatabase): Promise<{ address: string; enabled: boolean; label: string | null }[]> {
  const rows = await db.getAllAsync<{ address: string; enabled: number; label: string | null }>('SELECT * FROM sms_senders ORDER BY address');
  return rows.map((r) => ({ ...r, enabled: !!r.enabled }));
}

export async function setSender(db: SQLiteDatabase, address: string, enabled: boolean, label?: string | null) {
  await db.runAsync(
    'INSERT INTO sms_senders (address, enabled, label) VALUES (?, ?, ?) ON CONFLICT(address) DO UPDATE SET enabled = excluded.enabled, label = COALESCE(excluded.label, sms_senders.label)',
    address, enabled ? 1 : 0, label ?? null,
  );
}

export async function listExtraRules(db: SQLiteDatabase): Promise<{ id: number; counterpartyKey: string; label: string | null }[]> {
  const rows = await db.getAllAsync<{ id: number; counterparty_key: string; label: string | null }>('SELECT * FROM extra_rules ORDER BY id');
  return rows.map((r) => ({ id: r.id, counterpartyKey: r.counterparty_key, label: r.label }));
}

export async function addExtraRule(db: SQLiteDatabase, counterpartyKey: string, label: string | null) {
  await db.runAsync('INSERT OR IGNORE INTO extra_rules (counterparty_key, label) VALUES (?, ?)', counterpartyKey, label);
}

export async function deleteExtraRule(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM extra_rules WHERE id = ?', id);
}

export async function wipeAllData(db: SQLiteDatabase) {
  await db.execAsync('DELETE FROM transactions; DELETE FROM budgets; DELETE FROM sms_senders; DELETE FROM extra_rules;');
}
