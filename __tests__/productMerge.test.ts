import {
  getProductHistory,
  getProductStats,
} from '@/db/repositories/memory';
import {
  mergeProducts,
  splitReceiptItemFromProduct,
} from '@/db/repositories/products';

import { MemorySqlite } from './helpers/memorySqlite';

function seedTwoProducts(db: MemorySqlite) {
  db.seedProduct({
    id: 'prod_a',
    normalized_name: 'sutas sut 1l',
    display_name: 'Sütaş Süt 1L',
  });
  db.seedProduct({
    id: 'prod_b',
    normalized_name: 'sutas tam yagli sut 1l',
    display_name: 'Sutas Tam Yagli Sut 1 LT',
  });

  db.seedReceipt({
    id: 'rcpt_1',
    merchant: 'Migros',
    purchase_date: '2026-08-01',
    created_at: '2026-08-01T10:00:00.000Z',
  });
  db.seedReceipt({
    id: 'rcpt_2',
    merchant: 'A101',
    purchase_date: '2026-08-10',
    created_at: '2026-08-10T10:00:00.000Z',
  });
  db.seedReceipt({
    id: 'rcpt_3',
    merchant: 'BİM',
    purchase_date: '2026-08-20',
    created_at: '2026-08-20T10:00:00.000Z',
  });

  db.seedItem({
    id: 'item_a1',
    receipt_id: 'rcpt_1',
    product_id: 'prod_a',
    raw_name: 'SUTAS SUT 1LT',
    quantity: 1,
    unit_price_cents: 4000,
    total_price_cents: 4000,
  });
  db.seedItem({
    id: 'item_b1',
    receipt_id: 'rcpt_2',
    product_id: 'prod_b',
    raw_name: 'SUTAS TAM YAGLI SUT 1 LT',
    quantity: 1,
    unit_price_cents: 4500,
    total_price_cents: 4500,
  });
  db.seedItem({
    id: 'item_b2',
    receipt_id: 'rcpt_3',
    product_id: 'prod_b',
    raw_name: 'SUTAS TAM Y SUT',
    quantity: 2,
    unit_price_cents: 4800,
    total_price_cents: 9600,
  });

  db.aliases.push({
    id: 'alias_a',
    product_id: 'prod_a',
    alias_normalized: 'sutas sut 1l',
    source: 'auto',
    confidence: 1,
    created_at: '2026-01-01T00:00:00.000Z',
  });
  db.aliases.push({
    id: 'alias_b',
    product_id: 'prod_b',
    alias_normalized: 'sutas tam yagli sut 1l',
    source: 'auto',
    confidence: 1,
    created_at: '2026-01-01T00:00:00.000Z',
  });
}

describe('mergeProducts', () => {
  it('moves receipt_items, keeps history, deletes source, recomputes stats', async () => {
    const mem = new MemorySqlite();
    seedTwoProducts(mem);
    const db = mem.asDb();

    await mergeProducts(db, 'prod_a', 'prod_b');

    expect(mem.products.has('prod_b')).toBe(false);
    expect(mem.products.has('prod_a')).toBe(true);
    expect(mem.items.every((i) => i.product_id === 'prod_a')).toBe(true);
    expect(mem.items).toHaveLength(3);

    // Receipt links preserved
    expect(mem.items.map((i) => i.receipt_id).sort()).toEqual([
      'rcpt_1',
      'rcpt_2',
      'rcpt_3',
    ]);

    const stats = await getProductStats(db, 'prod_a');
    expect(stats).not.toBeNull();
    expect(stats!.purchaseCount).toBe(3);
    expect(stats!.minPriceCents).toBe(4000);
    expect(stats!.maxPriceCents).toBe(4800);
    expect(stats!.avgPriceCents).toBe(Math.round((4000 + 4500 + 4800) / 3));

    const history = await getProductHistory(db, 'prod_a');
    expect(history).toHaveLength(3);
    expect(history.map((h) => h.receiptId).sort()).toEqual([
      'rcpt_1',
      'rcpt_2',
      'rcpt_3',
    ]);

    // Alias of merged product retained under survivor
    expect(
      mem.aliases.some(
        (a) =>
          a.product_id === 'prod_a' &&
          a.alias_normalized === 'sutas tam yagli sut 1l',
      ),
    ).toBe(true);

    expect(mem.corrections.some((c) => c.correction_type === 'merge')).toBe(true);
  });

  it('survives a second “reload” view of the same in-memory db (restart stand-in)', async () => {
    const mem = new MemorySqlite();
    seedTwoProducts(mem);
    const db = mem.asDb();
    await mergeProducts(db, 'prod_a', 'prod_b');

    // Simulate app restart by reading again from the same persisted store.
    const statsAgain = await getProductStats(db, 'prod_a');
    expect(statsAgain?.purchaseCount).toBe(3);
    expect(mem.products.has('prod_b')).toBe(false);
  });
});

describe('splitReceiptItemFromProduct', () => {
  it('moves one item onto a new product and leaves the rest', async () => {
    const mem = new MemorySqlite();
    seedTwoProducts(mem);
    // Put all items under prod_a first (false merge situation)
    for (const item of mem.items) item.product_id = 'prod_a';
    mem.products.delete('prod_b');
    const db = mem.asDb();

    const { newProductId, previousProductId } = await splitReceiptItemFromProduct(
      db,
      'item_b1',
    );

    expect(previousProductId).toBe('prod_a');
    expect(newProductId).not.toBe('prod_a');
    expect(mem.products.has(newProductId)).toBe(true);

    const moved = mem.items.find((i) => i.id === 'item_b1');
    expect(moved?.product_id).toBe(newProductId);
    expect(mem.items.filter((i) => i.product_id === 'prod_a')).toHaveLength(2);

    const survivorStats = await getProductStats(db, 'prod_a');
    const splitStats = await getProductStats(db, newProductId);
    expect(survivorStats?.purchaseCount).toBe(2);
    expect(splitStats?.purchaseCount).toBe(1);
    expect(mem.corrections.some((c) => c.correction_type === 'split')).toBe(true);
  });
});
