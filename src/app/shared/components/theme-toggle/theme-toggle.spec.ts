import { TestBed } from '@angular/core/testing';
import { ThemeToggle } from './theme-toggle';

describe('ThemeToggle', () => {
  const reset = () => {
    localStorage.clear();
    document.documentElement.removeAttribute('style');
  };
  beforeEach(reset);
  afterEach(reset);

  it('shows the moon in light, the sun in dark, and names the next theme', async () => {
    const fixture = TestBed.createComponent(ThemeToggle);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const button = el.querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Switch to dark theme');
    expect(el.querySelector('[data-testid="icon-moon"]')).not.toBeNull();

    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-label')).toBe('Switch to light theme');
    expect(el.querySelector('[data-testid="icon-sun"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="icon-moon"]')).toBeNull();
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });
});
