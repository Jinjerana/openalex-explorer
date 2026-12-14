import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of, tap, throwError } from 'rxjs';
import {
  OpenAlexResponse,
  OpenAlexWork,
  Paper,
  SortOrder,
  WorksPage,
  WorksQuery,
} from '../models/openalex.models';
import { toApiError } from '../models/api-error';
import { ResponseCache } from './response-cache';
import { invertedIndexToText } from '../../shared/utils/abstract.util';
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
   * Returns one page of papers from the cache when the same request ran in the last few minutes;
   * otherwise asks the API. Fails with an `ApiError`.
   */
  getWorks(query: WorksQuery, cursor = FIRST_CURSOR, perPage = 12): Observable<WorksPage> {
    const params = worksParams(query, cursor, perPage);
    // Change the version when `Paper` changes, so entries with the old shape are not used.
    const cacheKey = `v2:${OPENALEX_WORKS_URL}?${params.toString()}`;

    const cached = this.cache.get<WorksPage>(cacheKey);
    if (cached) {
      return of(cached);
    }
    return this.http.get<OpenAlexResponse>(OPENALEX_WORKS_URL, { params }).pipe(
      map(
        (response): WorksPage => ({
          papers: response.results.map(toPaper),
          total: response.meta.count,
          nextCursor: response.meta.next_cursor ?? null,
        }),
      ),
      tap((result) => this.cache.set(cacheKey, result)),
      catchError((error: unknown) => throwError(() => toApiError(error))),
    );
  }
}

/**
 * Cursor paging: `*` asks for the first page; each response gives the cursor for the next one.
 * Unlike `page=N`, it has no 10,000-result limit, and the next page always continues the page
 * the user sees, even when that page came from the cache.
 * OpenAlex allows a cursor past the first page only with an API key.
 * See https://docs.openalex.org/how-to-use-the-api/get-lists-of-entities/paging
 */
export const FIRST_CURSOR = '*';

/** Builds the OpenAlex query params: search, year filter, sort and paging. */
export function worksParams(query: WorksQuery, cursor: string, perPage: number): HttpParams {
  const search = query.search.trim();
  let params = new HttpParams();
  if (search) {
    params = params.set('search', search);
  }
  const yearFilter = publicationYearFilter(query.yearFrom, query.yearTo);
  if (yearFilter) {
    params = params.set('filter', yearFilter);
  }
  const sort = sortParam(query.sort, !!search);
  if (sort) {
    params = params.set('sort', sort);
  }
  return params.set('cursor', cursor).set('per-page', perPage).set('select', WORK_FIELDS);
}

function publicationYearFilter(from: number | null, to: number | null): string | null {
  if (from !== null && to !== null) {
    return `publication_year:${from}-${to}`;
  }
  if (from !== null) {
    return `publication_year:>${from - 1}`;
  }
  if (to !== null) {
    return `publication_year:<${to + 1}`;
  }
  return null;
}

/** OpenAlex rejects `relevance_score` without search text, so relevance then uses the default order. */
function sortParam(sort: SortOrder, hasSearch: boolean): string | null {
  switch (sort) {
    case 'cited':
      return 'cited_by_count:desc';
    case 'newest':
      return 'publication_date:desc';
    case 'relevance':
      return hasSearch ? 'relevance_score:desc' : null;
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
    allAuthors: mainAuthors(work.authorships, Infinity).names,
    citationCount: work.cited_by_count ?? 0,
    isOpenAccess: work.open_access?.is_oa ?? false,
    abstract: stripTags(invertedIndexToText(work.abstract_inverted_index)),
    // `||` also skips an empty DOI string, which would otherwise link back to the app.
    url: work.doi?.trim() || work.id,
  };
}
