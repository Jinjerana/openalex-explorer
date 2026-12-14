import { TestBed } from '@angular/core/testing';
import { ApiError } from '../../../core/models/api-error';
import { ErrorState } from './error-state';

describe('ErrorState', () => {
  afterEach(() => vi.useRealTimers());

  async function render(error: ApiError) {
    const fixture = TestBed.createComponent(ErrorState);
    fixture.componentRef.setInput('error', error);
    const retries: number[] = [];
    fixture.componentInstance.retry.subscribe(() => retries.push(1));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      retries,
      message: () => el.querySelector('[data-testid="error-message"]')?.textContent?.trim(),
      button: () => el.querySelector('button') as HTMLButtonElement,
    };
  }

  it('shows the rate-limit wait time and disables Retry until it ends', async () => {
    // Fake only the countdown clock; Angular schedules rendering with setTimeout, which stays real.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    const view = await render({ kind: 'rate-limit', retryAfterSeconds: 3 });
    expect(view.message()).toBe('OpenAlex rate limit reached. Please try again in 3 s.');
    expect(view.button().disabled).toBe(true);
    expect(view.button().textContent?.trim()).toBe('Retry in 3 s');

    view.button().click();
    expect(view.retries.length).toBe(0);

    await vi.advanceTimersByTimeAsync(1000);
    await view.fixture.whenStable();
    expect(view.button().textContent?.trim()).toBe('Retry in 2 s');

    await vi.advanceTimersByTimeAsync(2000);
    await view.fixture.whenStable();
    expect(view.message()).toBe('OpenAlex rate limit reached. You can try again now.');
    expect(view.button().disabled).toBe(false);
    view.button().click();
    expect(view.retries.length).toBe(1);
  });

  it('shows a connection message for network errors', async () => {
    const view = await render({ kind: 'other', status: 0 });
    expect(view.message()).toBe('Could not load papers. Please check your connection and try again.');
    expect(view.button().disabled).toBe(false);
  });

  it('shows the HTTP status for server errors', async () => {
    const view = await render({ kind: 'other', status: 503 });
    expect(view.message()).toBe('OpenAlex returned an error (HTTP 503). Please try again.');
  });
});
