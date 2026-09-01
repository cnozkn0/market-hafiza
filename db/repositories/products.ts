import type { SQLiteDatabase } from 'expo-sqlite';

import type { Product } from '@/types';
import { createId } from '@/utils/id';
import { toDisplayName } from '@/utils/normalize';
import {
  defaultProductMatcher,
  parseProductAttributes,
  structuredMatchKey,
  type CanonicalProductCandidate,
  type MatchMethod,
  type ProductMatcher,
} from '@/utils/productMatching';

type ProductRow = {
  id: string;
  normalized_name: string;
  display_name: string;
  brand: string | null;
  base_name: string | null;
  size_value: number | null;
  size_unit: string | null;
  size_canonical: number | null;
  size_kind: string | null;
  variant: string | null;
  barcode: string | null;
  structured_key: string | null;
  created_at: string;
};

function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    normalizedName: row.normalized_name,
    displayName: row.display_name,
    brand: row.brand,
    baseName: row.base_name,
    sizeValue: row.size_value,
    sizeUnit: row.size_unit,
    variant: row.variant,
    barcode: row.barcode,
    createdAt: row.created_at,
  };
}

function toCandidate(row: ProductRow): CanonicalProductCandidate {
  const sizeKind =
    row.size_kind === 'volume' ||
    row.size_kind === 'mass' ||
    row.size_kind === 'count'
      ? row.size_kind
      : null;

  return {
    id: row.id,
    normalizedName: row.normalized_name,
    displayName: row.display_name,
    brand: row.brand,
    baseName: row.base_name,
    sizeValue: row.size_value,
    sizeUnit: row.size_unit,
    sizeCanonical: row.size_canonical,
    sizeKind,
    variant: row.variant,
    barcode: row.barcode,
  };
}

async function listProductCandidates(
  db: SQLiteDatabase,
): Promise<CanonicalProductCandidate[]> {
  const rows = await db.getAllAsync<ProductRow>(
    `SELECT id, normalized_name, display_name, brand, base_name,
            size_value, size_unit, size_canonical, size_kind,
            variant, barcode, structured_key, created_at
     FROM products`,
  );
  return rows.map(toCandidate);
}

async function findAliasProductId(
  db: SQLiteDatabase,
  aliasNormalized: string,
): Promise<string | null> {
  const row = await db.getFirstAsync<{ product_id: string }>(
    'SELECT product_id FROM product_aliases WHERE alias_normalized = ?',
    [aliasNormalized],
  );
  return row?.product_id ?? null;
}

async function ensureAlias(
  db: SQLiteDatabase,
  productId: string,
  aliasNormalized: string,
  source: 'auto' | 'manual' | 'ai',
  confidence: number | null,
): Promise<void> {
  await db.runAsync(
    `INSERT OR IGNORE INTO product_aliases
       (id, product_id, alias_normalized, source, confidence, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      createId('alias'),
      productId,
      aliasNormalized,
      source,
      confidence,
      new Date().toISOString(),
    ],
  );
}

/**
 * Resolve raw receipt line → canonical product.
 * Never rewrites other products' ids; creates a new product when confidence is low.
 */
export async function findOrCreateProduct(
  db: SQLiteDatabase,
  rawName: string,
  options?: {
    barcode?: string | null;
    matcher?: ProductMatcher;
  },
): Promise<Product & { matchMethod?: MatchMethod; matchConfidence?: number }> {
  const matcher = options?.matcher ?? defaultProductMatcher;
  const attrs = parseProductAttributes(rawName);
  if (options?.barcode) attrs.barcode = options.barcode;

  const aliasProductId = await findAliasProductId(db, attrs.normalizedName);
  const candidates = await listProductCandidates(db);
  const match = matcher.match(
    { rawName, barcode: attrs.barcode, attrs },
    candidates,
    { aliasProductId },
  );

  if (match.productId) {
    await ensureAlias(
      db,
      match.productId,
      attrs.normalizedName,
      match.method === 'alias' ? 'auto' : 'auto',
      match.confidence,
    );
    const existing = await getProductById(db, match.productId);
    if (existing) {
      return {
        ...existing,
        matchMethod: match.method,
        matchConfidence: match.confidence,
      };
    }
  }

  const key = structuredMatchKey(attrs);
  const product: Product = {
    id: createId('prod'),
    normalizedName: attrs.normalizedName,
    displayName: toDisplayName(rawName),
    brand: attrs.brand,
    baseName: attrs.baseName,
    sizeValue: attrs.sizeValue,
    sizeUnit: attrs.sizeUnit,
    variant: attrs.variant,
    barcode: attrs.barcode,
    createdAt: new Date().toISOString(),
  };

  await db.runAsync(
    `INSERT INTO products (
       id, normalized_name, display_name, brand, base_name,
       size_value, size_unit, size_canonical, size_kind,
       variant, barcode, structured_key, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      product.id,
      product.normalizedName,
      product.displayName,
      product.brand ?? null,
      product.baseName ?? null,
      product.sizeValue ?? null,
      product.sizeUnit ?? null,
      attrs.sizeCanonical,
      attrs.sizeKind,
      product.variant ?? null,
      product.barcode ?? null,
      key,
      product.createdAt,
    ],
  );

  await ensureAlias(db, product.id, attrs.normalizedName, 'auto', 1);

  return {
    ...product,
    matchMethod: 'none',
    matchConfidence: match.confidence,
  };
}

