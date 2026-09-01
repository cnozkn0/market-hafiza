/**
 * iPhone layout constants for safe, predictable spacing.
 * Prefer these over magic numbers for tab clearance and touch targets.
 */
export const layout = {
  /** Tab bar content height excluding home-indicator inset (see tabs/_layout). */
  tabBarContentHeight: 56,
  /** How far the center FAB rises above the tab bar. */
  tabFabOverhang: 16,
  /** Extra scroll breathing room above the tab bar / FAB. */
  tabScrollExtra: 12,
  /** Approximate absolute footer height (button + top padding). */
  stackFooterHeight: 72,
  /** Apple HIG minimum touch target. */
  minTouchSize: 44,
  hitSlop: 10,
} as const;

/** Bottom padding for scroll content inside tab screens. */
export function tabContentInset(tabBarHeight: number): number {
  return tabBarHeight + layout.tabFabOverhang + layout.tabScrollExtra;
}

/** Bottom padding for scroll content sitting above an absolute stack footer. */
export function stackFooterInset(bottomInset: number): number {
  return Math.max(bottomInset, 16) + layout.stackFooterHeight + 12;
}
