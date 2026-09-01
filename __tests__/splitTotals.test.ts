import { calculateSplitTotals } from '@/db/repositories/splits';

describe('calculateSplitTotals', () => {
  const people = [
    { id: 'p1', name: 'Ali' },
    { id: 'p2', name: 'Ayşe' },
  ];

  it('splits shared items evenly with remainder to earlier people', () => {
    const results = calculateSplitTotals(
      [{ id: 'i1', totalPriceCents: 101 }],
      people,
      { i1: 'shared' },
    );

    expect(results).toEqual([
      { personId: 'p1', name: 'Ali', amountCents: 51 },
      { personId: 'p2', name: 'Ayşe', amountCents: 50 },
    ]);
  });

  it('assigns whole item total to a single person', () => {
    const results = calculateSplitTotals(
      [
        { id: 'i1', totalPriceCents: 4490 },
        { id: 'i2', totalPriceCents: 990 },
      ],
      people,
      { i1: 'p1', i2: 'p2' },
    );

    expect(results).toEqual([
      { personId: 'p1', name: 'Ali', amountCents: 4490 },
      { personId: 'p2', name: 'Ayşe', amountCents: 990 },
    ]);
  });

  it('defaults missing assignments to shared', () => {
    const results = calculateSplitTotals(
      [{ id: 'i1', totalPriceCents: 100 }],
      people,
      {},
    );

    expect(results.map((r) => r.amountCents)).toEqual([50, 50]);
  });
});
