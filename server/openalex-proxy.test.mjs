import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedApiPath, rewriteOpenAlexPath } from './openalex-proxy.mjs';

test('rewriteOpenAlexPath removes /api and adds the key', () => {
  assert.equal(
    rewriteOpenAlexPath('/api/works?search=rag&per-page=12', 'KEY'),
    '/works?search=rag&per-page=12&api_key=KEY',
  );
});

test('rewriteOpenAlexPath leaves the query alone without a key', () => {
  assert.equal(rewriteOpenAlexPath('/api/works?search=rag', ''), '/works?search=rag');
});

test('rewriteOpenAlexPath replaces an api_key sent by the client', () => {
  assert.equal(rewriteOpenAlexPath('/api/works?api_key=EVIL&search=x', 'KEY'), '/works?search=x&api_key=KEY');
  assert.equal(rewriteOpenAlexPath('/api/works?api_key=EVIL', ''), '/works');
});

test('isAllowedApiPath allows only the works list', () => {
  assert.equal(isAllowedApiPath('/api/works?search=x'), true);
  assert.equal(isAllowedApiPath('/api/works/'), true);
  assert.equal(isAllowedApiPath('/api/authors'), false);
  assert.equal(isAllowedApiPath('/api/works/W123'), false);
  assert.equal(isAllowedApiPath('/api/../authors'), false);
  assert.equal(isAllowedApiPath('/api'), false);
});
