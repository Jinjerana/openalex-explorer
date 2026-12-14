import { TestBed } from '@angular/core/testing';
import { CACHE_TTL_MS, ResponseCache } from './response-cache';

describe('ResponseCache', () => {
  beforeEach(() => sessionStorage.clear());

  const fresh = () => TestBed.inject(ResponseCache);

  it('returns a stored value before it expires', () => {
    const cache = fresh();
    cache.set('k', [1, 2], CACHE_TTL_MS, 1000);
    expect(cache.get('k', 1000 + CACHE_TTL_MS - 1)).toEqual([1, 2]);
  });

  it('drops a value once it expires', () => {
    const cache = fresh();
    cache.set('k', 'v', 100, 1000);
    expect(cache.get('k', 1100)).toBeUndefined();
    expect(cache.get('k', 1000)).toBeUndefined();
  });

  it('keeps values in sessionStorage, so a new instance (page reload) finds them', () => {
    new ResponseCache().set('k', { a: 1 }, 1000, 0);
    expect(new ResponseCache().get('k', 500)).toEqual({ a: 1 });
  });

  it('treats a corrupted storage entry as a miss', () => {
    sessionStorage.setItem('openalex-cache:k', '{not json');
    expect(new ResponseCache().get('k')).toBeUndefined();
  });

  it('clear removes only its own entries', () => {
    sessionStorage.setItem('other', 'x');
    const cache = fresh();
    cache.set('k', 'v');
    cache.clear();
    expect(cache.get('k')).toBeUndefined();
    expect(sessionStorage.getItem('other')).toBe('x');
  });
});
