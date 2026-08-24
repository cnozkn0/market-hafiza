import type { SQLiteDatabase } from 'expo-sqlite';

export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');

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
