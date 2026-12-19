import type { SQLiteDatabase } from 'expo-sqlite';
import { DEFAULT_CATEGORIES } from '@/lib/categories';

const DATABASE_VERSION = 1;

export async function migrateDbIfNeeded(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version >= DATABASE_VERSION) return;

  if (version === 0) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL UNIQUE,
        name_en TEXT NOT NULL,
        name_ur TEXT NOT NULL,
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('expense','income')),
        keywords TEXT NOT NULL DEFAULT '',
        is_custom INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        amount REAL NOT NULL CHECK (amount > 0),
        type TEXT NOT NULL CHECK (type IN ('expense','income')),
        category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
        note TEXT,
        date INTEGER NOT NULL,
        source TEXT NOT NULL DEFAULT 'manual',
        is_extra INTEGER NOT NULL DEFAULT 0,
        sender TEXT,
        counterparty TEXT,
        sms_id TEXT UNIQUE,
        raw TEXT,
        balance REAL,
        needs_review INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(date);
      CREATE TABLE IF NOT EXISTS budgets (
        month TEXT PRIMARY KEY,
        amount REAL NOT NULL
      );
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
      );
      CREATE TABLE IF NOT EXISTS sms_senders (
        address TEXT PRIMARY KEY,
        enabled INTEGER NOT NULL DEFAULT 1,
        label TEXT
      );
      CREATE TABLE IF NOT EXISTS extra_rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        counterparty_key TEXT NOT NULL UNIQUE,
        label TEXT
      );
    `);

    await db.withTransactionAsync(async () => {
      for (const c of DEFAULT_CATEGORIES) {
        await db.runAsync(
          'INSERT OR IGNORE INTO categories (key, name_en, name_ur, icon, color, type, keywords, is_custom) VALUES (?, ?, ?, ?, ?, ?, ?, 0)',
          c.key, c.nameEn, c.nameUr, c.icon, c.color, c.type, c.keywords.join('|'),
        );
      }
    });
    version = 1;
  }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}
