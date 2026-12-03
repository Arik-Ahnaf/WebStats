/**
 * Colour tokens for both themes, from the "WebStats" variable collection in
 * the FigCraft design (Dark Mode and Light Mode). `styles/global.css` holds
 * the same values as CSS variables; charts read them from here because
 * ECharts needs literal colours.
 */
export type ResolvedTheme = 'dark' | 'light';

export interface Palette {
  bg: string;
  fg: string;
  primary: string;
  secondary: string;
  accent: string;
  neutral: string;
  muted: string;
  error: string;
  surface: string;
  teal: string;
}

export const palettes: Record<ResolvedTheme, Palette> = {
  dark: {
    bg: '#333333',
    fg: '#F2F2F2',
    primary: '#33BBFF',
    secondary: '#A78BFA',
    accent: '#FFEE33',
    neutral: '#595959',
    muted: '#BDBDBD',
    error: '#FF6063',
    surface: '#454545',
    teal: '#2DD4BF',
  },
  light: {
    bg: '#F2F4F7',
    fg: '#1F2328',
    primary: '#1A9BE0',
    secondary: '#7C5CE0',
    accent: '#C99700',
    neutral: '#D0D5DB',
    muted: '#6B7280',
    error: '#E5484D',
    surface: '#FFFFFF',
    teal: '#14A38F',
  },
};

/** The look a theme setting resolves to; `system` follows the OS preference. */
export function resolveTheme(setting: 'dark' | 'light' | 'system', prefersLight: boolean): ResolvedTheme {
  if (setting === 'system') return prefersLight ? 'light' : 'dark';
  return setting;
}
