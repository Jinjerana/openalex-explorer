import { ChangeDetectionStrategy, Component, computed, effect, input, linkedSignal, output } from '@angular/core';
import { ApiError } from '../../../core/models/api-error';

@Component({
  selector: 'app-error-state',
  template: `
    <div
      role="alert"
      class="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900 dark:bg-red-950/50"
    >
      <p data-testid="error-message" class="text-sm text-red-800 dark:text-red-200">{{ message() }}</p>
      <button
        type="button"
        [disabled]="secondsLeft() > 0"
        (click)="retry.emit()"
        class="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-red-600"
      >
        @if (secondsLeft() > 0) {
          Retry in {{ secondsLeft() }} s
        } @else {
          Retry
        }
      </button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorState {
  readonly error = input.required<ApiError>();
  readonly retry = output<void>();

  /** Seconds until Retry is allowed. Resets whenever a new error arrives. */
  protected readonly secondsLeft = linkedSignal(() => {
    const error = this.error();
    return error.kind === 'rate-limit' ? error.retryAfterSeconds : 0;
  });

  protected readonly message = computed(() => {
    const error = this.error();
    if (error.kind === 'rate-limit') {
      const seconds = this.secondsLeft();
      return seconds > 0
        ? `OpenAlex rate limit reached. Please try again in ${seconds} s.`
        : 'OpenAlex rate limit reached. You can try again now.';
    }
    if (error.status === 0) {
      return 'Could not load papers. Please check your connection and try again.';
    }
    return `OpenAlex returned an error (HTTP ${error.status}). Please try again.`;
  });

  constructor() {
    // Counts down from the deadline, so a slow or paused tab still shows the right time.
    effect((onCleanup) => {
      const error = this.error();
      if (error.kind !== 'rate-limit') {
        return;
      }
      const deadline = Date.now() + error.retryAfterSeconds * 1000;
      const timer = setInterval(() => {
        const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        this.secondsLeft.set(left);
        if (left === 0) {
          clearInterval(timer);
        }
      }, 250);
      onCleanup(() => clearInterval(timer));
    });
  }
}
