import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { OpenAlexWork, Paper } from '../models/openalex.models';
import { OPENALEX_WORKS_URL, OpenAlexService, toPaper, WORK_FIELDS } from './openalex.service';
import { ApiError } from '../models/api-error';
import { CACHE_TTL_MS } from './response-cache';

const work = (overrides: Partial<OpenAlexWork> = {}): OpenAlexWork => ({
  id: 'https://openalex.org/W1',
  doi: 'https://doi.org/10.1/abc',
  display_name: 'A paper',
  publication_year: 2024,
  authorships: [
    { author: { id: 'A1', display_name: 'Ada Lovelace' } },
    { author: { id: 'A2', display_name: 'Alan Turing' } },
  ],
  cited_by_count: 42,
  open_access: { is_oa: true },
  abstract_inverted_index: { Hello: [0], world: [1] },
  ...overrides,
});

describe('OpenAlexService', () => {
  let service: OpenAlexService;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(OpenAlexService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requests works with search, page size and selected fields', () => {
    service.getWorks('retrieval augmented generation', 12).subscribe();
    const req = http.expectOne((r) => r.url === OPENALEX_WORKS_URL);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('search')).toBe('retrieval augmented generation');
    expect(req.request.params.get('per-page')).toBe('12');
    expect(req.request.params.get('select')).toBe(WORK_FIELDS);
    req.flush({ meta: { count: 0, page: 1, per_page: 12 }, results: [] });
  });

  it('maps works to papers', () => {
    let papers: Paper[] = [];
    service.getWorks('x').subscribe((p) => (papers = p));
    http.expectOne(() => true).flush({ meta: { count: 1, page: 1, per_page: 12 }, results: [work()] });

    expect(papers).toEqual([
      {
        id: 'https://openalex.org/W1',
        title: 'A paper',
        year: 2024,
        authors: ['Ada Lovelace', 'Alan Turing'],
        authorsTruncated: false,
        citationCount: 42,
        isOpenAccess: true,
        abstractPreview: 'Hello world',
        url: 'https://doi.org/10.1/abc',
      },
    ]);
  });

  it('falls back to the OpenAlex URL and safe defaults when fields are missing', () => {
    let papers: Paper[] = [];
    service.getWorks('x').subscribe((p) => (papers = p));
    http.expectOne(() => true).flush({
      meta: { count: 1, page: 1, per_page: 12 },
      results: [
        work({
          doi: null,
          display_name: null,
          cited_by_count: null,
          open_access: null,
          abstract_inverted_index: null,
        }),
      ],
    });

    expect(papers[0].url).toBe('https://openalex.org/W1');
    expect(papers[0].title).toBe('Untitled');
    expect(papers[0].citationCount).toBe(0);
    expect(papers[0].isOpenAccess).toBe(false);
    expect(papers[0].abstractPreview).toBe('');
  });

  it('removes markup from titles', () => {
    const paper = toPaper(work({ display_name: 'Detection of H<sub>2</sub>O in <i>vivo</i> &amp; more' }));
    expect(paper.title).toBe('Detection of H2O in vivo & more');
  });

  it('removes JATS markup from abstracts', () => {
    const paper = toPaper(
      work({ abstract_inverted_index: { '<jats:p>Large': [0], 'language': [1], 'models</jats:p>': [2] } }),
    );
    expect(paper.abstractPreview).toBe('Large language models');
  });

  it('falls back to the OpenAlex URL when the DOI is an empty string', () => {
    expect(toPaper(work({ doi: '' })).url).toBe('https://openalex.org/W1');
    expect(toPaper(work({ doi: '   ' })).url).toBe('https://openalex.org/W1');
  });

  it('turns HTTP errors into an ApiError', () => {
    let error: ApiError | undefined;
    service.getWorks('x').subscribe({ error: (e: ApiError) => (error = e) });
    http.expectOne(() => true).flush('fail', { status: 500, statusText: 'Server Error' });
    expect(error).toEqual({ kind: 'other', status: 500 });
  });

  it('reports a rate limit with the wait time from OpenAlex', () => {
    let error: ApiError | undefined;
    service.getWorks('x').subscribe({ error: (e: ApiError) => (error = e) });
    http
      .expectOne(() => true)
      .flush({ error: 'Rate limit exceeded', retryAfter: 40 }, { status: 429, statusText: 'Too Many Requests' });
    expect(error).toEqual({ kind: 'rate-limit', retryAfterSeconds: 40 });
  });

  it('serves a repeated request from the cache without calling the API', () => {
    const body = { meta: { count: 1, page: 1, per_page: 12 }, results: [work()] };
    let first: Paper[] = [];
    let second: Paper[] = [];
    service.getWorks('x').subscribe((p) => (first = p));
    http.expectOne(() => true).flush(body);

    service.getWorks('x').subscribe((p) => (second = p));
    http.expectNone(() => true);
    expect(second).toEqual(first);
  });

  it('does not share cache entries between different requests', () => {
    service.getWorks('x').subscribe();
    http.expectOne(() => true).flush({ meta: { count: 0, page: 1, per_page: 12 }, results: [] });
    service.getWorks('y').subscribe();
    http.expectOne((r) => r.params.get('search') === 'y').flush({ meta: { count: 0, page: 1, per_page: 12 }, results: [] });
  });

  it('does not cache errors, so Retry calls the API again', () => {
    service.getWorks('x').subscribe({ error: () => undefined });
    http.expectOne(() => true).flush('fail', { status: 500, statusText: 'Server Error' });
    service.getWorks('x').subscribe();
    http.expectOne(() => true).flush({ meta: { count: 0, page: 1, per_page: 12 }, results: [] });
  });

  it('calls the API again after the cache entry expires', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    try {
      service.getWorks('x').subscribe();
      http.expectOne(() => true).flush({ meta: { count: 0, page: 1, per_page: 12 }, results: [] });
      now.mockReturnValue(1_000_000 + CACHE_TTL_MS + 1);
      service.getWorks('x').subscribe();
      http.expectOne(() => true).flush({ meta: { count: 0, page: 1, per_page: 12 }, results: [] });
    } finally {
      now.mockRestore();
    }
  });
});
