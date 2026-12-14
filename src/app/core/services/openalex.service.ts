import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of, tap, throwError } from 'rxjs';
import { OpenAlexResponse, OpenAlexWork, Paper } from '../models/openalex.models';
import { toApiError } from '../models/api-error';
import { ResponseCache } from './response-cache';
import { invertedIndexToText, truncateText } from '../../shared/utils/abstract.util';
import { mainAuthors } from '../../shared/utils/authors.util';
import { stripTags } from '../../shared/utils/markup.util';

/**
 * All requests go to our own `/api` path. A proxy forwards them to https://api.openalex.org
 * and adds the API key: proxy.conf.mjs with `npm start`, server/server.mjs in production.
 */
export const OPENALEX_WORKS_URL = '/api/works';

/** Only these fields are requested, which keeps the response small. */
export const WORK_FIELDS = [
  'id',
  'doi',
  'display_name',
  'publication_year',
  'authorships',
  'cited_by_count',
  'open_access',
  'abstract_inverted_index',
].join(',');

@Injectable({ providedIn: 'root' })
export class OpenAlexService {
  private readonly http = inject(HttpClient);
  private readonly cache = inject(ResponseCache);

  /**
   * Returns papers from the cache when the same request ran in the last few minutes;
   * otherwise asks the API. Fails with an `ApiError`.
   */
  getWorks(search: string, perPage = 12): Observable<Paper[]> {
    const params = new HttpParams()
      .set('search', search)
      .set('per-page', perPage)
      .set('select', WORK_FIELDS);
    const cacheKey = `${OPENALEX_WORKS_URL}?${params.toString()}`;

    const cached = this.cache.get<Paper[]>(cacheKey);
    if (cached) {
      return of(cached);
    }
    return this.http.get<OpenAlexResponse>(OPENALEX_WORKS_URL, { params }).pipe(
      map((response) => response.results.map(toPaper)),
      tap((papers) => this.cache.set(cacheKey, papers)),
      catchError((error: unknown) => throwError(() => toApiError(error))),
    );
  }
}

export function toPaper(work: OpenAlexWork): Paper {
  const authors = mainAuthors(work.authorships);
  return {
    id: work.id,
    title: stripTags(work.display_name) || 'Untitled',
    year: work.publication_year,
    authors: authors.names,
    authorsTruncated: authors.truncated,
    citationCount: work.cited_by_count ?? 0,
    isOpenAccess: work.open_access?.is_oa ?? false,
    abstractPreview: truncateText(stripTags(invertedIndexToText(work.abstract_inverted_index))),
    // `||` also skips an empty DOI string, which would otherwise link back to the app.
    url: work.doi?.trim() || work.id,
  };
}
