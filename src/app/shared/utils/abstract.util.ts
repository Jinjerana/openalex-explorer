import { AbstractInvertedIndex } from '../../core/models/openalex.models';

/**
 * Rebuilds plain text from an OpenAlex `abstract_inverted_index`.
 * Each word is placed at every position listed for it, then the words are joined in order.
 */
export function invertedIndexToText(index: AbstractInvertedIndex | null | undefined): string {
  if (!index) {
    return '';
  }
  const words: string[] = [];
  for (const [word, positions] of Object.entries(index)) {
    for (const position of positions) {
      words[position] = word;
    }
  }
  // Skip holes in case the index has missing positions.
  return words.filter((word) => word !== undefined).join(' ');
}

/**
 * Collapses whitespace and shortens text to at most `max` characters (plus the ellipsis),
 * cutting at the last word boundary.
 */
export function truncateText(text: string, max = 200): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) {
    return clean;
  }
  const cut = clean.slice(0, max + 1);
  const lastSpace = cut.lastIndexOf(' ');
  const base = lastSpace > 0 ? cut.slice(0, lastSpace) : clean.slice(0, max);
  return `${base.replace(/[\s.,;:!?-]+$/, '')}…`;
}
