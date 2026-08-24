import type { SQLiteDatabase } from 'expo-sqlite';

import type { InflationSummary } from '@/types';
import { INFLATION_LOOKBACK_DAYS } from '@/constants/config';
import { daysBefore, todayISO } from '@/utils/date';
import { calcChangePercent } from '@/utils/percentage';

export async function getInflationSummary(
  db: SQLiteDatabase,
): Promise<InflationSummary> {
  const lookbackStart = daysBefore(todayISO(), INFLATION_LOOKBACK_DAYS);
  const products = await db.getAllAsync<{ id: string; display_name: string }>(
    'SELECT id, display_name FROM products',
  );

  const movers: Array<{
    productId: string;
    displayName: string;
    changePercent: number;
  }> = [];
  let estimatedImpactCents = 0;
  let impactComparisons = 0;

  for (const product of products) {
    const purchases = await db.getAllAsync<{
      unit_price_cents: number;
      quantity: number;
      purchase_date: string;
    }>(
      `SELECT ri.unit_price_cents, ri.quantity, r.purchase_date
       FROM receipt_items ri
       JOIN receipts r ON r.id = ri.receipt_id
       WHERE ri.product_id = ?
       ORDER BY r.purchase_date ASC, r.created_at ASC`,
      [product.id],
    );

    if (purchases.length < 2) continue;

    const latest = purchases[purchases.length - 1];
    const previous = purchases[purchases.length - 2];
    const change = calcChangePercent(latest.unit_price_cents, previous.unit_price_cents);
    if (change == null) continue;

    movers.push({
      productId: product.id,
      displayName: product.display_name,
      changePercent: Math.round(change * 10) / 10,
    });

    // Impact: recent purchases in lookback window vs earliest comparable older price
    const recentPurchases = purchases.filter((p) => p.purchase_date >= lookbackStart);
    const baselineCandidates = purchases.filter((p) => p.purchase_date < lookbackStart);
    if (recentPurchases.length === 0 || baselineCandidates.length === 0) continue;

    const baselinePrice = baselineCandidates[baselineCandidates.length - 1].unit_price_cents;
    for (const purchase of recentPurchases) {
      const delta = (purchase.unit_price_cents - baselinePrice) * purchase.quantity;
      estimatedImpactCents += delta;
      impactComparisons += 1;
    }
  }

  const overall =
    movers.length === 0
      ? null
      : Math.round(
          (movers.reduce((sum, m) => sum + m.changePercent, 0) / movers.length) * 10,
        ) / 10;

  const topMovers = [...movers]
    .sort((a, b) => b.changePercent - a.changePercent)
    .slice(0, 5);

  return {
    overallChangePercent: overall,
    lookbackLabel: 'Son 3 ay',
    topMovers,
    estimatedImpactCents: impactComparisons > 0 ? estimatedImpactCents : null,
    comparableProductCount: movers.length,
  };
}
