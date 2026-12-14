import { TestBed } from '@angular/core/testing';
import { Paper } from '../../../core/models/openalex.models';
import { PaperCard } from './paper-card';

const paper = (overrides: Partial<Paper> = {}): Paper => ({
  id: 'W1',
  title: 'Retrieval-Augmented Generation for Knowledge-Intensive Tasks',
  year: 2020,
  authors: ['Patrick Lewis', 'Ethan Perez', 'Aleksandra Piktus'],
  authorsTruncated: true,
  citationCount: 1234,
  isOpenAccess: true,
  abstractPreview: 'Large pre-trained language models…',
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
  it('renders title, year, authors, abstract and citation count', async () => {
    const el = await render(paper());
    expect(el.querySelector('h2')?.textContent).toContain('Retrieval-Augmented Generation');
    expect(el.textContent).toContain('2020');
    expect(el.querySelector('[data-testid="authors"]')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Patrick Lewis, Ethan Perez, Aleksandra Piktus, et al.',
    );
    expect(el.textContent).toContain('Large pre-trained language models…');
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
    const el = await render(paper({ authors: [], abstractPreview: '', year: null, citationCount: 1 }));
    expect(el.textContent).toContain('Unknown authors');
    expect(el.textContent).toContain('No abstract available.');
    expect(el.textContent).toContain('Year unknown');
    expect(el.textContent).toContain('1 citation');
    expect(el.textContent).not.toContain('1 citations');
  });

  it('opens the paper link in a new tab', async () => {
    const link = (await render(paper())).querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('https://doi.org/10.1/abc');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });
});
