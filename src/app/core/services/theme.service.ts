import { DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

/** Keep in sync with the inline script in `src/index.html`. */
export const THEME_STORAGE_KEY = 'openalex-theme';

/**
 * Current color theme. Follows the system until the user chooses a theme; the choice is
 * kept in localStorage. The inline script in `index.html` applies it before the first paint.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly systemDark = inject(DOCUMENT).defaultView?.matchMedia?.(
    '(prefers-color-scheme: dark)',
  );
  private readonly current = signal<Theme>(this.systemDark?.matches ? 'dark' : 'light');
  /** True after the user chose a theme, also when the choice could not be saved. */
  private chosen = false;

  readonly theme = this.current.asReadonly();

  constructor() {
    const saved = readSavedTheme();
    if (saved) {
      this.choose(saved);
    }

    const followSystem = (event: MediaQueryListEvent) => {
      if (!this.chosen) {
        this.current.set(event.matches ? 'dark' : 'light');
      }
    };
    this.systemDark?.addEventListener('change', followSystem);
    inject(DestroyRef).onDestroy(() =>
      this.systemDark?.removeEventListener('change', followSystem),
    );
  }

  toggle(): void {
    const theme = this.current() === 'dark' ? 'light' : 'dark';
    this.choose(theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Storage full or blocked: the choice lasts until the page is closed.
    }
  }

  private choose(theme: Theme): void {
    this.chosen = true;
    this.current.set(theme);
    const style = this.root.style;
    style.colorScheme = theme;
    // Switches for the color tokens in styles.css: `initial` is on, a space is off.
    style.setProperty('--light', theme === 'light' ? 'initial' : ' ');
    style.setProperty('--dark', theme === 'dark' ? 'initial' : ' ');
  }
}

function readSavedTheme(): Theme | null {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    // Storage not available: use the system theme.
    return null;
  }
}
