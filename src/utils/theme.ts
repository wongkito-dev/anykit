/**
 * Colour themes. Only the theme *name* is stored (in localStorage) as a
 * non-sensitive UI preference. Files and processing data are never stored.
 */
export interface ThemeOption {
  id: string;
  label: string;
}

export const THEMES: readonly ThemeOption[] = [
  { id: 'paper', label: 'Paper (default)' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'citrus', label: 'Citrus' },
  { id: 'mono', label: 'Mono (high contrast)' },
  { id: 'midnight', label: 'Midnight (dark)' },
];

export const DEFAULT_THEME = 'paper';
const STORAGE_KEY = 'anykit.theme';

export function isThemeId(value: string | null): value is string {
  return value !== null && THEMES.some((theme) => theme.id === value);
}

export function getStoredTheme(): string {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isThemeId(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME; // Storage may be disabled; that's fine.
  }
}

export function applyTheme(id: string): void {
  const theme = isThemeId(id) ? id : DEFAULT_THEME;
  document.documentElement.dataset.theme = theme;
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Ignore: the preference simply won't persist.
  }
}
