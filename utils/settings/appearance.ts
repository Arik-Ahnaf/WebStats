/**
 * Appearance settings. Stored in `browser.storage.local` under
 * `settings.appearance` (see `items.ts`). `ThemeProvider` in
 * `hooks/useTheme.tsx` applies it to the popup and dashboard.
 */

export type ThemeKey = 'dark' | 'light' | 'system';

export const themeOptions: { value: ThemeKey; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'Match system' },
];

export interface AppearanceSettings {
  theme: ThemeKey;
}

export const DEFAULT_APPEARANCE_SETTINGS: AppearanceSettings = { theme: 'dark' };

export function normalizeAppearanceSettings(value: unknown): AppearanceSettings {
  const theme = value && typeof value === 'object' ? (value as { theme?: unknown }).theme : undefined;
  return { theme: themeOptions.some((o) => o.value === theme) ? (theme as ThemeKey) : DEFAULT_APPEARANCE_SETTINGS.theme };
}
