/** 'auto' follows the device. The script in index.html reads the same key. */
export type Theme = 'auto' | 'light' | 'dark';

const THEME_KEY = 'royal-study/theme';

const deviceIsDark = () => window.matchMedia?.('(prefers-color-scheme: dark)');

export function loadTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'auto';
  } catch {
    return 'auto';
  }
}

/** Colors the page, and the browser or phone bars around it. */
function showTheme(theme: Theme): void {
  const root = document.documentElement;
  root.dataset.theme = theme === 'auto' ? (deviceIsDark()?.matches ? 'dark' : 'light') : theme;
  const background = getComputedStyle(root).getPropertyValue('--bg').trim();
  if (background) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
}

export function chooseTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Not remembered; it still applies now.
  }
  showTheme(theme);
}

/** Shows the saved theme, and keeps 'auto' in step with the device. */
export function startTheme(): void {
  showTheme(loadTheme());
  deviceIsDark()?.addEventListener('change', () => showTheme(loadTheme()));
}