/**
 * Future UI: "Bu ürün aslında şu ürünle aynı".
 * Links a normalized alias to an existing canonical product without deleting rows.
 */
export async function linkProductAlias(
  db: SQLiteDatabase,
  aliasRawName: string,
  targetProductId: string,
): Promise<void> {
  const attrs = parseProductAttributes(aliasRawName);
  const target = await getProductById(db, targetProductId);
  if (!target) {
    throw new Error('Target product not found');
  }

  // Upsert-style: if alias exists, point it at the target.
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM product_aliases WHERE alias_normalized = ?',
    [attrs.normalizedName],
  );

  if (existing) {
    await db.runAsync(
      `UPDATE product_aliases
       SET product_id = ?, source = 'manual', confidence = 1
       WHERE id = ?`,
      [targetProductId, existing.id],
    );
  } else {
    await ensureAlias(db, targetProductId, attrs.normalizedName, 'manual', 1);
  }
}

export async function getProductById(
  db: SQLiteDatabase,
  productId: string,
): Promise<Product | null> {
  const row = await db.getFirstAsync<ProductRow>(
    `SELECT id, normalized_name, display_name, brand, base_name,
            size_value, size_unit, size_canonical, size_kind,
            variant, barcode, structured_key, created_at
     FROM products WHERE id = ?`,
    [productId],
  );

  if (!row) return null;
  return mapProduct(row);
}

export async function deleteOrphanProducts(db: SQLiteDatabase): Promise<void> {
  await db.runAsync(`
    DELETE FROM products
    WHERE id NOT IN (SELECT DISTINCT product_id FROM receipt_items)
  `);
}

export type MergeCandidate = {
  productId: string;
  displayName: string;
  purchaseCount: number;
};

/** Other products the user can merge into (or absorb). */
export async function listMergeCandidates(
  db: SQLiteDatabase,
  excludeProductId: string,
  search?: string,
): Promise<MergeCandidate[]> {
  const products = await db.getAllAsync<{ id: string; display_name: string }>(
    search?.trim()
      ? `SELECT id, display_name FROM products
         WHERE id != ? AND display_name LIKE ?
         ORDER BY display_name COLLATE NOCASE ASC`
      : `SELECT id, display_name FROM products
         WHERE id != ?
         ORDER BY display_name COLLATE NOCASE ASC`,
    search?.trim()
      ? [excludeProductId, `%${search.trim()}%`]
      : [excludeProductId],
  );

  const out: MergeCandidate[] = [];
  for (const p of products) {
    const countRow = await db.getFirstAsync<{ c: number }>(
      'SELECT COUNT(*) as c FROM receipt_items WHERE product_id = ?',
      [p.id],
    );
    const purchaseCount = countRow?.c ?? 0;
    if (purchaseCount === 0) continue;
    out.push({
      productId: p.id,
      displayName: p.display_name,
      purchaseCount,
    });
  }
  return out;
}

/**
 * Merge `sourceProductId` into `survivorProductId`.
 * All receipt_items move to survivor; source product is deleted; aliases retained.
 * No undo — callers must confirm with the user first.
 */
