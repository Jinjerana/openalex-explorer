import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHandler } from './server.mjs';

let staticDir;
let server;
let baseUrl;
let upstreamCalls;
let upstreamReply;

before(async () => {
  staticDir = await mkdtemp(join(tmpdir(), 'oa-static-'));
  await writeFile(join(staticDir, 'index.html'), '<!doctype html><title>App</title>');
  await writeFile(join(staticDir, 'main-ABC.js'), 'console.log(1)');
  await mkdir(join(staticDir, 'sub'));

  // Fake OpenAlex: records the URL it was called with.
  const fetchImpl = async (url) => {
    upstreamCalls.push(String(url));
    const { status, body, headers = {} } = upstreamReply;
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json', ...headers },
    });
  };
  server = createServer(createHandler({ apiKey: 'SECRET', staticDir, upstream: 'https://upstream.test', fetchImpl }));
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://localhost:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(staticDir, { recursive: true, force: true });
});

const reset = (reply) => {
  upstreamCalls = [];
  upstreamReply = reply;
};

test('proxies /api/works to OpenAlex with the key', async () => {
  reset({ status: 200, body: { results: [] } });
  const res = await fetch(`${baseUrl}/api/works?search=rag&per-page=12`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { results: [] });
  assert.deepEqual(upstreamCalls, ['https://upstream.test/works?search=rag&per-page=12&api_key=SECRET']);
});

test('passes 429 status, body and Retry-After through', async () => {
  reset({ status: 429, body: { error: 'Rate limit exceeded', retryAfter: 40 }, headers: { 'retry-after': '40' } });
  const res = await fetch(`${baseUrl}/api/works?search=rag`);
  assert.equal(res.status, 429);
  assert.equal(res.headers.get('retry-after'), '40');
  assert.equal((await res.json()).retryAfter, 40);
});

test('rejects other OpenAlex paths and non-GET methods without calling upstream', async () => {
  reset({ status: 200, body: {} });
  assert.equal((await fetch(`${baseUrl}/api/authors`)).status, 404);
  assert.equal((await fetch(`${baseUrl}/api/works`, { method: 'POST' })).status, 405);
  assert.deepEqual(upstreamCalls, []);
});

test('returns 502 when OpenAlex cannot be reached', async () => {
  const failing = createServer(
    createHandler({ staticDir, fetchImpl: async () => { throw new TypeError('fetch failed'); } }),
  );
  await new Promise((resolve) => failing.listen(0, resolve));
  try {
    const res = await fetch(`http://localhost:${failing.address().port}/api/works`);
    assert.equal(res.status, 502);
  } finally {
    await new Promise((resolve) => failing.close(resolve));
  }
});

test('serves static files with the right content type', async () => {
  const res = await fetch(`${baseUrl}/main-ABC.js`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /javascript/);
  assert.equal(await res.text(), 'console.log(1)');
});

test('falls back to index.html for app routes, but not for missing files', async () => {
  const route = await fetch(`${baseUrl}/some/route`);
  assert.equal(route.status, 200);
  assert.match(await route.text(), /<title>App<\/title>/);
  assert.equal((await fetch(`${baseUrl}/missing.js`)).status, 404);
});

test('blocks path traversal', async () => {
  const res = await fetch(`${baseUrl}/..%2f..%2fpackage.json`);
  assert.notEqual(res.status, 200);
});
