import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { Paper } from '../../../core/models/openalex.models';
import { ApiError } from '../../../core/models/api-error';
import { OpenAlexService } from '../../../core/services/openalex.service';
import { PaperCard } from '../paper-card/paper-card';
import { PaperCardSkeleton } from '../paper-card-skeleton/paper-card-skeleton';
import { ErrorState } from '../error-state/error-state';

export const SEARCH_TOPIC = 'retrieval augmented generation';
export const PAGE_SIZE = 12;

type LoadState = 'loading' | 'error' | 'ready';

@Component({
  selector: 'app-catalog-page',
  imports: [PaperCard, PaperCardSkeleton, ErrorState],
  templateUrl: './catalog-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogPage implements OnInit {
  private readonly openAlex = inject(OpenAlexService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  protected readonly topic = SEARCH_TOPIC;
  protected readonly skeletons = Array.from({ length: PAGE_SIZE }, (_, i) => i);
  protected readonly state = signal<LoadState>('loading');
  protected readonly papers = signal<Paper[]>([]);
  protected readonly error = signal<ApiError | null>(null);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.request?.unsubscribe();
    this.state.set('loading');
    this.request = this.openAlex
      .getWorks(SEARCH_TOPIC, PAGE_SIZE)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (papers) => {
          this.papers.set(papers);
          this.state.set('ready');
        },
        error: (error: ApiError) => {
          this.error.set(error);
          this.state.set('error');
        },
      });
  }
}
