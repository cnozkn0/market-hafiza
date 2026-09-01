/**
 * Minimal in-memory SQLite stand-in for product merge/split repository tests.
 * Only supports the SQL shapes used by products + memory repositories in these tests.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

type Product = {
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

type ReceiptItem = {
  id: string;
  receipt_id: string;
  product_id: string;
  raw_name: string;
  quantity: number;
  unit_price_cents: number;
  total_price_cents: number;
};

type Receipt = {
  id: string;
  merchant: string;
  purchase_date: string;
  created_at: string;
};

type Alias = {
  id: string;
  product_id: string;
  alias_normalized: string;
  source: string;
  confidence: number | null;
  created_at: string;
};

type Correction = {
  id: string;
  correction_type: string;
  survivor_product_id: string | null;
  retired_product_id: string | null;
  receipt_item_id: string | null;
  from_label: string | null;
  to_label: string | null;
  created_at: string;
};

export class MemorySqlite {
  products = new Map<string, Product>();
  items: ReceiptItem[] = [];
  receipts = new Map<string, Receipt>();
  aliases: Alias[] = [];
  corrections: Correction[] = [];

  asDb(): SQLiteDatabase {
    return this as unknown as SQLiteDatabase;
  }

  async withTransactionAsync(fn: () => Promise<void>): Promise<void> {
    await fn();
  }

  async runAsync(sql: string, params: unknown[] = []): Promise<void> {
    const q = sql.replace(/\s+/g, ' ').trim();

    if (q.startsWith('UPDATE receipt_items SET product_id = ? WHERE id = ?')) {
      const [toId, itemId] = params as string[];
      const item = this.items.find((i) => i.id === itemId);
      if (item) item.product_id = toId;
      return;
    }

    if (q.startsWith('UPDATE receipt_items SET product_id')) {
      const [toId, fromId] = params as string[];
      for (const item of this.items) {
        if (item.product_id === fromId) item.product_id = toId;
      }
      return;
    }

    if (q.startsWith('DELETE FROM product_aliases')) {
      const [sourceId, survivorId] = params as string[];
      const survivorAliases = new Set(
        this.aliases.filter((a) => a.product_id === survivorId).map((a) => a.alias_normalized),
      );
      this.aliases = this.aliases.filter(
        (a) => !(a.product_id === sourceId && survivorAliases.has(a.alias_normalized)),
      );
      return;
    }

    if (q.startsWith('UPDATE product_aliases')) {
      const [toId, fromId] = params as string[];
      for (const a of this.aliases) {
        if (a.product_id === fromId) {
          a.product_id = toId;
          a.source = 'manual';
          a.confidence = 1;
        }
      }
      return;
    }

    if (q.startsWith('INSERT OR IGNORE INTO product_aliases')) {
      const [id, productId, alias, source, confidence, createdAt] = params as [
        string,
        string,
        string,
        string,
        number | null,
        string,
      ];
      if (this.aliases.some((a) => a.alias_normalized === alias)) return;
      this.aliases.push({
        id,
        product_id: productId,
        alias_normalized: alias,
        source,
        confidence,
        created_at: createdAt,
      });
      return;
    }

    if (q.startsWith('INSERT INTO product_corrections')) {
      const correctionType = q.includes("'merge'")
        ? 'merge'
        : q.includes("'split'")
          ? 'split'
          : q.includes("'rename'")
            ? 'rename'
            : 'merge';

      if (correctionType === 'merge') {
        const [id, survivor, retired, fromLabel, toLabel, createdAt] = params as string[];
        this.corrections.push({
          id,
          correction_type: 'merge',
          survivor_product_id: survivor,
          retired_product_id: retired,
          receipt_item_id: null,
          from_label: fromLabel,
          to_label: toLabel,
          created_at: createdAt,
        });
        return;
      }

      if (correctionType === 'rename') {
        const [id, survivor, fromLabel, toLabel, createdAt] = params as string[];
        this.corrections.push({
          id,
          correction_type: 'rename',
          survivor_product_id: survivor,
          retired_product_id: null,
          receipt_item_id: null,
          from_label: fromLabel,
          to_label: toLabel,
          created_at: createdAt,
        });
        return;
      }

      const [id, survivor, retired, receiptItemId, fromLabel, toLabel, createdAt] =
        params as string[];
      this.corrections.push({
        id,
        correction_type: 'split',
        survivor_product_id: survivor,
        retired_product_id: retired,
        receipt_item_id: receiptItemId,
        from_label: fromLabel,
        to_label: toLabel,
        created_at: createdAt,
      });
      return;
    }

    if (q.startsWith('DELETE FROM products WHERE id')) {
      const [id] = params as string[];
      this.products.delete(id);
      return;
    }

    if (q.startsWith('UPDATE products SET display_name')) {
      const [name, id] = params as string[];
      const p = this.products.get(id);
      if (p) p.display_name = name;
      return;
    }

    if (q.startsWith('INSERT INTO products')) {
      const [
        id,
        normalized,
        display,
        brand,
        base,
        sizeValue,
        sizeUnit,
        sizeCanonical,
        sizeKind,
        variant,
        barcode,
        structuredKey,
        createdAt,
      ] = params as (string | number | null)[];
      this.products.set(id as string, {
        id: id as string,
        normalized_name: normalized as string,
        display_name: display as string,
        brand: brand as string | null,
        base_name: base as string | null,
        size_value: sizeValue as number | null,
        size_unit: sizeUnit as string | null,
        size_canonical: sizeCanonical as number | null,
        size_kind: sizeKind as string | null,
        variant: variant as string | null,
        barcode: barcode as string | null,
        structured_key: structuredKey as string | null,
        created_at: createdAt as string,
      });
      return;
    }

    throw new Error(`Unsupported SQL in MemorySqlite: ${q}`);
  }

  async getFirstAsync<T>(sql: string, params: unknown[] = []): Promise<T | null> {
    const q = sql.replace(/\s+/g, ' ').trim();

    if (q.includes('FROM products WHERE id = ?')) {
      const [id] = params as string[];
      const p = this.products.get(id);
      return (p as T) ?? null;
    }

    if (q.includes('FROM receipt_items WHERE id = ?')) {
      const [id] = params as string[];
      const item = this.items.find((i) => i.id === id);
      return (item as T) ?? null;
    }

    if (q.includes('FROM products WHERE normalized_name = ?')) {
      const [normalized] = params as string[];
      for (const p of this.products.values()) {
        if (p.normalized_name === normalized) return { id: p.id } as T;
      }
      return null;
    }

    if (q.includes('COUNT(*) as c FROM receipt_items WHERE product_id')) {
      const [productId] = params as string[];
      const c = this.items.filter((i) => i.product_id === productId).length;
      return { c } as T;
    }

    if (q.includes('FROM product_aliases WHERE alias_normalized')) {
      const [alias] = params as string[];
      const row = this.aliases.find((a) => a.alias_normalized === alias);
      return (row ? { product_id: row.product_id, id: row.id } : null) as T;
    }

    if (q.includes('SELECT id, display_name FROM products WHERE id')) {
      const [id] = params as string[];
      const p = this.products.get(id);
      return (p ? { id: p.id, display_name: p.display_name } : null) as T;
    }

    return null;
  }

  async getAllAsync<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    const q = sql.replace(/\s+/g, ' ').trim();

    if (q.includes('FROM receipt_items ri') && q.includes('unit_price_cents')) {
      const [productId] = params as string[];
      const rows = this.items
        .filter((i) => i.product_id === productId)
        .map((i) => {
          const r = this.receipts.get(i.receipt_id)!;
          return {
            receipt_item_id: i.id,
            receipt_id: i.receipt_id,
            purchase_date: r.purchase_date,
            merchant: r.merchant,
            unit_price_cents: i.unit_price_cents,
            total_price_cents: i.total_price_cents,
            quantity: i.quantity,
            created_at: r.created_at,
          };
        })
        .sort((a, b) => b.purchase_date.localeCompare(a.purchase_date));

      if (q.includes('SELECT ri.unit_price_cents') && !q.includes('receipt_item_id')) {
        return rows.map((r) => ({ unit_price_cents: r.unit_price_cents })) as T[];
      }
      return rows as T[];
    }

    return [];
  }

  seedProduct(partial: Partial<Product> & Pick<Product, 'id' | 'normalized_name' | 'display_name'>) {
    this.products.set(partial.id, {
      brand: null,
      base_name: null,
      size_value: null,
      size_unit: null,
      size_canonical: null,
      size_kind: null,
      variant: null,
      barcode: null,
      structured_key: null,
      created_at: '2026-01-01T00:00:00.000Z',
      ...partial,
    });
  }

  seedReceipt(r: Receipt) {
    this.receipts.set(r.id, r);
  }

  seedItem(item: ReceiptItem) {
    this.items.push(item);
  }
}
