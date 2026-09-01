import type { SQLiteDatabase } from 'expo-sqlite';

import {
  parseProductAttributes,
  structuredMatchKey,
} from '@/utils/productMatching';

type Migration = {
  version: number;
  name: string;
  up: (db: SQLiteDatabase) => Promise<void>;
};

/**
 * Ordered schema migrations.
 * Add Migration V2+ here as new entries with the next integer version.
 * Never change or reorder already-shipped migrations.
 */
const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    up: migrateV1InitialSchema,
  },
  {
    version: 2,
    name: 'canonical_product_matching',
    up: migrateV2CanonicalProducts,
  },
  {
    version: 3,
    name: 'product_corrections',
    up: migrateV3ProductCorrections,
  },
];

/** Highest migration version shipped with this build. */
export const SCHEMA_VERSION = migrations[migrations.length - 1]?.version ?? 0;

async function migrateV1InitialSchema(db: SQLiteDatabase): Promise<void> {
  // Idempotent: safe on fresh installs and on existing MVP databases (user_version 0).
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS receipts (
      id TEXT PRIMARY KEY NOT NULL,
      merchant TEXT NOT NULL,
      purchase_date TEXT NOT NULL,
      total_amount_cents INTEGER NOT NULL,
      image_uri TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY NOT NULL,
      normalized_name TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS receipt_items (
      id TEXT PRIMARY KEY NOT NULL,
      receipt_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      raw_name TEXT NOT NULL,
      quantity REAL NOT NULL DEFAULT 1,
      unit_price_cents INTEGER NOT NULL,
      total_price_cents INTEGER NOT NULL,
      FOREIGN KEY (receipt_id) REFERENCES receipts(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS split_people (
      id TEXT PRIMARY KEY NOT NULL,
      receipt_id TEXT NOT NULL,
      name TEXT NOT NULL,
      FOREIGN KEY (receipt_id) REFERENCES receipts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS split_allocations (
      id TEXT PRIMARY KEY NOT NULL,
      receipt_item_id TEXT NOT NULL,
      person_id TEXT,
      allocation_type TEXT NOT NULL CHECK (allocation_type IN ('person', 'shared')),
      amount_cents INTEGER NOT NULL,
      FOREIGN KEY (receipt_item_id) REFERENCES receipt_items(id) ON DELETE CASCADE,
      FOREIGN KEY (person_id) REFERENCES split_people(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_receipts_purchase_date ON receipts(purchase_date DESC);
    CREATE INDEX IF NOT EXISTS idx_receipt_items_receipt ON receipt_items(receipt_id);
    CREATE INDEX IF NOT EXISTS idx_receipt_items_product ON receipt_items(product_id);
    CREATE INDEX IF NOT EXISTS idx_products_normalized ON products(normalized_name);
    CREATE INDEX IF NOT EXISTS idx_split_people_receipt ON split_people(receipt_id);
    CREATE INDEX IF NOT EXISTS idx_split_allocations_item ON split_allocations(receipt_item_id);
  `);
}

/**
 * V2: canonical product attributes + aliases for conservative matching.
 * Does NOT merge or rewrite existing receipt_items.product_id values.
 */
async function migrateV2CanonicalProducts(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    ALTER TABLE products ADD COLUMN brand TEXT;
    ALTER TABLE products ADD COLUMN base_name TEXT;
    ALTER TABLE products ADD COLUMN size_value REAL;
    ALTER TABLE products ADD COLUMN size_unit TEXT;
    ALTER TABLE products ADD COLUMN size_canonical REAL;
    ALTER TABLE products ADD COLUMN size_kind TEXT;
    ALTER TABLE products ADD COLUMN variant TEXT;
    ALTER TABLE products ADD COLUMN barcode TEXT;
    ALTER TABLE products ADD COLUMN structured_key TEXT;

    CREATE TABLE IF NOT EXISTS product_aliases (
      id TEXT PRIMARY KEY NOT NULL,
      product_id TEXT NOT NULL,
      alias_normalized TEXT NOT NULL UNIQUE,
      source TEXT NOT NULL DEFAULT 'auto'
        CHECK (source IN ('auto', 'manual', 'ai')),
      confidence REAL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand);
    CREATE INDEX IF NOT EXISTS idx_products_structured_key ON products(structured_key);
    CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
    CREATE INDEX IF NOT EXISTS idx_product_aliases_product ON product_aliases(product_id);
  `);

  // Backfill attributes from existing names without merging rows.
  const rows = await db.getAllAsync<{
    id: string;
    normalized_name: string;
    display_name: string;
  }>('SELECT id, normalized_name, display_name FROM products');

  for (const row of rows) {
    const attrs = parseProductAttributes(row.display_name || row.normalized_name);
    const key = structuredMatchKey(attrs);
    await db.runAsync(
      `UPDATE products SET
         brand = ?,
         base_name = ?,
         size_value = ?,
         size_unit = ?,
         size_canonical = ?,
         size_kind = ?,
         variant = ?,
         barcode = ?,
         structured_key = ?
       WHERE id = ?`,
      [
        attrs.brand,
        attrs.baseName,
        attrs.sizeValue,
        attrs.sizeUnit,
        attrs.sizeCanonical,
        attrs.sizeKind,
        attrs.variant,
        attrs.barcode,
        key,
        row.id,
      ],
    );

    await db.runAsync(
      `INSERT OR IGNORE INTO product_aliases
         (id, product_id, alias_normalized, source, confidence, created_at)
       VALUES (?, ?, ?, 'auto', 1, ?)`,
      [
        `alias_${row.id}`,
        row.id,
        row.normalized_name,
        new Date().toISOString(),
      ],
    );
  }
}

/**
 * V3: local correction log for manual merge / split / rename.
 * Enables future matching learning; no server sync in MVP.
 * retired_product_id is plain TEXT (no FK) so merge can delete the row afterward.
 */
async function migrateV3ProductCorrections(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS product_corrections (
      id TEXT PRIMARY KEY NOT NULL,
      correction_type TEXT NOT NULL
        CHECK (correction_type IN ('merge', 'split', 'rename')),
      survivor_product_id TEXT,
      retired_product_id TEXT,
      receipt_item_id TEXT,
      from_label TEXT,
      to_label TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_product_corrections_type
      ON product_corrections(correction_type);
    CREATE INDEX IF NOT EXISTS idx_product_corrections_created
      ON product_corrections(created_at DESC);
  `);
}

async function getUserVersion(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

async function setUserVersion(db: SQLiteDatabase, version: number): Promise<void> {
  // Integer interpolated intentionally — PRAGMA does not accept bound parameters.
  await db.execAsync(`PRAGMA user_version = ${version}`);
}

/**
 * Apply pending migrations in version order.
 * Each migration runs in a transaction together with its user_version bump,
 * so a failure leaves neither schema changes nor a half-applied version.
 */
export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');

  let current = await getUserVersion(db);

  const pending = migrations
    .filter((migration) => migration.version > current)
    .sort((a, b) => a.version - b.version);

  for (const migration of pending) {
    if (migration.version !== current + 1) {
      throw new Error(
        `Migration gap: database is at v${current}, next migration is v${migration.version}`,
      );
    }

    await db.withTransactionAsync(async () => {
      await migration.up(db);
      await setUserVersion(db, migration.version);
    });

    current = migration.version;
  }

  // Keep FK enforcement on after transactional work.
  await db.execAsync('PRAGMA foreign_keys = ON;');
}
