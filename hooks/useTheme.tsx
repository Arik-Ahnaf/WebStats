import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { normalizeAppearanceSettings } from '@/utils/settings/appearance';
import { appearanceSettingsItem } from '@/utils/settings/items';
import { palettes, resolveTheme, type Palette, type ResolvedTheme } from '@/utils/theme/palette';
import { useStoredSettings } from './useStoredSettings';

const ThemeContext = createContext<ResolvedTheme>('dark');
const LIGHT_QUERY = '(prefers-color-scheme: light)';

/**
 * Applies the saved theme to the page (`data-theme` on <html>, which switches
 * the CSS variables in global.css) and shares the resolved theme with charts.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [appearance] = useStoredSettings(appearanceSettingsItem, normalizeAppearanceSettings);
  const [prefersLight, setPrefersLight] = useState(() => window.matchMedia(LIGHT_QUERY).matches);

  useEffect(() => {
    const mq = window.matchMedia(LIGHT_QUERY);
    const onChange = () => setPrefersLight(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const theme = resolveTheme(appearance?.theme ?? 'dark', prefersLight);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useResolvedTheme(): ResolvedTheme {
  return useContext(ThemeContext);
}

export function usePalette(): Palette {
  return palettes[useContext(ThemeContext)];
}
