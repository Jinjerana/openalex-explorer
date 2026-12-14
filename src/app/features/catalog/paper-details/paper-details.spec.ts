import { TestBed } from '@angular/core/testing';
import { Paper } from '../../../core/models/openalex.models';
import { stubDialog } from '../../../shared/testing/dialog.stub';
import { PaperDetails } from './paper-details';

const paper = (overrides: Partial<Paper> = {}): Paper => ({
  id: 'W1',
  title: 'Retrieval-Augmented Generation',
  year: 2020,
  authors: ['A', 'B', 'C'],
  authorsTruncated: true,
  allAuthors: ['A', 'B', 'C', 'D'],
  citationCount: 1234,
  isOpenAccess: true,
  abstract: 'Large pre-trained language models.',
  url: 'https://doi.org/10.1/abc',
  ...overrides,
});

async function render(p = paper()) {
  const fixture = TestBed.createComponent(PaperDetails);
  fixture.componentRef.setInput('paper', p);
  let closed = 0;
  fixture.componentInstance.closed.subscribe(() => closed++);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const text = (id: string) => el.querySelector(`[data-testid="${id}"]`)?.textContent?.trim();
  return { el, text, dialog: el.querySelector('dialog') as HTMLDialogElement, closedCount: () => closed };
}

const fire = (target: Element, type: string) => target.dispatchEvent(new MouseEvent(type, { bubbles: true }));

describe('PaperDetails', () => {
  stubDialog();

  it('opens with the title, all authors, the abstract and the paper link', async () => {
    const { el, text, dialog } = await render();
    expect(dialog.open).toBe(true);
    expect(el.querySelector('h2')?.textContent?.trim()).toBe('Retrieval-Augmented Generation');
    expect(text('details-authors')).toBe('A, B, C, D');
    expect(text('details-abstract')).toBe('Large pre-trained language models.');
    const link = el.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('https://doi.org/10.1/abc');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });

  it('shows fallback texts for missing authors and abstract', async () => {
    const { el, text } = await render(paper({ allAuthors: [], abstract: '' }));
    expect(text('details-authors')).toBe('Unknown authors');
    expect(text('details-abstract')).toBe('No abstract available.');
    expect(el.textContent).not.toMatch(/undefined|null/);
  });

  it('closes with the Close button', async () => {
    const { el, dialog, closedCount } = await render();
    (el.querySelector('button[aria-label="Close"]') as HTMLButtonElement).click();
    expect(dialog.open).toBe(false);
    expect(closedCount()).toBe(1);
  });

  it('closes on a click on the backdrop', async () => {
    const { dialog, closedCount } = await render();
    fire(dialog, 'mousedown');
    fire(dialog, 'mouseup');
    fire(dialog, 'click');
    expect(closedCount()).toBe(1);
  });

  it('stays open on a click inside', async () => {
    const { el, closedCount } = await render();
    fire(el.querySelector('h2')!, 'mousedown');
    fire(el.querySelector('h2')!, 'mouseup');
    fire(el.querySelector('h2')!, 'click');
    expect(closedCount()).toBe(0);
  });

  it('stays open when a press inside is released outside', async () => {
    const { el, dialog, closedCount } = await render();
    fire(el.querySelector('h2')!, 'mousedown');
    fire(dialog, 'mouseup');
    fire(dialog, 'click');
    expect(closedCount()).toBe(0);
  });

  it('stays open when a press outside is released inside', async () => {
    const { el, dialog, closedCount } = await render();
    fire(dialog, 'mousedown');
    fire(el.querySelector('h2')!, 'mouseup');
    fire(dialog, 'click');
    expect(closedCount()).toBe(0);
  });
});
