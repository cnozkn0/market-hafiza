import type { SQLiteDatabase } from 'expo-sqlite';

import type { Product } from '@/types';
import { createId } from '@/utils/id';
import { normalizeProductName, toDisplayName } from '@/utils/normalize';

export async function findOrCreateProduct(
  db: SQLiteDatabase,
  rawName: string,
): Promise<Product> {
  const normalized = normalizeProductName(rawName);
  const existing = await db.getFirstAsync<{
    id: string;
    normalized_name: string;
    display_name: string;
    created_at: string;
  }>('SELECT * FROM products WHERE normalized_name = ?', [normalized]);

  if (existing) {
    return {
      id: existing.id,
      normalizedName: existing.normalized_name,
      displayName: existing.display_name,
      createdAt: existing.created_at,
    };
  }

  const product: Product = {
    id: createId('prod'),
    normalizedName: normalized,
    displayName: toDisplayName(rawName),
    createdAt: new Date().toISOString(),
  };

  await db.runAsync(
    'INSERT INTO products (id, normalized_name, display_name, created_at) VALUES (?, ?, ?, ?)',
    [product.id, product.normalizedName, product.displayName, product.createdAt],
  );

  return product;
}

export async function getProductById(
  db: SQLiteDatabase,
  productId: string,
): Promise<Product | null> {
  const row = await db.getFirstAsync<{
    id: string;
    normalized_name: string;
    display_name: string;
    created_at: string;
  }>('SELECT * FROM products WHERE id = ?', [productId]);

  if (!row) return null;
  return {
    id: row.id,
    normalizedName: row.normalized_name,
    displayName: row.display_name,
    createdAt: row.created_at,
  };
}

export async function deleteOrphanProducts(db: SQLiteDatabase): Promise<void> {
  await db.runAsync(`
    DELETE FROM products
    WHERE id NOT IN (SELECT DISTINCT product_id FROM receipt_items)
  `);
}
