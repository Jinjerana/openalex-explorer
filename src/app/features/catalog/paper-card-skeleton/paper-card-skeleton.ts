import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Placeholder card shown while papers are loading. */
@Component({
  selector: 'app-paper-card-skeleton',
  template: `
    <div
      aria-hidden="true"
      class="flex h-full animate-pulse flex-col gap-3 rounded-2xl border border-line bg-surface p-6 motion-reduce:animate-none"
    >
      <div class="h-3 w-16 rounded bg-line"></div>
      <div class="h-4 w-full rounded bg-line"></div>
      <div class="h-4 w-3/4 rounded bg-line"></div>
      <div class="h-3 w-1/2 rounded bg-line"></div>
      <div class="space-y-2 pt-1">
        <div class="h-3 w-full rounded bg-line"></div>
        <div class="h-3 w-full rounded bg-line"></div>
        <div class="h-3 w-2/3 rounded bg-line"></div>
      </div>
      <div class="mt-auto h-3 w-20 rounded bg-line"></div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
})
export class PaperCardSkeleton {}
