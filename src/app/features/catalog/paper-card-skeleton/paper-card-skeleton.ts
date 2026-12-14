import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Placeholder card shown while papers are loading. */
@Component({
  selector: 'app-paper-card-skeleton',
  template: `
    <div
      aria-hidden="true"
      class="flex h-full animate-pulse flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="h-3 w-16 rounded bg-slate-200 dark:bg-slate-700"></div>
      <div class="h-4 w-full rounded bg-slate-200 dark:bg-slate-700"></div>
      <div class="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-700"></div>
      <div class="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-700"></div>
      <div class="space-y-2 pt-1">
        <div class="h-3 w-full rounded bg-slate-200 dark:bg-slate-700"></div>
        <div class="h-3 w-full rounded bg-slate-200 dark:bg-slate-700"></div>
        <div class="h-3 w-2/3 rounded bg-slate-200 dark:bg-slate-700"></div>
      </div>
      <div class="mt-auto h-3 w-20 rounded bg-slate-200 dark:bg-slate-700"></div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
})
export class PaperCardSkeleton {}
