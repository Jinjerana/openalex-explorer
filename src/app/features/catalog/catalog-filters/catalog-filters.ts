import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { SortOrder, WorksQuery } from '../../../core/models/openalex.models';

export const MIN_YEAR = 1000;

export const SORT_OPTIONS: readonly { value: SortOrder; label: string }[] = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'cited', label: 'Most cited' },
  { value: 'newest', label: 'Newest' },
];

/** Topics the user can search with one click. */
export const SUGGESTED_QUERIES: readonly string[] = [
  'retrieval augmented generation',
  'large language models',
  'LLM agents',
  'vector databases',
  'prompt engineering',
];

/**
 * Parses a year field: '' → null, a valid year → number, anything else → NaN.
 * The fields are `type="text"`: with `type="number"` the browser reports text such as
 * '2020-' as '', so a typo would silently drop the filter.
 */
export function parseYear(text: string, maxYear: number): number | null {
  const trimmed = text.trim();
  if (!trimmed) {
    return null;
  }
  if (!/^\d{4}$/.test(trimmed)) {
    return NaN;
  }
  const year = Number(trimmed);
  return year >= MIN_YEAR && year <= maxYear ? year : NaN;
}

/**
 * Search text, publication year range and sort order. Changes apply only when the user
 * submits the form, so typing does not send a request per key.
 */
@Component({
  selector: 'app-catalog-filters',
  template: `
    <form
      role="search"
      aria-label="Filter papers"
      class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto] lg:items-end"
      (submit)="submit($event)"
    >
      <label class="flex flex-col gap-1 text-sm sm:col-span-2 lg:col-span-1">
        <span class="font-medium text-slate-700 dark:text-slate-300">Search</span>
        <input
          type="search"
          name="search"
          placeholder="All papers"
          [value]="search()"
          (input)="search.set(inputValue($event))"
          [class]="fieldClass"
        />
      </label>

      <label class="flex flex-col gap-1 text-sm">
        <span class="font-medium text-slate-700 dark:text-slate-300">From year</span>
        <input
          type="text"
          name="yearFrom"
          inputmode="numeric"
          autocomplete="off"
          placeholder="Any"
          [value]="yearFrom()"
          (input)="yearFrom.set(inputValue($event))"
          [attr.aria-invalid]="!!yearError()"
          aria-describedby="year-error"
          [class]="fieldClass"
        />
      </label>

      <label class="flex flex-col gap-1 text-sm">
        <span class="font-medium text-slate-700 dark:text-slate-300">To year</span>
        <input
          type="text"
          name="yearTo"
          inputmode="numeric"
          autocomplete="off"
          placeholder="Any"
          [value]="yearTo()"
          (input)="yearTo.set(inputValue($event))"
          [attr.aria-invalid]="!!yearError()"
          aria-describedby="year-error"
          [class]="fieldClass"
        />
      </label>

      <label class="flex flex-col gap-1 text-sm">
        <span class="font-medium text-slate-700 dark:text-slate-300">Sort by</span>
        <select name="sort" (change)="sort.set(selectValue($event))" [class]="fieldClass">
          @for (option of sortOptions; track option.value) {
            <option [value]="option.value" [selected]="option.value === sort()">{{ option.label }}</option>
          }
        </select>
      </label>

      <div class="flex gap-2 sm:col-span-2 lg:col-span-1">
        <button
          type="submit"
          [disabled]="!!yearError()"
          class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-indigo-600"
        >
          Apply
        </button>
        <button
          type="button"
          (click)="reset.emit()"
          class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Reset
        </button>
      </div>

      <p id="year-error" data-testid="year-error" class="text-sm text-red-700 sm:col-span-2 lg:col-span-5 dark:text-red-300" aria-live="polite">
        {{ yearError() }}
      </p>

      <div class="flex flex-wrap items-center gap-2 text-sm sm:col-span-2 lg:col-span-5">
        <span id="suggestions-label" class="font-medium text-slate-700 dark:text-slate-300">Try:</span>
        @for (suggestion of suggestions; track suggestion) {
          <button
            type="button"
            data-testid="suggestion"
            aria-describedby="suggestions-label"
            [attr.aria-pressed]="suggestion === query().search"
            [disabled]="!!yearError()"
            (click)="useSuggestion(suggestion)"
            class="rounded-full border px-3 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
            [class]="
              suggestion === query().search
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            "
          >
            {{ suggestion }}
          </button>
        }
      </div>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogFilters {
  /** The query the results currently show. The form resets to it whenever it changes. */
  readonly query = input.required<WorksQuery>();
  readonly apply = output<WorksQuery>();
  readonly reset = output<void>();

  protected readonly maxYear = new Date().getFullYear() + 1;
  protected readonly sortOptions = SORT_OPTIONS;
  protected readonly suggestions = SUGGESTED_QUERIES;
  protected readonly fieldClass =
    'rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  protected readonly search = linkedSignal(() => this.query().search);
  protected readonly yearFrom = linkedSignal(() => this.query().yearFrom?.toString() ?? '');
  protected readonly yearTo = linkedSignal(() => this.query().yearTo?.toString() ?? '');
  protected readonly sort = linkedSignal(() => this.query().sort);

  private readonly from = computed(() => parseYear(this.yearFrom(), this.maxYear));
  private readonly to = computed(() => parseYear(this.yearTo(), this.maxYear));

  protected readonly yearError = computed(() => {
    const from = this.from();
    const to = this.to();
    if (Number.isNaN(from) || Number.isNaN(to)) {
      return `Enter a year between ${MIN_YEAR} and ${this.maxYear}.`;
    }
    if (from !== null && to !== null && from > to) {
      return '"From year" must not be after "To year".';
    }
    return '';
  });

  protected submit(event: Event): void {
    event.preventDefault();
    this.emitQuery();
  }

  /** Searches for a suggested topic with the current year and sort fields, like Apply. */
  protected useSuggestion(search: string): void {
    this.search.set(search);
    this.emitQuery();
  }

  private emitQuery(): void {
    if (this.yearError()) {
      return;
    }
    this.apply.emit({
      search: this.search().trim(),
      yearFrom: this.from(),
      yearTo: this.to(),
      sort: this.sort(),
    });
  }

  protected inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected selectValue(event: Event): SortOrder {
    return (event.target as HTMLSelectElement).value as SortOrder;
  }
}
