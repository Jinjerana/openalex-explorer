import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { Paper, WorksPage, WorksQuery } from '../../../core/models/openalex.models';
import { ApiError } from '../../../core/models/api-error';
import { FIRST_CURSOR, OpenAlexService } from '../../../core/services/openalex.service';
import { PaperCard } from '../paper-card/paper-card';
import { PaperDetails } from '../paper-details/paper-details';
import { PaperCardSkeleton } from '../paper-card-skeleton/paper-card-skeleton';
import { ErrorState } from '../error-state/error-state';
import { CatalogFilters } from '../catalog-filters/catalog-filters';
import { ThemeToggle } from '../../../shared/components/theme-toggle/theme-toggle';

export const SEARCH_TOPIC = 'retrieval augmented generation';
export const PAGE_SIZE = 12;

export const DEFAULT_QUERY: WorksQuery = {
  search: SEARCH_TOPIC,
  yearFrom: null,
  yearTo: null,
  sort: 'relevance',
};

/** `loading`: first page; `loading-more`: next page, the loaded cards stay visible. */
type LoadState = 'loading' | 'error' | 'ready' | 'loading-more' | 'more-error';

@Component({
  selector: 'app-catalog-page',
  imports: [DecimalPipe, PaperCard, PaperDetails, PaperCardSkeleton, ErrorState, CatalogFilters, ThemeToggle],
  templateUrl: './catalog-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogPage implements OnInit {
  private readonly openAlex = inject(OpenAlexService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  protected readonly skeletons = Array.from({ length: PAGE_SIZE }, (_, i) => i);
  protected readonly query = signal<WorksQuery>(DEFAULT_QUERY);
  protected readonly state = signal<LoadState>('loading');
  protected readonly papers = signal<Paper[]>([]);
  protected readonly total = signal(0);
  protected readonly error = signal<ApiError | null>(null);
  /** The paper shown in the modal window; null when the window is closed. */
  protected readonly selected = signal<Paper | null>(null);
  /** Cursor for the next page; null after the last page. */
  private readonly nextCursor = signal<string | null>(null);
  /** Works received so far, duplicates included, so skipped duplicates cannot keep "Load more" alive. */
  private readonly fetched = signal(0);

  protected readonly hasMore = computed(() => this.nextCursor() !== null && this.fetched() < this.total());

  ngOnInit(): void {
    this.load();
  }

  protected applyFilters(query: WorksQuery): void {
    this.query.set(query);
    this.load();
  }

  protected resetFilters(): void {
    // A new object, so the form resets its fields even when the default query is already applied.
    this.applyFilters({ ...DEFAULT_QUERY });
  }

  /** Loads the first page for the current query and replaces the list. */
  protected load(): void {
    this.state.set('loading');
    this.fetch(FIRST_CURSOR, (result) => {
      this.papers.set(result.papers);
      this.fetched.set(result.papers.length);
      this.total.set(result.total);
    });
  }

  /** Loads the next page and appends it. */
  protected loadMore(): void {
    const cursor = this.nextCursor();
    if (cursor === null) {
      return;
    }
    this.state.set('loading-more');
    this.fetch(cursor, (result) => {
      // Defensive: never show the same paper twice.
      const shown = new Set(this.papers().map((p) => p.id));
      this.papers.update((papers) => [...papers, ...result.papers.filter((p) => !shown.has(p.id))]);
      this.fetched.update((n) => n + result.papers.length);
      this.total.set(result.total);
    });
  }

  private fetch(cursor: string, apply: (result: WorksPage) => void): void {
    const more = cursor !== FIRST_CURSOR;
    this.request?.unsubscribe();
    this.request = this.openAlex
      .getWorks(this.query(), cursor, PAGE_SIZE)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          apply(result);
          // Set only on success, so Retry after a failed Load more asks for the same page.
          this.nextCursor.set(result.nextCursor);
          this.state.set('ready');
        },
        error: (error: ApiError) => {
          this.error.set(error);
          this.state.set(more ? 'more-error' : 'error');
        },
      });
  }
}
