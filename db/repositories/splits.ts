import type { SQLiteDatabase } from 'expo-sqlite';

import type { SplitPerson, SplitResult } from '@/types';
import { createId } from '@/utils/id';
import { splitCentsEvenly } from '@/utils/money';

export async function listSplitPeople(
  db: SQLiteDatabase,
  receiptId: string,
): Promise<SplitPerson[]> {
  const rows = await db.getAllAsync<{
    id: string;
    receipt_id: string;
    name: string;
  }>('SELECT * FROM split_people WHERE receipt_id = ? ORDER BY name ASC', [
    receiptId,
  ]);

  return rows.map((row) => ({
    id: row.id,
    receiptId: row.receipt_id,
    name: row.name,
  }));
}

export async function addSplitPerson(
  db: SQLiteDatabase,
  receiptId: string,
  name: string,
): Promise<SplitPerson> {
  const person: SplitPerson = {
    id: createId('person'),
    receiptId,
    name: name.trim(),
  };
  await db.runAsync(
    'INSERT INTO split_people (id, receipt_id, name) VALUES (?, ?, ?)',
    [person.id, person.receiptId, person.name],
  );
  return person;
}

export async function removeSplitPerson(
  db: SQLiteDatabase,
  personId: string,
): Promise<void> {
  await db.withTransactionAsync(async () => {
    // Person-only rows disappear → item falls back to "shared" on next load.
    // Shared rows for this person are removed; remaining shared rows still mark the item as shared.
    await db.runAsync('DELETE FROM split_allocations WHERE person_id = ?', [personId]);
    await db.runAsync('DELETE FROM split_people WHERE id = ?', [personId]);
  });
}

/**
 * Rebuild UI assignment map from persisted split_allocations.
 * - shared items have one row per person (allocation_type = 'shared')
 * - person items have a single row (allocation_type = 'person')
 * - missing / invalid allocations default to 'shared'
 */
export async function getSplitAssignments(
  db: SQLiteDatabase,
  receiptId: string,
  itemIds: string[],
  personIds: string[],
): Promise<Record<string, 'shared' | string>> {
  const personSet = new Set(personIds);
  const assignments: Record<string, 'shared' | string> = {};

  for (const itemId of itemIds) {
    assignments[itemId] = 'shared';
  }

  if (itemIds.length === 0) {
    return assignments;
  }

  const rows = await db.getAllAsync<{
    receipt_item_id: string;
    person_id: string | null;
    allocation_type: 'person' | 'shared';
  }>(
    `SELECT sa.receipt_item_id, sa.person_id, sa.allocation_type
     FROM split_allocations sa
     INNER JOIN receipt_items ri ON ri.id = sa.receipt_item_id
     WHERE ri.receipt_id = ?`,
    [receiptId],
  );

  const byItem = new Map<
    string,
    Array<{ person_id: string | null; allocation_type: 'person' | 'shared' }>
  >();

  for (const row of rows) {
    const list = byItem.get(row.receipt_item_id) ?? [];
    list.push({
      person_id: row.person_id,
      allocation_type: row.allocation_type,
    });
    byItem.set(row.receipt_item_id, list);
  }

  for (const itemId of itemIds) {
    const allocs = byItem.get(itemId);
    if (!allocs || allocs.length === 0) {
      assignments[itemId] = 'shared';
      continue;
    }

    if (allocs.some((a) => a.allocation_type === 'shared')) {
      assignments[itemId] = 'shared';
      continue;
    }

    const personAllocs = allocs.filter(
      (a) =>
        a.allocation_type === 'person' &&
        a.person_id != null &&
        personSet.has(a.person_id),
    );

    if (personAllocs.length === 1 && personAllocs[0].person_id) {
      assignments[itemId] = personAllocs[0].person_id;
    } else {
      // Ambiguous rows or deleted person → safe fallback
      assignments[itemId] = 'shared';
    }
  }

  return assignments;
}

/**
 * Persisted per-person totals for a receipt (kuruş).
 * Returns empty when no split has been saved yet.
 */
export async function getPersistedSplitTotals(
  db: SQLiteDatabase,
  receiptId: string,
): Promise<SplitResult[]> {
  const people = await listSplitPeople(db, receiptId);
  if (people.length === 0) return [];

  const rows = await db.getAllAsync<{
    person_id: string;
    total_cents: number;
  }>(
    `SELECT sa.person_id as person_id,
            SUM(sa.amount_cents) as total_cents
     FROM split_allocations sa
     INNER JOIN receipt_items ri ON ri.id = sa.receipt_item_id
     WHERE ri.receipt_id = ?
       AND sa.person_id IS NOT NULL
     GROUP BY sa.person_id`,
    [receiptId],
  );

  if (rows.length === 0) return [];

  const byPerson = new Map(rows.map((row) => [row.person_id, row.total_cents]));

  return people.map((person) => ({
    personId: person.id,
    name: person.name,
    amountCents: byPerson.get(person.id) ?? 0,
  }));
}

/**
 * Pure calculation used by UI.
 * Shared items split evenly in kuruş; remainder goes to earlier people.
 */
export function calculateSplitTotals(
  items: Array<{ id: string; totalPriceCents: number }>,
  people: Array<{ id: string; name: string }>,
  assignments: Record<string, 'shared' | string>,
): SplitResult[] {
  const totals = new Map<string, number>(people.map((p) => [p.id, 0]));

  for (const item of items) {
    const assignment = assignments[item.id] ?? 'shared';
    if (assignment === 'shared') {
      const shares = splitCentsEvenly(item.totalPriceCents, people.length);
      people.forEach((person, index) => {
        totals.set(person.id, (totals.get(person.id) ?? 0) + shares[index]);
      });
    } else if (totals.has(assignment)) {
      totals.set(assignment, (totals.get(assignment) ?? 0) + item.totalPriceCents);
    }
  }

  return people.map((person) => ({
    personId: person.id,
    name: person.name,
    amountCents: totals.get(person.id) ?? 0,
  }));
}

export async function persistSplitCalculation(
  db: SQLiteDatabase,
  receiptId: string,
  items: Array<{ id: string; totalPriceCents: number }>,
  people: Array<{ id: string; name: string }>,
  assignments: Record<string, 'shared' | string>,
): Promise<SplitResult[]> {
  const results = calculateSplitTotals(items, people, assignments);

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `DELETE FROM split_allocations
       WHERE receipt_item_id IN (
         SELECT id FROM receipt_items WHERE receipt_id = ?
       )`,
      [receiptId],
    );

    for (const item of items) {
      const assignment = assignments[item.id] ?? 'shared';
      if (assignment === 'shared') {
        const shares = splitCentsEvenly(item.totalPriceCents, people.length);
        for (let i = 0; i < people.length; i += 1) {
          await db.runAsync(
            `INSERT INTO split_allocations
             (id, receipt_item_id, person_id, allocation_type, amount_cents)
             VALUES (?, ?, ?, ?, ?)`,
            [createId('alloc'), item.id, people[i].id, 'shared', shares[i]],
          );
        }
      } else {
        await db.runAsync(
          `INSERT INTO split_allocations
           (id, receipt_item_id, person_id, allocation_type, amount_cents)
           VALUES (?, ?, ?, ?, ?)`,
          [createId('alloc'), item.id, assignment, 'person', item.totalPriceCents],
        );
      }
    }
  });

  return results;
}
