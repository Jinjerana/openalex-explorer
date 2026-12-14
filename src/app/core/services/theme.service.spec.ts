import { TestBed } from '@angular/core/testing';
import { THEME_STORAGE_KEY, ThemeService } from './theme.service';

describe('ThemeService', () => {
  let systemListener: ((event: { matches: boolean }) => void) | undefined;

  /** jsdom has no matchMedia, so the system theme is always faked. */
  function setSystemTheme(theme: 'light' | 'dark'): void {
    vi.stubGlobal('matchMedia', () => ({
      matches: theme === 'dark',
      addEventListener: (_: string, listener: typeof systemListener) => (systemListener = listener),
      removeEventListener: () => (systemListener = undefined),
    }));
  }

  const colorScheme = () => document.documentElement.style.colorScheme;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('style');
    setSystemTheme('light');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    document.documentElement.removeAttribute('style');
  });

  it.each(['light', 'dark'] as const)('starts with the %s system theme', (theme) => {
    setSystemTheme(theme);
    expect(TestBed.inject(ThemeService).theme()).toBe(theme);
    expect(colorScheme()).toBe('');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('prefers the saved theme over the system theme', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(TestBed.inject(ThemeService).theme()).toBe('dark');
    expect(colorScheme()).toBe('dark');
  });

  it('ignores an invalid saved value', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    expect(TestBed.inject(ThemeService).theme()).toBe('light');
    expect(colorScheme()).toBe('');
  });

  it('switches, applies and saves the theme', () => {
    const service = TestBed.inject(ThemeService);
    service.toggle();
    expect(service.theme()).toBe('dark');
    expect(colorScheme()).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    service.toggle();
    expect(service.theme()).toBe('light');
    expect(colorScheme()).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('turns on only the color switch of the chosen theme', () => {
    const style = document.documentElement.style;
    const service = TestBed.inject(ThemeService);
    service.toggle();
    expect(style.getPropertyValue('--dark').trim()).toBe('initial');
    expect(style.getPropertyValue('--light').trim()).toBe('');
    service.toggle();
    expect(style.getPropertyValue('--light').trim()).toBe('initial');
    expect(style.getPropertyValue('--dark').trim()).toBe('');
  });

  it('follows system changes until the user chooses a theme', () => {
    const service = TestBed.inject(ThemeService);
    systemListener?.({ matches: true });
    expect(service.theme()).toBe('dark');
    service.toggle();
    expect(service.theme()).toBe('light');
    systemListener?.({ matches: true });
    expect(service.theme()).toBe('light');
  });

  it('still switches when storage is blocked', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    const service = TestBed.inject(ThemeService);
    expect(service.theme()).toBe('light');
    service.toggle();
    expect(service.theme()).toBe('dark');
    expect(colorScheme()).toBe('dark');
  });
});
