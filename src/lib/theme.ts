const THEME_KEY = 'skilltrail.v1.theme';
const THEME_COLORS: Record<Theme, string> = {
  light: '#f6f6f4',
  dark: '#0a0a0b',
};

export type Theme = 'light' | 'dark';

export function detectInitialTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Ignore blocked storage and use the day theme.
  }
  return 'light';
}

export function saveTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // The choice still applies for this session.
  }
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLORS[theme]);
}
