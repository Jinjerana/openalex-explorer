// Production server with no dependencies: serves the built app and proxies /api to OpenAlex
// with the API key from OPENALEX_API_KEY (environment variable or .env file).
//
//   npm run build && npm run serve:prod
//
// Settings (environment variables): PORT (default 4000), OPENALEX_API_KEY.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isAllowedApiPath, loadApiKey, logKeyStatus, OPENALEX_ORIGIN, rewriteOpenAlexPath } from './openalex-proxy.mjs';

const DEFAULT_STATIC_DIR = fileURLToPath(new URL('../dist/openalex-explorer/browser', import.meta.url));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

/** Response headers from OpenAlex that the browser needs. */
const FORWARDED_HEADERS = ['content-type', 'retry-after', 'cache-control'];

/**
 * Creates the request handler.
 * @param {{ apiKey?: string, staticDir?: string, upstream?: string, fetchImpl?: typeof fetch }} options
 */
export function createHandler({
  apiKey = '',
  staticDir = DEFAULT_STATIC_DIR,
  upstream = OPENALEX_ORIGIN,
  fetchImpl = fetch,
} = {}) {
  return async function handle(req, res) {
    try {
      const url = req.url ?? '/';
      if (url === '/api' || url.startsWith('/api/') || url.startsWith('/api?')) {
        await proxyApi(req, res, { apiKey, upstream, fetchImpl });
      } else {
        await serveStatic(req, res, staticDir);
      }
    } catch (error) {
      console.error('[server] Request failed:', error instanceof Error ? error.message : error);
      if (!res.headersSent) {
        sendText(res, 500, 'Internal server error');
      } else {
        res.end();
      }
    }
  };
}

async function proxyApi(req, res, { apiKey, upstream, fetchImpl }) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  if (!isAllowedApiPath(req.url)) {
    return sendJson(res, 404, { error: 'Not found' });
  }
  let upstreamResponse;
  try {
    upstreamResponse = await fetchImpl(upstream + rewriteOpenAlexPath(req.url, apiKey), {
      method: req.method,
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    // Do not log the URL: it contains the API key.
    console.error('[server] OpenAlex request failed:', error instanceof Error ? error.name : error);
    return sendJson(res, 502, { error: 'Could not reach OpenAlex' });
  }
  for (const name of FORWARDED_HEADERS) {
    const value = upstreamResponse.headers.get(name);
    if (value) {
      res.setHeader(name, value);
    }
  }
  res.statusCode = upstreamResponse.status;
  res.end(req.method === 'HEAD' ? undefined : Buffer.from(await upstreamResponse.arrayBuffer()));
}

async function serveStatic(req, res, staticDir) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return sendText(res, 405, 'Method not allowed');
  }
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://placeholder').pathname);
  } catch {
    return sendText(res, 400, 'Bad request');
  }
  const root = normalize(staticDir + sep);
  const filePath = normalize(join(root, pathname));
  if (!filePath.startsWith(root)) {
    return sendText(res, 403, 'Forbidden');
  }

  const file = (await readIfFile(filePath)) ?? (extname(pathname) ? null : await readIfFile(join(root, 'index.html')));
  if (!file) {
    return sendText(res, 404, 'Not found');
  }
  const isIndex = file.path.endsWith('index.html');
  res.statusCode = 200;
  res.setHeader('content-type', MIME_TYPES[extname(file.path).toLowerCase()] ?? 'application/octet-stream');
  // Built JS/CSS files have content hashes in their names, so they can be cached for long.
  res.setHeader('cache-control', isIndex ? 'no-cache' : 'public, max-age=31536000, immutable');
  res.end(req.method === 'HEAD' ? undefined : file.content);
}

async function readIfFile(path) {
  try {
    if (!(await stat(path)).isFile()) {
      return null;
    }
    return { path, content: await readFile(path) };
  } catch {
    return null;
  }
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function sendText(res, status, text) {
  res.statusCode = status;
  res.setHeader('content-type', 'text/plain; charset=utf-8');
  res.end(text);
}

// Start only when run directly (`node server/server.mjs`), not when imported by tests.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const apiKey = loadApiKey();
  const port = Number(process.env.PORT) || 4000;
  logKeyStatus('[server]', apiKey);
  createServer(createHandler({ apiKey })).listen(port, () => {
    console.log(`[server] Listening on http://localhost:${port}`);
  });
}
