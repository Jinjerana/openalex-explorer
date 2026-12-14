// Dev-server proxy for OpenAlex (used by `npm start` only).
// The browser calls /api/...; this proxy forwards to https://api.openalex.org/...
// and adds `api_key` from the OPENALEX_API_KEY environment variable or the .env file.
// The key stays on your machine: it is never part of the browser bundle.
import { loadApiKey, logKeyStatus, OPENALEX_ORIGIN, rewriteOpenAlexPath } from './server/openalex-proxy.mjs';

const apiKey = loadApiKey();
logKeyStatus('[proxy]', apiKey);

export default {
  '/api': {
    target: OPENALEX_ORIGIN,
    changeOrigin: true,
    secure: true,
    rewrite: (path) => rewriteOpenAlexPath(path, apiKey),
  },
};
