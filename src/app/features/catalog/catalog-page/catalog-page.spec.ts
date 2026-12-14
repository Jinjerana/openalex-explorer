import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { OpenAlexWork } from '../../../core/models/openalex.models';
import { OPENALEX_WORKS_URL } from '../../../core/services/openalex.service';
import { CatalogPage, PAGE_SIZE } from './catalog-page';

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
});
