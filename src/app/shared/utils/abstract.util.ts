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
