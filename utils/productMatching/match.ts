import { productMatchingConfig } from '@/constants/productMatching';

import {
  brandsConflict,
  parseProductAttributes,
  sizesConflict,
  structuredMatchKey,
  type ParsedProductAttributes,
} from './attributes';
import { baseNameSimilarity } from './similarity';

export type MatchMethod =
  | 'alias'
  | 'exact'
  | 'barcode'
  | 'structured'
  | 'fuzzy'
  | 'ai'
  | 'none';

export type CanonicalProductCandidate = {
  id: string;
  normalizedName: string;
  displayName: string;
  brand: string | null;
  baseName: string | null;
  sizeValue: number | null;
  sizeUnit: string | null;
  sizeCanonical: number | null;
  sizeKind: 'volume' | 'mass' | 'count' | null;
  variant: string | null;
  barcode: string | null;
};

export type ProductMatchInput = {
  rawName: string;
  barcode?: string | null;
  attrs?: ParsedProductAttributes;
};

export type ProductMatchResult = {
  productId: string | null;
  confidence: number;
  method: MatchMethod;
  attrs: ParsedProductAttributes;
};

/**
 * Abstraction seam for future AI-assisted matching.
 * Deterministic matcher implements this; an AI matcher can wrap/compose later.
 */
export interface ProductMatcher {
  match(
    input: ProductMatchInput,
    candidates: CanonicalProductCandidate[],
    options?: {
      aliasProductId?: string | null;
    },
  ): ProductMatchResult;
}

function candidateAttrs(c: CanonicalProductCandidate): ParsedProductAttributes {
  return {
    normalizedName: c.normalizedName,
    brand: c.brand,
    baseName: c.baseName,
    sizeValue: c.sizeValue,
    sizeUnit: c.sizeUnit,
    sizeCanonical: c.sizeCanonical,
    sizeKind: c.sizeKind,
    variant: c.variant,
    barcode: c.barcode,
  };
}

function hardBlockers(
  input: ParsedProductAttributes,
  candidate: ParsedProductAttributes,
): boolean {
  if (brandsConflict(input, candidate)) return true;
  if ((input.brand || candidate.brand) && input.brand !== candidate.brand) {
    return true;
  }
  if (sizesConflict(input, candidate)) return true;
  const va = input.variant ?? '';
  const vb = candidate.variant ?? '';
  if (va !== vb) return true;
  return false;
}

function sizeMissingOnOneSide(
  a: ParsedProductAttributes,
  b: ParsedProductAttributes,
): boolean {
  return (a.sizeCanonical != null) !== (b.sizeCanonical != null);
}

/**
 * Deterministic conservative product matcher.
 * Prefer false split over false merge.
 */
export class DeterministicProductMatcher implements ProductMatcher {
  match(
    input: ProductMatchInput,
    candidates: CanonicalProductCandidate[],
    options?: { aliasProductId?: string | null },
  ): ProductMatchResult {
    const attrs = input.attrs ?? parseProductAttributes(input.rawName);
    if (input.barcode && !attrs.barcode) {
      attrs.barcode = input.barcode;
    }

    if (options?.aliasProductId) {
      return {
        productId: options.aliasProductId,
        confidence: 1,
        method: 'alias',
        attrs,
      };
    }

    const exact = candidates.find((c) => c.normalizedName === attrs.normalizedName);
    if (exact) {
      return { productId: exact.id, confidence: 1, method: 'exact', attrs };
    }

    if (attrs.barcode) {
      const byBarcode = candidates.find(
        (c) => c.barcode && c.barcode === attrs.barcode,
      );
      if (byBarcode) {
        return {
          productId: byBarcode.id,
          confidence: 1,
          method: 'barcode',
          attrs,
        };
      }
    }

    const inputKey = structuredMatchKey(attrs);
    if (inputKey) {
      for (const c of candidates) {
        const cAttrs = candidateAttrs(c);
        if (hardBlockers(attrs, cAttrs)) continue;
        const key = structuredMatchKey(cAttrs);
        if (key && key === inputKey) {
          return {
            productId: c.id,
            confidence: 0.98,
            method: 'structured',
            attrs,
          };
        }
      }
    }

    let best: { id: string; score: number } | null = null;
    for (const c of candidates) {
      const cAttrs = candidateAttrs(c);
      if (hardBlockers(attrs, cAttrs)) continue;

      if (
        productMatchingConfig.skipFuzzyWhenSizeMissingOnOneSide &&
        sizeMissingOnOneSide(attrs, cAttrs)
      ) {
        continue;
      }

      if (!attrs.brand || !cAttrs.brand) continue;

      const nameScore = baseNameSimilarity(attrs.baseName, cAttrs.baseName);
      let score = nameScore;
      if (
        attrs.sizeCanonical != null &&
        cAttrs.sizeCanonical != null &&
        !sizesConflict(attrs, cAttrs)
      ) {
        score = Math.min(1, score + 0.02);
      }

      if (!best || score > best.score) {
        best = { id: c.id, score };
      }
    }

    if (best && best.score >= productMatchingConfig.autoMergeMinConfidence) {
      return {
        productId: best.id,
        confidence: best.score,
        method: 'fuzzy',
        attrs,
      };
    }

    return {
      productId: null,
      confidence: best?.score ?? 0,
      method: 'none',
      attrs,
    };
  }
}

export const defaultProductMatcher: ProductMatcher =
  new DeterministicProductMatcher();
