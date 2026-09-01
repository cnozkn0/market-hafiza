/**
 * Central config for canonical product matching.
 * False merge is worse than false split — keep auto-merge threshold high.
 */
export const productMatchingConfig = {
  /** Minimum confidence to auto-merge via fuzzy similarity. */
  autoMergeMinConfidence: 0.92,
  /**
   * When comparing structured attributes, require an exact size match
   * whenever BOTH sides have a parsed size. Divergent sizes never merge.
   */
  requireSizeMatchWhenPresent: true,
  /**
   * If only one side has a size, skip fuzzy auto-merge (prefer false split).
   */
  skipFuzzyWhenSizeMissingOnOneSide: true,
} as const;
