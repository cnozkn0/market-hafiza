import {
  formatMoneyInput,
  parseMoneyInput,
  splitCentsEvenly,
} from '@/utils/money';

describe('parseMoneyInput', () => {
  it('parses Turkish decimal amounts to kuruş', () => {
    expect(parseMoneyInput('44,90')).toBe(4490);
    expect(parseMoneyInput('0,99')).toBe(99);
    expect(parseMoneyInput('1.284,60')).toBe(128460);
  });

  it('accepts dotted decimals and strips currency markers', () => {
    expect(parseMoneyInput('44.90')).toBe(4490);
    expect(parseMoneyInput('₺44,90')).toBe(4490);
    expect(parseMoneyInput('44,90 TL')).toBe(4490);
  });

  it('returns null for empty, invalid, or negative input', () => {
    expect(parseMoneyInput('')).toBeNull();
    expect(parseMoneyInput('  ')).toBeNull();
    expect(parseMoneyInput('abc')).toBeNull();
    expect(parseMoneyInput('-10,00')).toBeNull();
  });
});

describe('formatMoneyInput', () => {
  it('formats kuruş with Turkish grouping and comma decimals', () => {
    expect(formatMoneyInput(4490)).toBe('44,90');
    expect(formatMoneyInput(99)).toBe('0,99');
    expect(formatMoneyInput(128460)).toBe('1.284,60');
  });

  it('round-trips with parseMoneyInput for common amounts', () => {
    for (const cents of [4490, 99, 128460]) {
      expect(parseMoneyInput(formatMoneyInput(cents))).toBe(cents);
    }
  });
});

describe('splitCentsEvenly', () => {
  it('splits 101 kuruş across 2 people as 51 + 50', () => {
    expect(splitCentsEvenly(101, 2)).toEqual([51, 50]);
  });

  it('keeps exact totals and prefers earlier remainders', () => {
    expect(splitCentsEvenly(100, 3)).toEqual([34, 33, 33]);
    expect(splitCentsEvenly(10, 4)).toEqual([3, 3, 2, 2]);
    expect(splitCentsEvenly(0, 3)).toEqual([0, 0, 0]);
  });

  it('returns empty array for non-positive parts', () => {
    expect(splitCentsEvenly(100, 0)).toEqual([]);
    expect(splitCentsEvenly(100, -1)).toEqual([]);
  });
});
