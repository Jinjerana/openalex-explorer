import { invertedIndexToText } from './abstract.util';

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
