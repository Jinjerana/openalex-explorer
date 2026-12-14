import { TestBed } from '@angular/core/testing';
import { Paper } from '../../../core/models/openalex.models';
import { PaperCard } from './paper-card';

const paper = (overrides: Partial<Paper> = {}): Paper => ({
  id: 'W1',
  title: 'Retrieval-Augmented Generation for Knowledge-Intensive Tasks',
  year: 2020,
  authors: ['Patrick Lewis', 'Ethan Perez', 'Aleksandra Piktus'],
  authorsTruncated: true,
  allAuthors: ['Patrick Lewis', 'Ethan Perez', 'Aleksandra Piktus', 'Fabio Petroni'],
  citationCount: 1234,
  isOpenAccess: true,
  abstract: 'Large pre-trained language models.',
  url: 'https://doi.org/10.1/abc',
  ...overrides,
});

async function render(p: Paper): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(PaperCard);
  fixture.componentRef.setInput('paper', p);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('PaperCard', () => {
  it('renders title, year, authors and citation count, but no abstract', async () => {
    const el = await render(paper());
    expect(el.querySelector('h2')?.textContent).toContain('Retrieval-Augmented Generation');
    expect(el.textContent).toContain('2020');
    expect(el.querySelector('[data-testid="authors"]')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Patrick Lewis, Ethan Perez, Aleksandra Piktus, et al.',
    );
    expect(el.textContent).not.toContain('Large pre-trained');
    expect(el.textContent).toContain('1,234 citations');
  });

  it('shows the Open Access badge only for open access papers', async () => {
    expect((await render(paper({ isOpenAccess: true }))).querySelector('[data-testid="oa-badge"]')).not.toBeNull();
    expect((await render(paper({ isOpenAccess: false }))).querySelector('[data-testid="oa-badge"]')).toBeNull();
  });

  it('omits "et al." when the author list is complete', async () => {
    const el = await render(paper({ authorsTruncated: false }));
    expect(el.querySelector('[data-testid="authors"]')?.textContent).not.toContain('et al.');
  });

  it('shows fallbacks for missing data', async () => {
    const el = await render(paper({ authors: [], year: null, citationCount: 1 }));
    expect(el.textContent).toContain('Unknown authors');
    expect(el.textContent).toContain('Year unknown');
    expect(el.textContent).toContain('1 citation');
    expect(el.textContent).not.toContain('1 citations');
  });

  it('emits `open` when the title button is clicked', async () => {
    const fixture = TestBed.createComponent(PaperCard);
    fixture.componentRef.setInput('paper', paper());
    let opened = 0;
    fixture.componentInstance.open.subscribe(() => opened++);
    await fixture.whenStable();
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    expect(opened).toBe(1);
  });
});
