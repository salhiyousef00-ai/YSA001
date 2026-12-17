// Palette Wasla : vert émeraude profond, sable chaud et accent doré. Contrastes texte ≥ AA.
export const colors = {
  primary: '#0B5D3B',
  primaryPressed: '#084A2F',
  primaryDark: '#063A25',
  primarySoft: '#E3F1E9',
  onPrimary: '#FFFFFF',
  accent: '#C8892B',
  accentSoft: '#FBF0DC',
  bg: '#F6F3EE',
  surface: '#FFFFFF',
  surfaceAlt: '#F1EDE6',
  text: '#13211A',
  textMuted: '#5B675F',
  border: '#E4DED4',
  success: '#067647',
  successSoft: '#DCFAE6',
  warning: '#93370D',
  warningSoft: '#FEF0C7',
  danger: '#B42318',
  dangerSoft: '#FEE4E2',
  info: '#1849A9',
  infoSoft: '#D1E9FF',
  gold: '#B8860B',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;
export const font = {
  title: { fontSize: 28, fontWeight: '800' as const, letterSpacing: -0.5, lineHeight: 34 },
  h2: { fontSize: 20, fontWeight: '700' as const, letterSpacing: -0.2 },
  h3: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 },
  caption: { fontSize: 12, lineHeight: 16 },
  amount: { fontSize: 30, fontWeight: '800' as const, letterSpacing: -0.5, fontVariant: ['tabular-nums' as const] },
};
/** Ombres douces (boxShadow est pris en charge sur iOS, Android et web). */
export const shadow = {
  card: { boxShadow: '0px 1px 2px rgba(19, 33, 26, 0.06), 0px 4px 16px rgba(19, 33, 26, 0.06)' },
  raised: { boxShadow: '0px 6px 24px rgba(11, 93, 59, 0.22)' },
  bar: { boxShadow: '0px -2px 16px rgba(19, 33, 26, 0.08)' },
} as const;
/** Largeur maximale du contenu sur grand écran (PC, tablette) */
export const contentMaxWidth = 760;
/** Cibles tactiles ≥ 44 pt (WCAG 2.5.5) */
export const minTouch = 48;

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'primary';
export const toneColors: Record<Tone, { fg: string; bg: string }> = {
  neutral: { fg: colors.textMuted, bg: colors.surfaceAlt },
  success: { fg: colors.success, bg: colors.successSoft },
  warning: { fg: colors.warning, bg: colors.warningSoft },
  danger: { fg: colors.danger, bg: colors.dangerSoft },
  info: { fg: colors.info, bg: colors.infoSoft },
  primary: { fg: colors.primary, bg: colors.primarySoft },
};
