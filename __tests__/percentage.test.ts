import { calcChangePercent } from '@/utils/percentage';

describe('calcChangePercent', () => {
  it('computes percent change from previous price', () => {
    expect(calcChangePercent(11000, 10000)).toBeCloseTo(10);
    expect(calcChangePercent(9000, 10000)).toBeCloseTo(-10);
    expect(calcChangePercent(10000, 10000)).toBeCloseTo(0);
  });

  it('returns null when previous is 0 or nullish', () => {
    expect(calcChangePercent(1000, 0)).toBeNull();
    expect(calcChangePercent(1000, null)).toBeNull();
    expect(calcChangePercent(1000, undefined)).toBeNull();
  });
});
