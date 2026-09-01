export {
  parseProductAttributes,
  structuredMatchKey,
  sizesConflict,
  variantsConflict,
  brandsConflict,
} from './attributes';
export type { ParsedProductAttributes, SizeUnit } from './attributes';
export { baseNameSimilarity, stringSimilarity, tokenJaccard } from './similarity';
export {
  DeterministicProductMatcher,
  defaultProductMatcher,
} from './match';
export type {
  ProductMatcher,
  ProductMatchInput,
  ProductMatchResult,
  CanonicalProductCandidate,
  MatchMethod,
} from './match';
