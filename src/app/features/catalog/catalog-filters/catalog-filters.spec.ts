import { TestBed } from '@angular/core/testing';
import { WorksQuery } from '../../../core/models/openalex.models';
import { CatalogFilters, parseYear, SUGGESTED_QUERIES } from './catalog-filters';

const query: WorksQuery = { search: 'rag', yearFrom: null, yearTo: null, sort: 'relevance' };

describe('parseYear', () => {
  it('returns null for an empty field and the number for a valid year', () => {
    expect(parseYear('  ', 2027)).toBeNull();
    expect(parseYear('2020', 2027)).toBe(2020);
  });

  it('returns NaN for years out of range or not whole numbers', () => {
    expect(parseYear('999', 2027)).toBeNaN();
    expect(parseYear('2028', 2027)).toBeNaN();
    expect(parseYear('2020.5', 2027)).toBeNaN();
  });

  it('returns NaN for text that is not exactly four digits', () => {
    expect(parseYear('2020-', 2027)).toBeNaN();
    expect(parseYear('1e3', 2027)).toBeNaN();
    expect(parseYear('-', 2027)).toBeNaN();
    expect(parseYear('+2020', 2027)).toBeNaN();
  });
});

describe('CatalogFilters', () => {
  async function create(initial: WorksQuery = query) {
    const fixture = TestBed.createComponent(CatalogFilters);
    fixture.componentRef.setInput('query', initial);
    const applied: WorksQuery[] = [];
    let resets = 0;
    fixture.componentInstance.apply.subscribe((q) => applied.push(q));
    fixture.componentInstance.reset.subscribe(() => resets++);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const field = <T extends HTMLElement>(name: string) => el.querySelector(`[name="${name}"]`) as T;
    const type = async (name: string, value: string) => {
      const input = field<HTMLInputElement>(name);
      input.value = value;
      input.dispatchEvent(new Event(name === 'sort' ? 'change' : 'input'));
      await fixture.whenStable();
    };
    const submit = async () => {
      el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await fixture.whenStable();
    };
    return { fixture, el, field, type, submit, applied, resets: () => resets };
  }

  it('shows the current query in the fields', async () => {
    const { field } = await create({ search: 'llm', yearFrom: 2020, yearTo: null, sort: 'cited' });
    expect(field<HTMLInputElement>('search').value).toBe('llm');
    expect(field<HTMLInputElement>('yearFrom').value).toBe('2020');
    expect(field<HTMLInputElement>('yearTo').value).toBe('');
    expect(field<HTMLSelectElement>('sort').value).toBe('cited');
  });

  it('emits the edited query only on submit', async () => {
    const { type, submit, applied } = await create();
    await type('search', '  graph rag ');
    await type('yearFrom', '2021');
    await type('yearTo', '2023');
    await type('sort', 'newest');
    expect(applied).toEqual([]);

    await submit();
    expect(applied).toEqual([{ search: 'graph rag', yearFrom: 2021, yearTo: 2023, sort: 'newest' }]);
  });

  it('blocks submit and shows an error when "From year" is after "To year"', async () => {
    const { el, type, submit, applied } = await create();
    await type('yearFrom', '2024');
    await type('yearTo', '2020');
    expect(el.querySelector('[data-testid="year-error"]')?.textContent).toContain('must not be after');
    expect((el.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(true);

    await submit();
    expect(applied).toEqual([]);
  });

  it('shows an error instead of dropping a mistyped year', async () => {
    const { el, type, submit, applied } = await create();
    await type('yearFrom', '2020-');
    expect(el.querySelector('[data-testid="year-error"]')?.textContent).toContain('Enter a year between 1000');
    await submit();
    expect(applied).toEqual([]);
  });

  it('shows an error for a year out of range', async () => {
    const { el, type } = await create();
    await type('yearTo', '200');
    expect(el.querySelector('[data-testid="year-error"]')?.textContent).toContain('Enter a year between 1000');
  });

  it('emits reset when Reset is clicked', async () => {
    const { el, resets } = await create();
    (el.querySelector('button[type="button"]') as HTMLButtonElement).click();
    expect(resets()).toBe(1);
  });

  it('resets the fields when a new query arrives', async () => {
    const { fixture, field, type } = await create();
    await type('search', 'draft');
    fixture.componentRef.setInput('query', { ...query });
    await fixture.whenStable();
    expect(field<HTMLInputElement>('search').value).toBe('rag');
  });

  const suggestionButtons = (el: HTMLElement) =>
    [...el.querySelectorAll('[data-testid="suggestion"]')] as HTMLButtonElement[];

  it('renders all suggested queries', async () => {
    const { el } = await create();
    expect(suggestionButtons(el).map((b) => b.textContent!.trim())).toEqual([...SUGGESTED_QUERIES]);
  });

  it('searches for a suggestion with the current year and sort fields', async () => {
    const { fixture, el, type, field, applied } = await create();
    await type('search', 'draft text');
    await type('yearFrom', '2022');
    await type('sort', 'cited');
    const button = suggestionButtons(el).find((b) => b.textContent!.trim() === 'LLM agents')!;
    button.click();
    await fixture.whenStable();
    expect(applied).toEqual([{ search: 'LLM agents', yearFrom: 2022, yearTo: null, sort: 'cited' }]);
    expect(field<HTMLInputElement>('search').value).toBe('LLM agents');
  });

  it('marks the suggestion that matches the applied search', async () => {
    const { el } = await create({ ...query, search: 'vector databases' });
    const pressed = suggestionButtons(el).filter((b) => b.getAttribute('aria-pressed') === 'true');
    expect(pressed.map((b) => b.textContent!.trim())).toEqual(['vector databases']);
  });

  it('disables the suggestions while there is a year error', async () => {
    const { el, type } = await create();
    await type('yearFrom', '2024');
    await type('yearTo', '2020');
    expect(suggestionButtons(el).every((b) => b.disabled)).toBe(true);
  });
});
