// Edu Sync AI Mobile Design System Tokens
// Matches the Light Theme, Emerald + Blue palette, Pill Controls, and Elevated Cards

export const Colors = {
  bgMain: '#F7FAF8',
  surface: '#FFFFFF',
  surfaceSubtle: '#F8FAFC',
  surfaceMuted: '#F1F5F9',

  textPrimary: '#172033',
  textSecondary: '#64748B',
  textMuted: '#94A3B8',

  border: '#E2E8F0',
  borderSubtle: '#F1F5F9',

  emeraldDeep: '#166534',
  emeraldBrand: '#16A34A',
  emeraldBright: '#22C55E',
  emeraldSoft: '#DCFCE7',
  emeraldTint: '#ECFDF5',

  blueDeep: '#1D4ED8',
  blueBrand: '#2563EB',
  blueBright: '#3B82F6',
  blueSoft: '#DBEAFE',
  blueTint: '#EFF6FF',

  indigoBrand: '#4F46E5',
  indigoSoft: '#E0E7FF',

  amberBrand: '#D97706',
  amberSoft: '#FEF3C7',

  roseBrand: '#E11D48',
  roseSoft: '#FFE4E6',
} as const;

export const Radii = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  pill: 9999,
} as const;

export const Shadows = {
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
  },
  soft: {
    shadowColor: '#166534',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
} as const;
