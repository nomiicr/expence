export type Palette = {
  mode: 'dark' | 'light';
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryAlt: string;
  onPrimary: string;
  income: string;
  expense: string;
  warning: string;
  extra: string;
  gradient: [string, string, string];
  danger: string;
};

export const dark: Palette = {
  mode: 'dark',
  bg: '#0B1120',
  surface: '#111A2E',
  surface2: '#18233D',
  border: '#22304D',
  text: '#E8EEF9',
  textMuted: '#8A98B5',
  primary: '#14B8A6',
  primaryAlt: '#0EA5E9',
  onPrimary: '#04201D',
  income: '#22C55E',
  expense: '#F43F5E',
  warning: '#F59E0B',
  extra: '#A78BFA',
  gradient: ['#0F766E', '#0E7490', '#1E3A8A'],
  danger: '#EF4444',
};

export const light: Palette = {
  mode: 'light',
  bg: '#F3F6FB',
  surface: '#FFFFFF',
  surface2: '#EEF2F8',
  border: '#DCE3EE',
  text: '#0F172A',
  textMuted: '#5B6B86',
  primary: '#0D9488',
  primaryAlt: '#0284C7',
  onPrimary: '#FFFFFF',
  income: '#16A34A',
  expense: '#E11D48',
  warning: '#D97706',
  extra: '#7C3AED',
  gradient: ['#14B8A6', '#0EA5E9', '#3B82F6'],
  danger: '#DC2626',
};

/** Colours used for categories (also readable on dark & light). */
export const categoryColors = [
  '#F97316', '#EAB308', '#22C55E', '#14B8A6', '#0EA5E9', '#6366F1',
  '#A855F7', '#EC4899', '#F43F5E', '#84CC16', '#06B6D4', '#8B5CF6',
];
