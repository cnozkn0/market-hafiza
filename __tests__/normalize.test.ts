import { normalizeProductName } from '@/utils/normalize';

describe('normalizeProductName', () => {
  it('normalizes Turkish product names deterministically', () => {
    expect(normalizeProductName('SÜTAŞ TAM YAĞLI SÜT 1L')).toBe(
      'sutas tam yagli sut 1l',
    );
  });

  it('is stable across repeated calls and casing variants', () => {
    const a = normalizeProductName('SÜTAŞ TAM YAĞLI SÜT 1L');
    const b = normalizeProductName('sütaş tam yağlı süt 1l');
    const c = normalizeProductName('  SÜTAŞ   TAM YAĞLI SÜT 1L  ');
    expect(a).toBe(b);
    expect(a).toBe(c);
    expect(normalizeProductName(a)).toBe(a);
  });

  it('strips punctuation while preserving alphanumerics', () => {
    expect(normalizeProductName("ETİ BURÇAK'LI")).toBe('eti burcakli');
  });

  it('canonicalizes spaced litre to 1l', () => {
    expect(normalizeProductName('SÜTAŞ SÜT 1 L')).toBe('sutas sut 1l');
  });
});
