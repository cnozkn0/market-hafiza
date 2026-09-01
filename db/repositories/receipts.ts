import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  EditableReceiptDraft,
  Receipt,
  ReceiptItemWithProduct,
  ReceiptWithItems,
} from '@/types';
import { createId } from '@/utils/id';
import { deleteOrphanProducts, findOrCreateProduct } from './products';

type ReceiptRow = {
  id: string;
  merchant: string;
  purchase_date: string;
  total_amount_cents: number;
  image_uri: string | null;
  created_at: string;
};

function mapReceipt(row: ReceiptRow): Receipt {
  return {
    id: row.id,
    merchant: row.merchant,
    purchaseDate: row.purchase_date,
    totalAmountCents: row.total_amount_cents,
    imageUri: row.image_uri,
    createdAt: row.created_at,
  };
}

export async function listReceipts(db: SQLiteDatabase): Promise<ReceiptWithItems[]> {
  const rows = await db.getAllAsync<
    ReceiptRow & { item_count: number }
  >(
    `SELECT r.*,
            (SELECT COUNT(*) FROM receipt_items ri WHERE ri.receipt_id = r.id) as item_count
     FROM receipts r
     ORDER BY r.purchase_date DESC, r.created_at DESC`,
  );

  return rows.map((row) => ({
    ...mapReceipt(row),
    items: [],
    itemCount: row.item_count,
  }));
}

export async function getLatestReceipt(
  db: SQLiteDatabase,
): Promise<ReceiptWithItems | null> {
  const row = await db.getFirstAsync<ReceiptRow>(
    `SELECT * FROM receipts
     ORDER BY purchase_date DESC, created_at DESC
     LIMIT 1`,
  );
  if (!row) return null;
  return getReceiptById(db, row.id);
}

export async function getReceiptById(
  db: SQLiteDatabase,
  receiptId: string,
): Promise<ReceiptWithItems | null> {
  const row = await db.getFirstAsync<ReceiptRow>(
    'SELECT * FROM receipts WHERE id = ?',
    [receiptId],
  );
  if (!row) return null;

  const items = await db.getAllAsync<{
    id: string;
    receipt_id: string;
    product_id: string;
    raw_name: string;
    quantity: number;
    unit_price_cents: number;
    total_price_cents: number;
    display_name: string;
  }>(
    `SELECT ri.*, p.display_name
     FROM receipt_items ri
     JOIN products p ON p.id = ri.product_id
     WHERE ri.receipt_id = ?
     ORDER BY ri.raw_name ASC`,
    [receiptId],
  );

  const mapped: ReceiptItemWithProduct[] = items.map((item) => ({
    id: item.id,
    receiptId: item.receipt_id,
    productId: item.product_id,
    rawName: item.raw_name,
    quantity: item.quantity,
    unitPriceCents: item.unit_price_cents,
    totalPriceCents: item.total_price_cents,
    displayName: item.display_name,
  }));

  return {
    ...mapReceipt(row),
    items: mapped,
    itemCount: mapped.length,
  };
}

export async function saveReceiptFromDraft(
  db: SQLiteDatabase,
  draft: EditableReceiptDraft,
): Promise<string> {
  const receiptId = createId('rcpt');
  const createdAt = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO receipts (id, merchant, purchase_date, total_amount_cents, image_uri, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        receiptId,
        draft.merchant.trim() || 'Market',
        draft.purchaseDate,
        draft.totalAmountCents,
        draft.imageUri,
        createdAt,
      ],
    );

    for (const item of draft.items) {
      if (!item.rawName.trim()) continue;
      const product = await findOrCreateProduct(db, item.rawName);
      const quantity = item.quantity > 0 ? item.quantity : 1;
      const totalPriceCents = Math.max(0, Math.round(item.totalPriceCents));
      const unitPriceCents =
        item.unitPriceCents >= 0 && Number.isFinite(item.unitPriceCents)
          ? Math.round(item.unitPriceCents)
          : Math.round(totalPriceCents / quantity);

      await db.runAsync(
        `INSERT INTO receipt_items
         (id, receipt_id, product_id, raw_name, quantity, unit_price_cents, total_price_cents)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          createId('item'),
          receiptId,
          product.id,
          item.rawName.trim(),
          quantity,
          unitPriceCents,
          totalPriceCents,
        ],
      );
    }
  });

  return receiptId;
}

export async function deleteReceipt(
  db: SQLiteDatabase,
  receiptId: string,
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `DELETE FROM split_allocations
       WHERE receipt_item_id IN (
         SELECT id FROM receipt_items WHERE receipt_id = ?
       )`,
      [receiptId],
    );
    await db.runAsync('DELETE FROM split_people WHERE receipt_id = ?', [receiptId]);
    await db.runAsync('DELETE FROM receipt_items WHERE receipt_id = ?', [receiptId]);
    await db.runAsync('DELETE FROM receipts WHERE id = ?', [receiptId]);
    await deleteOrphanProducts(db);
  });
}
