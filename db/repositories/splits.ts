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
    await db.runAsync('DELETE FROM split_allocations WHERE person_id = ?', [personId]);
    await db.runAsync('DELETE FROM split_people WHERE id = ?', [personId]);
  });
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
