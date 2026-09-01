import type { SQLiteDatabase } from 'expo-sqlite';

import { createId } from '@/utils/id';
import { toCents } from '@/utils/money';
import { daysBefore, todayISO } from '@/utils/date';
import { findOrCreateProduct } from '@/db/repositories/products';

type SeedItem = {
  name: string;
  quantity: number;
  unitPriceTl: number;
};

type SeedReceipt = {
  merchant: string;
  daysAgo: number;
  items: SeedItem[];
};

const DEMO_RECEIPTS: SeedReceipt[] = [
  {
    merchant: 'Migros',
    daysAgo: 0,
    items: [
      { name: 'Sütaş Süt 1L', quantity: 2, unitPriceTl: 44.9 },
      { name: "Yumurta 10'lu", quantity: 1, unitPriceTl: 89.9 },
      { name: 'Mehmet Efendi Türk Kahvesi', quantity: 1, unitPriceTl: 119.9 },
      { name: 'Coca-Cola 1L', quantity: 2, unitPriceTl: 42.5 },
      { name: 'Eti Burçak', quantity: 1, unitPriceTl: 28.5 },
      { name: 'Barilla Spaghetti', quantity: 2, unitPriceTl: 36.9 },
    ],
  },
  {
    merchant: 'CarrefourSA',
    daysAgo: 18,
    items: [
      { name: 'Sütaş Süt 1L', quantity: 1, unitPriceTl: 39.9 },
      { name: "Yumurta 10'lu", quantity: 1, unitPriceTl: 79.9 },
      { name: 'Mehmet Efendi Türk Kahvesi', quantity: 1, unitPriceTl: 109.9 },
      { name: 'Coca-Cola 1L', quantity: 1, unitPriceTl: 39.9 },
      { name: 'Eti Burçak', quantity: 2, unitPriceTl: 26.9 },
    ],
  },
  {
    merchant: 'A101',
    daysAgo: 35,
    items: [
      { name: 'Sütaş Süt 1L', quantity: 2, unitPriceTl: 37.5 },
      { name: "Yumurta 10'lu", quantity: 1, unitPriceTl: 74.5 },
      { name: 'Barilla Spaghetti', quantity: 1, unitPriceTl: 34.9 },
      { name: 'Coca-Cola 1L', quantity: 3, unitPriceTl: 37.5 },
    ],
  },
  {
    merchant: 'Migros',
    daysAgo: 52,
    items: [
      { name: 'Sütaş Süt 1L', quantity: 1, unitPriceTl: 36.9 },
      { name: 'Mehmet Efendi Türk Kahvesi', quantity: 1, unitPriceTl: 99.9 },
      { name: "Yumurta 10'lu", quantity: 1, unitPriceTl: 69.9 },
      { name: 'Eti Burçak', quantity: 1, unitPriceTl: 24.9 },
      { name: 'Barilla Spaghetti', quantity: 2, unitPriceTl: 32.5 },
    ],
  },
  {
    merchant: 'CarrefourSA',
    daysAgo: 78,
    items: [
      { name: 'Sütaş Süt 1L', quantity: 2, unitPriceTl: 34.9 },
      { name: "Yumurta 10'lu", quantity: 1, unitPriceTl: 64.9 },
      { name: 'Mehmet Efendi Türk Kahvesi', quantity: 1, unitPriceTl: 94.9 },
      { name: 'Coca-Cola 1L', quantity: 2, unitPriceTl: 34.9 },
      { name: 'Barilla Spaghetti', quantity: 1, unitPriceTl: 29.9 },
    ],
  },
  {
    merchant: 'A101',
    daysAgo: 105,
    items: [
      { name: 'Sütaş Süt 1L', quantity: 1, unitPriceTl: 32.9 },
      { name: "Yumurta 10'lu", quantity: 2, unitPriceTl: 59.9 },
      { name: 'Eti Burçak', quantity: 1, unitPriceTl: 22.5 },
      { name: 'Coca-Cola 1L', quantity: 1, unitPriceTl: 32.5 },
    ],
  },
  {
    merchant: 'Migros',
    daysAgo: 130,
    items: [
      { name: 'Mehmet Efendi Türk Kahvesi', quantity: 1, unitPriceTl: 89.9 },
      { name: 'Barilla Spaghetti', quantity: 2, unitPriceTl: 27.9 },
      { name: 'Sütaş Süt 1L', quantity: 2, unitPriceTl: 31.5 },
      { name: "Yumurta 10'lu", quantity: 1, unitPriceTl: 54.9 },
    ],
  },
];

export async function seedDemoData(db: SQLiteDatabase): Promise<void> {
  const today = todayISO();
  const createdAt = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const receipt of DEMO_RECEIPTS) {
      const receiptId = createId('rcpt');
      const purchaseDate = daysBefore(today, receipt.daysAgo);
      let totalCents = 0;
      const preparedItems: Array<{
        name: string;
        quantity: number;
        unitCents: number;
        totalCents: number;
      }> = [];

      for (const item of receipt.items) {
        const unitCents = toCents(item.unitPriceTl);
        const lineTotal = unitCents * item.quantity;
        totalCents += lineTotal;
        preparedItems.push({
          name: item.name,
          quantity: item.quantity,
          unitCents,
          totalCents: lineTotal,
        });
      }

      await db.runAsync(
        `INSERT INTO receipts (id, merchant, purchase_date, total_amount_cents, image_uri, created_at)
         VALUES (?, ?, ?, ?, NULL, ?)`,
        [receiptId, receipt.merchant, purchaseDate, totalCents, createdAt],
      );

      for (const item of preparedItems) {
        const product = await findOrCreateProduct(db, item.name);
        await db.runAsync(
          `INSERT INTO receipt_items
           (id, receipt_id, product_id, raw_name, quantity, unit_price_cents, total_price_cents)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            createId('item'),
            receiptId,
            product.id,
            item.name.toLocaleUpperCase('tr-TR'),
            item.quantity,
            item.unitCents,
            item.totalCents,
          ],
        );
      }
    }
  });
}

export async function clearAllData(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM split_allocations;
      DELETE FROM split_people;
      DELETE FROM receipt_items;
      DELETE FROM receipts;
      DELETE FROM product_corrections;
      DELETE FROM product_aliases;
      DELETE FROM products;
    `);
  });
}

export async function hasAnyReceipts(db: SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM receipts',
  );
  return (row?.count ?? 0) > 0;
}
