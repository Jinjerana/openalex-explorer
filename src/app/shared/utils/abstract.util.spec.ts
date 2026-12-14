import { invertedIndexToText, truncateText } from './abstract.util';

describe('invertedIndexToText', () => {
  it('rebuilds words in position order', () => {
    const index = { generation: [3], Retrieval: [0], augmented: [1, 2] };
    expect(invertedIndexToText(index)).toBe('Retrieval augmented augmented generation');
  });

  it('places repeated words at every position', () => {
    const index = { the: [0, 2], cat: [1], hat: [3] };
    expect(invertedIndexToText(index)).toBe('the cat the hat');
  });

  it('returns an empty string for null, undefined or empty input', () => {
    expect(invertedIndexToText(null)).toBe('');
    expect(invertedIndexToText(undefined)).toBe('');
    expect(invertedIndexToText({})).toBe('');
  });

  it('skips missing positions', () => {
    expect(invertedIndexToText({ a: [0], c: [2] })).toBe('a c');
  });
});

describe('truncateText', () => {
  it('leaves short text unchanged', () => {
    expect(truncateText('Short text.', 200)).toBe('Short text.');
  });

  it('collapses whitespace', () => {
    expect(truncateText('  one \n two   three ', 200)).toBe('one two three');
  });

  it('cuts at a word boundary and adds an ellipsis', () => {
    const result = truncateText('alpha beta gamma delta', 13);
    expect(result).toBe('alpha beta…');
  });

  it('keeps a word that ends exactly at the limit', () => {
    expect(truncateText('alpha beta gamma', 10)).toBe('alpha beta…');
  });

  it('cuts inside a single long word when there is no space', () => {
    expect(truncateText('abcdefghij', 4)).toBe('abcd…');
  });

  it('never exceeds max characters before the ellipsis', () => {
    const text = 'word '.repeat(100);
    const result = truncateText(text, 200);
    expect(result.endsWith('…')).toBe(true);
    expect(result.length).toBeLessThanOrEqual(201);
  });
});
