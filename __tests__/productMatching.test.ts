import { productMatchingConfig } from '@/constants/productMatching';
import { normalizeProductName } from '@/utils/normalize';
import {
  DeterministicProductMatcher,
  parseProductAttributes,
  sizesConflict,
  structuredMatchKey,
  type CanonicalProductCandidate,
} from '@/utils/productMatching';

function candidateFromRaw(
  id: string,
  raw: string,
): CanonicalProductCandidate {
  const attrs = parseProductAttributes(raw);
  return {
    id,
    normalizedName: attrs.normalizedName,
    displayName: raw,
    brand: attrs.brand,
    baseName: attrs.baseName,
    sizeValue: attrs.sizeValue,
    sizeUnit: attrs.sizeUnit,
    sizeCanonical: attrs.sizeCanonical,
    sizeKind: attrs.sizeKind,
    variant: attrs.variant,
    barcode: attrs.barcode,
  };
}

describe('normalizeProductName unit canonicalization', () => {
  it('unifies litre spellings', () => {
    expect(normalizeProductName('SUTAS SUT 1LT')).toBe('sutas sut 1l');
    expect(normalizeProductName('SÜTAŞ SÜT 1 L')).toBe('sutas sut 1l');
    expect(normalizeProductName('SÜTAŞ SÜT 1L')).toBe('sutas sut 1l');
  });

  it('unifies gram spellings', () => {
    expect(normalizeProductName('ÜLKER CIKOLATA 60GR')).toBe('ulker cikolata 60g');
    expect(normalizeProductName('ulker cikolata 60 g')).toBe('ulker cikolata 60g');
  });
});

describe('parseProductAttributes', () => {
  it('extracts brand, size, and base name', () => {
    const attrs = parseProductAttributes('SÜTAŞ SÜT 1 L');
    expect(attrs.brand).toBe('sutas');
    expect(attrs.baseName).toBe('sut');
    expect(attrs.sizeCanonical).toBe(1000);
    expect(attrs.sizeKind).toBe('volume');
  });

  it('extracts ZERO as variant for soft drinks', () => {
    const plain = parseProductAttributes('COCA COLA 1L');
    const zero = parseProductAttributes('COCA COLA ZERO 1L');
    expect(plain.variant).toBeNull();
    expect(zero.variant).toBe('zero');
    expect(structuredMatchKey(plain)).not.toBe(structuredMatchKey(zero));
  });
});

describe('conservative product matching', () => {
  const matcher = new DeterministicProductMatcher();

  it('merges SUTAS SUT 1LT with SÜTAŞ SÜT 1 L (exact after normalize)', () => {
    const existing = [candidateFromRaw('p1', 'SUTAS SUT 1LT')];
    const result = matcher.match({ rawName: 'SÜTAŞ SÜT 1 L' }, existing);
    expect(result.productId).toBe('p1');
    expect(['exact', 'structured', 'fuzzy']).toContain(result.method);
    expect(result.confidence).toBeGreaterThanOrEqual(
      productMatchingConfig.autoMergeMinConfidence,
    );
  });

  it('does NOT merge 1LT with 500ML of same brand/name', () => {
    const a = parseProductAttributes('SUTAS SUT 1LT');
    const b = parseProductAttributes('SUTAS SUT 500ML');
    expect(sizesConflict(a, b)).toBe(true);

    const existing = [candidateFromRaw('p1', 'SUTAS SUT 1LT')];
    const result = matcher.match({ rawName: 'SUTAS SUT 500ML' }, existing);
    expect(result.productId).toBeNull();
    expect(result.method).toBe('none');
  });

  it('does NOT merge COCA COLA 1L with COCA COLA ZERO 1L', () => {
    const existing = [candidateFromRaw('p1', 'COCA COLA 1L')];
    const result = matcher.match({ rawName: 'COCA COLA ZERO 1L' }, existing);
    expect(result.productId).toBeNull();
    expect(result.method).toBe('none');
  });

  it('does NOT merge ÜLKER CIKOLATA 60G with ETI CIKOLATA 60G', () => {
    const existing = [candidateFromRaw('p1', 'ÜLKER CIKOLATA 60G')];
    const result = matcher.match({ rawName: 'ETI CIKOLATA 60G' }, existing);
    expect(result.productId).toBeNull();
    expect(result.method).toBe('none');
  });

  it('does NOT merge different brands with similar base names', () => {
    const existing = [candidateFromRaw('p1', 'ÜLKER GOFRET 40G')];
    const result = matcher.match({ rawName: 'ETI GOFRET 40G' }, existing);
    expect(result.productId).toBeNull();
  });

  it('does NOT fuzzy-merge when only one side has a size', () => {
    const existing = [candidateFromRaw('p1', 'SUTAS SUT 1LT')];
    const result = matcher.match({ rawName: 'SUTAS SUT' }, existing);
    expect(result.productId).toBeNull();
    expect(result.method).toBe('none');
  });

  it('does NOT merge tam yağlı variant into plain süt when sizes match', () => {
    const existing = [candidateFromRaw('p1', 'SUTAS SUT 1LT')];
    const result = matcher.match(
      { rawName: 'SÜTAŞ TAM YAĞLI SÜT 1L' },
      existing,
    );
    // Variant tokens differ → false split preferred
    expect(result.productId).toBeNull();
  });

  it('respects autoMergeMinConfidence threshold from config', () => {
    expect(productMatchingConfig.autoMergeMinConfidence).toBeGreaterThanOrEqual(
      0.9,
    );
  });
});
