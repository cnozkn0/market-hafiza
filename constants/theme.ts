export const colors = {
  background: '#F7F5F2',
  surface: '#FFFFFF',
  surfaceMuted: '#EFECE7',
  text: '#1C1917',
  textSecondary: '#78716C',
  textTertiary: '#A8A29E',
  border: '#E7E2DB',
  primary: '#B85C38',
  primarySoft: '#F3E4DC',
  primaryMuted: '#D4A08A',
  success: '#3D7A5A',
  successSoft: '#E5F0EA',
  danger: '#A34A3A',
  dangerSoft: '#F5E8E5',
  warning: '#A16207',
  warningSoft: '#F8F0DE',
  overlay: 'rgba(28, 25, 23, 0.45)',
  tabInactive: '#A8A29E',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 999,
} as const;

export const typography = {
  hero: {
    fontSize: 34,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
    lineHeight: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
    lineHeight: 34,
  },
  heading: {
    fontSize: 22,
    fontWeight: '600' as const,
    letterSpacing: -0.3,
    lineHeight: 28,
  },
  section: {
    fontSize: 18,
    fontWeight: '600' as const,
    letterSpacing: -0.2,
    lineHeight: 24,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
    lineHeight: 22,
  },
  bodyMedium: {
    fontSize: 16,
    fontWeight: '500' as const,
    lineHeight: 22,
  },
  callout: {
    fontSize: 15,
    fontWeight: '400' as const,
    lineHeight: 21,
  },
  caption: {
    fontSize: 13,
    fontWeight: '400' as const,
    lineHeight: 18,
  },
  captionMedium: {
    fontSize: 13,
    fontWeight: '500' as const,
    lineHeight: 18,
  },
  priceLarge: {
    fontSize: 36,
    fontWeight: '700' as const,
    letterSpacing: -0.8,
    lineHeight: 42,
  },
  price: {
    fontSize: 20,
    fontWeight: '600' as const,
    letterSpacing: -0.3,
    lineHeight: 26,
  },
};

export const shadows = {
  soft: {
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
};
