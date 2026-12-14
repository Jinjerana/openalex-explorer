// Shared by the dev-server proxy (proxy.conf.mjs) and the production server (server/server.mjs).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const OPENALEX_ORIGIN = 'https://api.openalex.org';

/** Only these OpenAlex paths may be called through our proxy, so the key cannot be used for anything else. */
const ALLOWED_PATH = /^\/works\/?$/;

/**
 * Loads `.env` from the project root (if present) and returns OPENALEX_API_KEY.
 * Variables already set in the environment win over the file.
 */
export function loadApiKey() {
  const envFile = fileURLToPath(new URL('../.env', import.meta.url));
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
  }
  return process.env.OPENALEX_API_KEY?.trim() || '';
}

/** Logs whether a key is set. Never logs the key itself. */
export function logKeyStatus(prefix, apiKey) {
  console.log(
    apiKey
      ? `${prefix} OpenAlex API key found; requests will use it.`
      : `${prefix} OPENALEX_API_KEY is not set; requests use the shared anonymous budget.`,
  );
}

/**
 * Turns `/api/works?search=...` into `/works?search=...&api_key=...`.
 * Any `api_key` sent by the browser is replaced, so clients cannot inject their own.
 */
export function rewriteOpenAlexPath(path, apiKey) {
  const url = new URL(path.replace(/^\/api/, '') || '/', 'http://placeholder');
  url.searchParams.delete('api_key');
  if (apiKey) {
    url.searchParams.set('api_key', apiKey);
  }
  return url.pathname + url.search;
}

/** True when the path (after removing `/api`) is one we forward. */
export function isAllowedApiPath(path) {
  const pathname = new URL(path.replace(/^\/api/, '') || '/', 'http://placeholder').pathname;
  return ALLOWED_PATH.test(pathname);
}