export async function mergeProducts(
  db: SQLiteDatabase,
  survivorProductId: string,
  sourceProductId: string,
): Promise<{ survivorProductId: string }> {
  if (survivorProductId === sourceProductId) {
    throw new Error('Cannot merge a product with itself');
  }

  const survivor = await getProductById(db, survivorProductId);
  const source = await getProductById(db, sourceProductId);
  if (!survivor || !source) {
    throw new Error('Product not found');
  }

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE receipt_items SET product_id = ? WHERE product_id = ?',
      [survivorProductId, sourceProductId],
    );

    // Drop alias rows that would collide with survivor, then reassign the rest.
    await db.runAsync(
      `DELETE FROM product_aliases
       WHERE product_id = ?
         AND alias_normalized IN (
           SELECT alias_normalized FROM product_aliases WHERE product_id = ?
         )`,
      [sourceProductId, survivorProductId],
    );
    await db.runAsync(
      `UPDATE product_aliases
       SET product_id = ?, source = 'manual', confidence = 1
       WHERE product_id = ?`,
      [survivorProductId, sourceProductId],
    );

    await ensureAlias(
      db,
      survivorProductId,
      source.normalizedName,
      'manual',
      1,
    );

    await db.runAsync(
      `INSERT INTO product_corrections
         (id, correction_type, survivor_product_id, retired_product_id,
          receipt_item_id, from_label, to_label, created_at)
       VALUES (?, 'merge', ?, ?, NULL, ?, ?, ?)`,
      [
        createId('corr'),
        survivorProductId,
        sourceProductId,
        source.displayName,
        survivor.displayName,
        new Date().toISOString(),
      ],
    );

    await db.runAsync('DELETE FROM products WHERE id = ?', [sourceProductId]);
  });

  return { survivorProductId };
}

/** Rename canonical display name (local only). */
export async function renameProduct(
  db: SQLiteDatabase,
  productId: string,
  displayName: string,
): Promise<Product> {
  const trimmed = displayName.trim().replace(/\s+/g, ' ');
  if (!trimmed) throw new Error('Display name required');

  const existing = await getProductById(db, productId);
  if (!existing) throw new Error('Product not found');

  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE products SET display_name = ? WHERE id = ?', [
      trimmed,
      productId,
    ]);
    await db.runAsync(
      `INSERT INTO product_corrections
         (id, correction_type, survivor_product_id, retired_product_id,
          receipt_item_id, from_label, to_label, created_at)
       VALUES (?, 'rename', ?, NULL, NULL, ?, ?, ?)`,
      [
        createId('corr'),
        productId,
        existing.displayName,
        trimmed,
        new Date().toISOString(),
      ],
    );
  });

  const updated = await getProductById(db, productId);
  if (!updated) throw new Error('Product not found after rename');
  return updated;
}

/**
 * Split one receipt_item onto a new canonical product.
 * Prepares data for correcting a false merge on a single line.
 */
export async function splitReceiptItemFromProduct(
  db: SQLiteDatabase,
  receiptItemId: string,
): Promise<{ newProductId: string; previousProductId: string }> {
  const item = await db.getFirstAsync<{
    id: string;
    product_id: string;
    raw_name: string;
  }>('SELECT id, product_id, raw_name FROM receipt_items WHERE id = ?', [
    receiptItemId,
  ]);
  if (!item) throw new Error('Receipt item not found');

  const previousProductId = item.product_id;
  const previous = await getProductById(db, previousProductId);
  if (!previous) throw new Error('Product not found');

  // Only split when the product still has other lines (otherwise it's a no-op rename).
  const countRow = await db.getFirstAsync<{ c: number }>(
    'SELECT COUNT(*) as c FROM receipt_items WHERE product_id = ?',
    [previousProductId],
  );
  if ((countRow?.c ?? 0) <= 1) {
    throw new Error('Cannot split the only purchase of a product');
  }

  const attrs = parseProductAttributes(item.raw_name);
  let normalized = attrs.normalizedName;
  const clash = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM products WHERE normalized_name = ?',
    [normalized],
  );
  if (clash) {
    normalized = `${attrs.normalizedName}#${item.id}`;
  }

  const newProductId = createId('prod');
  const createdAt = new Date().toISOString();
  const key = structuredMatchKey({ ...attrs, normalizedName: normalized });

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO products (
         id, normalized_name, display_name, brand, base_name,
         size_value, size_unit, size_canonical, size_kind,
         variant, barcode, structured_key, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newProductId,
        normalized,
        toDisplayName(item.raw_name),
        attrs.brand,
        attrs.baseName,
        attrs.sizeValue,
        attrs.sizeUnit,
        attrs.sizeCanonical,
        attrs.sizeKind,
        attrs.variant,
        attrs.barcode,
        key,
        createdAt,
      ],
    );

    await db.runAsync('UPDATE receipt_items SET product_id = ? WHERE id = ?', [
      newProductId,
      item.id,
    ]);

    // Do not steal the shared alias from the previous product.
    await ensureAlias(db, newProductId, normalized, 'manual', 1);

    await db.runAsync(
      `INSERT INTO product_corrections
         (id, correction_type, survivor_product_id, retired_product_id,
          receipt_item_id, from_label, to_label, created_at)
       VALUES (?, 'split', ?, ?, ?, ?, ?, ?)`,
      [
        createId('corr'),
        newProductId,
        previousProductId,
        item.id,
        previous.displayName,
        toDisplayName(item.raw_name),
        createdAt,
      ],
    );
  });

  return { newProductId, previousProductId };
}
