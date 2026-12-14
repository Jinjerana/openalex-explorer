import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { OpenAlexWork } from '../../../core/models/openalex.models';
import { OPENALEX_WORKS_URL } from '../../../core/services/openalex.service';
import { stubDialog } from '../../../shared/testing/dialog.stub';
import { CatalogPage, PAGE_SIZE, SEARCH_TOPIC } from './catalog-page';

const work = (id: string): OpenAlexWork => ({
  id,
  doi: null,
  display_name: `Paper ${id}`,
  publication_year: 2024,
  authorships: [],
  cited_by_count: 0,
  open_access: { is_oa: false },
  abstract_inverted_index: null,
});

describe('CatalogPage', () => {
  stubDialog();

  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [CatalogPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function create() {
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  }

  const expectRequest = () => http.expectOne((r) => r.url === OPENALEX_WORKS_URL);

  it('shows skeleton cards while loading', async () => {
    const fixture = await create();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('app-paper-card-skeleton').length).toBe(PAGE_SIZE);
    expectRequest();
  });

  it('renders a card for each paper', async () => {
    const fixture = await create();
    expectRequest().flush({ meta: { count: 2, page: 1, per_page: 12 }, results: [work('W1'), work('W2')] });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('app-paper-card').length).toBe(2);
    expect(el.querySelector('app-paper-card-skeleton')).toBeNull();
  });

  it('opens the details of the clicked paper and removes them on close', async () => {
    const fixture = await create();
    expectRequest().flush({ meta: { count: 2, page: 1, per_page: 12 }, results: [work('W1'), work('W2')] });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('dialog')).toBeNull();

    el.querySelectorAll<HTMLButtonElement>('app-paper-card button')[1].click();
    await fixture.whenStable();
    expect(el.querySelector('dialog h2')?.textContent).toContain('Paper W2');

    el.querySelector<HTMLButtonElement>('dialog button[aria-label="Close"]')!.click();
    await fixture.whenStable();
    expect(el.querySelector('dialog')).toBeNull();
  });

  it('shows an empty message when there are no results', async () => {
    const fixture = await create();
    expectRequest().flush({ meta: { count: 0, page: 1, per_page: 12 }, results: [] });
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No papers found.');
  });

  it('shows the rate-limit message with the wait time from OpenAlex', async () => {
    const fixture = await create();
    expectRequest().flush({ retryAfter: 40 }, { status: 429, statusText: 'Too Many Requests' });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('OpenAlex rate limit reached. Please try again in 40 s.');
    expect((el.querySelector('[role="alert"] button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows an error with a Retry button that reloads the papers', async () => {
    const fixture = await create();
    expectRequest().flush('fail', { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('OpenAlex returned an error (HTTP 500)');

    (el.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelectorAll('app-paper-card-skeleton').length).toBe(PAGE_SIZE);

    expectRequest().flush({ meta: { count: 1, page: 1, per_page: 12 }, results: [work('W1')] });
    await fixture.whenStable();
    expect(el.querySelector('[role="alert"]')).toBeNull();
    expect(el.querySelectorAll('app-paper-card').length).toBe(1);
  });

  const page = (ids: string[], count: number, nextCursor: string | null = null) => ({
    meta: { count, page: null, per_page: 12, next_cursor: nextCursor },
    results: ids.map(work),
  });

  it('loads the default topic with relevance sort on start', async () => {
    await create();
    const req = expectRequest();
    expect(req.request.params.get('search')).toBe(SEARCH_TOPIC);
    expect(req.request.params.get('sort')).toBe('relevance_score:desc');
    expect(req.request.params.get('cursor')).toBe('*');
  });

  it('reloads from page 1 with the applied filters', async () => {
    const fixture = await create();
    expectRequest().flush(page(['W1'], 1));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const search = el.querySelector('[name="search"]') as HTMLInputElement;
    search.value = 'graph rag';
    search.dispatchEvent(new Event('input'));
    const from = el.querySelector('[name="yearFrom"]') as HTMLInputElement;
    from.value = '2022';
    from.dispatchEvent(new Event('input'));
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();

    const req = expectRequest();
    expect(req.request.params.get('search')).toBe('graph rag');
    expect(req.request.params.get('filter')).toBe('publication_year:>2021');
    expect(req.request.params.get('cursor')).toBe('*');
    req.flush(page(['W9'], 1));
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="topic"]')?.textContent).toContain('graph rag');
    expect(el.querySelectorAll('app-paper-card').length).toBe(1);
  });

  it('appends the next page on Load more and hides the button at the end', async () => {
    const fixture = await create();
    expectRequest().flush(page(['W1', 'W2'], 3, 'c1'));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="result-count"]')?.textContent).toContain('Showing 2 of 3 papers');

    (el.querySelector('[data-testid="load-more"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelectorAll('app-paper-card').length).toBe(2);
    expect(el.querySelectorAll('app-paper-card-skeleton').length).toBe(PAGE_SIZE);

    const req = expectRequest();
    expect(req.request.params.get('cursor')).toBe('c1');
    req.flush(page(['W3'], 3, null));
    await fixture.whenStable();
    expect(el.querySelectorAll('app-paper-card').length).toBe(3);
    expect(el.querySelector('[data-testid="load-more"]')).toBeNull();
  });

  it('keeps the loaded cards when Load more fails, and Retry loads the same page', async () => {
    const fixture = await create();
    expectRequest().flush(page(['W1'], 5, 'c1'));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    (el.querySelector('[data-testid="load-more"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expectRequest().flush('fail', { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    expect(el.querySelectorAll('app-paper-card').length).toBe(1);
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('HTTP 500');

    (el.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    await fixture.whenStable();
    const req = expectRequest();
    expect(req.request.params.get('cursor')).toBe('c1');
    req.flush(page(['W2'], 5, 'c2'));
    await fixture.whenStable();
    expect(el.querySelector('[role="alert"]')).toBeNull();
    expect(el.querySelectorAll('app-paper-card').length).toBe(2);
  });

  it('shows "All papers" and no Load more when the search is empty and nothing matches', async () => {
    const fixture = await create();
    expectRequest().flush(page(['W1'], 1));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const search = el.querySelector('[name="search"]') as HTMLInputElement;
    search.value = '';
    search.dispatchEvent(new Event('input'));
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    const req = expectRequest();
    expect(req.request.params.has('search')).toBe(false);
    expect(req.request.params.has('sort')).toBe(false);
    req.flush(page([], 0));
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="topic"]')?.textContent).toContain('All papers');
    expect(el.textContent).toContain('No papers found.');
    expect(el.querySelector('[data-testid="load-more"]')).toBeNull();
  });

  it('searches from page 1 when a suggested query is clicked', async () => {
    const fixture = await create();
    expectRequest().flush(page(['W1', 'W2'], 30, 'c1'));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('[data-testid="load-more"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expectRequest().flush(page(['W3'], 30, 'c2'));
    await fixture.whenStable();

    const suggestion = [...el.querySelectorAll('[data-testid="suggestion"]')].find(
      (b) => b.textContent!.trim() === 'prompt engineering',
    ) as HTMLButtonElement;
    suggestion.click();
    await fixture.whenStable();

    const req = expectRequest();
    expect(req.request.params.get('search')).toBe('prompt engineering');
    expect(req.request.params.get('cursor')).toBe('*');
    req.flush(page(['W7'], 1));
    await fixture.whenStable();
    expect(el.querySelectorAll('app-paper-card').length).toBe(1);
    expect(el.querySelector('[data-testid="topic"]')?.textContent).toContain('prompt engineering');
  });

  it('hides Load more when OpenAlex returns no next cursor', async () => {
    const fixture = await create();
    expectRequest().flush(page(['W1'], 50, null));
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="load-more"]')).toBeNull();
  });

  it('hides Load more once all works were received, even if some were duplicates', async () => {
    const ids = Array.from({ length: 12 }, (_, i) => `W${i + 1}`);
    const fixture = await create();
    expectRequest().flush(page(ids, 13, 'c1'));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    (el.querySelector('[data-testid="load-more"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    // The 13th work is a duplicate of one already shown, but OpenAlex still offers a cursor.
    expectRequest().flush(page(['W1'], 13, 'c2'));
    await fixture.whenStable();
    expect(el.querySelectorAll('app-paper-card').length).toBe(12);
    expect(el.querySelector('[data-testid="load-more"]')).toBeNull();
  });

  it('continues from a cached first page with that page\'s cursor', async () => {
    const first = await create();
    expectRequest().flush(page(['W1'], 30, 'cached-c1'));
    await first.whenStable();
    first.destroy();

    // Same query again: page 1 comes from the cache, so no request is sent.
    const fixture = await create();
    http.expectNone((r) => r.url === OPENALEX_WORKS_URL);
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('[data-testid="load-more"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(expectRequest().request.params.get('cursor')).toBe('cached-c1');
  });
});
