import { Authorship } from '../../core/models/openalex.models';
import { mainAuthors } from './authors.util';

const authorships = (...names: (string | null)[]): Authorship[] =>
  names.map((name, i) => ({ author: { id: `A${i}`, display_name: name } }));

describe('mainAuthors', () => {
  it('handles no authors', () => {
    expect(mainAuthors([])).toEqual({ names: [], truncated: false });
    expect(mainAuthors(null)).toEqual({ names: [], truncated: false });
  });

  it('returns all names when there are exactly 3', () => {
    expect(mainAuthors(authorships('A', 'B', 'C'))).toEqual({ names: ['A', 'B', 'C'], truncated: false });
  });

  it('returns the first 3 names and flags truncation when there are more', () => {
    expect(mainAuthors(authorships('A', 'B', 'C', 'D', 'E'))).toEqual({
      names: ['A', 'B', 'C'],
      truncated: true,
    });
  });

  it('ignores authors without a name', () => {
    expect(mainAuthors([{ author: null }, ...authorships(null, 'B')])).toEqual({
      names: ['B'],
      truncated: false,
    });
  });
});
