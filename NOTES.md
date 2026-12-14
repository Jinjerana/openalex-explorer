# Notes

## Feature 1

### Prompt

Create a new catalog web application using Angular (standalone components), TypeScript, and Tailwind CSS that displays scientific papers from the OpenAlex API.

Use the public OpenAlex API (no API key required):
https://api.openalex.org/works?search=retrieval+augmented+generation&per-page=12

Feature 1 (Project Setup & Card Catalog) is done when:
- The app initializes in this repository and fetches papers from OpenAlex on load.
- The `abstract_inverted_index` field is converted into a readable short text preview.
- Results are rendered in a responsive card grid showing title, publication year, main authors, citation count, and an Open Access badge, along with loading and error states.
- All UI text, code, comments, and documentation are in English.

Before creating a plan, ask me questions about everything you would otherwise decide on your own (such as project structure, Angular version/tooling preferences, card layout details, pagination/item count, or error/loading UI behavior).
Create the plan only after my answers.

### Plan changes

The plan below was approved without changes. These changes were made during and after its implementation, in order.

#### 1. Deviations during implementation

- `app.html` and `app.css` were removed; `App` uses an inline template `<app-catalog-page />` (the plan named `app.ts/.html`).
- `paper-card-skeleton` and `error-state` use inline templates.
- Cards got fallbacks not listed in the plan: "Untitled", "Unknown authors", "Year unknown", and "1 citation" (singular).
- The generated `app.spec.ts` was rewritten to check the new root template.
- Verification: the responsive grid was checked with iframes at 400/700/1100 px, because resizing the browser window had no effect. The error state was covered only by unit tests at that point.

#### 2. Code review fixes

- New `shared/utils/markup.util.ts` with `stripTags()`: removes HTML/JATS tags (block tags become a space, inline tags are removed), decodes common entities and collapses whitespace.
- `toPaper()` applies `stripTags()` to titles and to the rebuilt abstract before truncation.
- The paper link uses `work.doi?.trim() || work.id` instead of `work.doi ?? work.id`, so an empty DOI falls back to the OpenAlex page.
- Tests: `markup.util.spec.ts` (7 tests) and 3 service tests; the service tests fail without the fix.

#### 3. OpenAlex API key (development)

- `.gitignore` ignores `.env` and `.env.*`, except `.env.example`.
- `.env` was created by the user (it holds `OPENALEX_API_KEY`); `.env.example` documents the variable without a value.
- New `proxy.conf.mjs`, registered in `angular.json` (`serve.options.proxyConfig`): the dev server forwards `/api/...` to `https://api.openalex.org/...` and adds `api_key` from `.env`. The key is never in the browser bundle.
- Angular environment files were added for this step and removed again in step 6.

#### 4. Rate-limit (HTTP 429) message

- New `core/models/api-error.ts`: `toApiError()` turns HTTP errors into `{ kind: 'rate-limit', retryAfterSeconds }` or `{ kind: 'other', status }`. The wait time comes from the JSON body (`retryAfter`), then the `Retry-After` header (seconds or HTTP date), else 30 s.
- `error-state` takes the error as input and shows:
  - 429: "OpenAlex rate limit reached. Please try again in N s." with a countdown; the button reads "Retry in N s" and stays disabled until the time is over;
  - network error (status 0): "Could not load papers. Please check your connection and try again.";
  - other status: "OpenAlex returned an error (HTTP N). Please try again."
- `catalog-page` stores the error in an `error` signal.
- Changed test: the Retry test expected "Could not load papers" for HTTP 500; it now expects the HTTP 500 message.

#### 5. Response cache

- New `core/services/response-cache.ts`: successful results are cached for 5 minutes in `sessionStorage` (with an in-memory copy), so a reload in the same tab does not call the API.
- Errors are not cached, so Retry always calls the API.

#### 6. Production server (Node, no dependencies)

- New `server/server.mjs`: serves `dist/openalex-explorer/browser` and proxies `/api` to OpenAlex with the key from `OPENALEX_API_KEY` or `.env` (an existing environment variable wins over the file).
  - Only `/works` is forwarded; only GET and HEAD are allowed.
  - A client-sent `api_key` is replaced.
  - Status, JSON body and `Retry-After` are passed through.
  - URLs with the key are never logged.
  - Static files are protected against path traversal, and app routes fall back to `index.html`.
- New `server/openalex-proxy.mjs`: shared by the dev proxy and the server (`.env` loading, path rewrite, allow-list).
- The app always calls `/api/works`; `src/environments/` and `fileReplacements` were removed. The build now needs `server.mjs` (or another proxy) and no longer works on plain static hosting.
- New npm scripts: `serve:prod` (port 4000, `PORT` to change) and `test:server` (Node test runner, 11 tests).

#### 7. Documentation

- `README.md` describes the rate-limit message, the cache, the proxy and production server, the API key setup, the new scripts and the new files.

#### State after all changes

- `npm test`: 58 tests pass. `npm run test:server`: 11 tests pass. `npm run build`: no errors.
- Nothing is committed.

### Plan

#### Feature 1 — OpenAlex paper catalog (Angular 21 + Tailwind v4)

##### Context
The repo `openalex-explorer` (branch `main`) holds only `NOTES.md`. We build a catalog app that loads 12 papers about "retrieval augmented generation" from the public OpenAlex API and shows them as cards.
Node is 24.14.1. Angular 22 needs Node ≥24.15, so the user chose **Angular CLI 21.2.33** (needs Node ≥24.0).

User decisions:
- App at the repo root, feature folders, standalone components.
- Angular 21 with Tailwind v4 and Vitest, the CLI's default test runner. Unit tests for the converter, the service and the card.
- 12 papers, no paging. Cards show the first 3 authors, then "et al.". The abstract preview is about 200 chars, cut at a word boundary, ending with "…".
- 12 skeleton cards while loading. On error: an alert box with a Retry button.
- The title opens the paper in a new tab: the DOI link, or the OpenAlex page when there is no DOI.
- A green "Open Access" badge shows only on OA papers.
- Header with the app name and the search topic. Light theme plus dark mode via `prefers-color-scheme`.
- Replace the generated README. Leave NOTES.md unchanged.

##### Step 1 — Scaffold
Run in the repo root:
```
npx @angular/cli@21.2.33 new openalex-explorer --directory . --style tailwind --test-runner vitest --zoneless --ssr false --routing false --skip-git --ai-config none --package-manager npm --defaults
```
- `--skip-git` is needed because the repo already exists. No commit is made.
- `--style tailwind` sets up Tailwind v4: `@import "tailwindcss"` in `src/styles.css`, plus `.postcssrc.json`. If the CLI does not add these, add `tailwindcss`, `@tailwindcss/postcss` and `postcss` by hand.
- Add `provideHttpClient(withFetch())` in `src/app/app.config.ts`.

##### Step 2 — Files (under `src/app/`)
**core/**
- `models/openalex.models.ts`: types for the API response (`OpenAlexWork`, `OpenAlexResponse`, `Authorship`, `OpenAccess`) and the view model `Paper`. `Paper` has id, title, year, authors (string[]), authorsTruncated, citationCount, isOpenAccess, abstractPreview, url.
- `services/openalex.service.ts`: `getWorks(search, perPage = 12): Observable<Paper[]>`. It calls `https://api.openalex.org/works`.
  - Params: `search`, `per-page`, and `select=id,doi,display_name,publication_year,authorships,cited_by_count,open_access,abstract_inverted_index`. The `select` param makes the response smaller.
  - The service maps each API work to a `Paper`. The URL is `doi ?? id`.

**shared/utils/**
- `abstract.util.ts`:
  - `invertedIndexToText(index | null): string` puts each word at its positions, sorts them by position and joins them with spaces.
  - `truncateText(text, max = 200): string` cuts at the last space before `max` and adds "…". It also collapses extra whitespace.
- `authors.util.ts`: `mainAuthors(authorships, max = 3)` returns `{ names, truncated }`.

**features/catalog/**
- `catalog-page/` (`catalog-page.ts/.html`): the page holds `state = signal<'loading'|'error'|'ready'>`, `papers = signal<Paper[]>([])` and `load()`, which runs on init and on Retry.
  - The header shows "OpenAlex Explorer" and the subtitle "Papers on: retrieval augmented generation".
  - The grid is `grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`.
  - If the list is empty, it shows "No papers found."
- `paper-card/` (`paper-card.ts/.html`) takes `input.required<Paper>()` and shows:
  - the title link (`target="_blank" rel="noopener noreferrer"`, clamped to 3 lines);
  - the year and "N citations" (number formatted with `DecimalPipe`);
  - the authors and "et al.";
  - the abstract preview, or "No abstract available.";
  - the OA badge.
- `paper-card-skeleton/`: a pulsing placeholder card. The page renders it 12 times while loading.
- `error-state/`: `role="alert"`, the text "Could not load papers. Please check your connection and try again.", and an output `retry`.

**Root**
- `app.ts/.html`: render only `<app-catalog-page />`.
- `styles.css`: Tailwind import. Base colors are `bg-slate-50 dark:bg-slate-950`. Tailwind v4's `dark:` follows the system setting by default.
- Use `ChangeDetectionStrategy.OnPush` and `@if/@for` control flow everywhere. All UI text, code and comments are in English.

##### Step 3 — Tests (Vitest, `*.spec.ts` next to each file)
- `abstract.util.spec.ts`: the sample index rebuilds in order; null or empty gives ""; repeated words work; truncation cuts at a word boundary, adds "…", and leaves short text unchanged.
- `authors.util.spec.ts`: 0, 3 and 5 authors (5 gives `truncated: true`).
- `openalex.service.spec.ts` (`HttpTestingController`): the request has the right URL and params; mapping works; the DOI fallback works.
- `paper-card.spec.ts`: the badge shows only when OA; "et al." shows; the link has `target=_blank`.
- `catalog-page.spec.ts`: skeletons show while loading; on error the alert shows and Retry sends the request again.
- Update or remove the generated `app.spec.ts` so it matches the new root template.

##### Step 4 — README.md
Replace the CLI README. It covers what the app does, the requirements (Node ≥24, npm), `npm install`, `npm start`, `npm test` and `npm run build`, the folder structure, and API notes. The API notes cover the endpoint, the `select` fields, the inverted-index conversion, and that the API is used without a key on a shared free daily budget.

##### Verification
1. `npm test`: all specs pass.
2. `npm run build`: no errors or budget warnings.
3. `npm start`, then open http://localhost:4200 in Chrome (claude-in-chrome) and check:
   - 12 cards appear after the skeletons;
   - the abstract previews are readable;
   - the grid is responsive (resize to mobile, tablet and desktop widths);
   - the console has no errors.
4. Error state: block `api.openalex.org` in DevTools, or test with the request URL temporarily wrong, and check that the alert and Retry work. Dark mode: switch the OS or DevTools color scheme.

##### Not in scope / notes
- No commit unless the user asks.
- OpenAlex says requests without a key share a small daily budget per IP. During heavy testing the API may start returning errors. I will not request an API key.

### Code review

`/code-review` reported 3 findings. Decision for all three: fix them ("так, виправ усі три").

1. **Markup in titles** (`src/app/core/services/openalex.service.ts:41`, important): OpenAlex `display_name` can contain inline HTML such as `<i>` or `<sub>`; the card rendered it as escaped text, so the tags were visible. Decision: fix. Done with `stripTags()` in `toPaper()`.
2. **JATS/HTML in abstracts** (`src/app/shared/utils/abstract.util.ts:18`, important): tokens such as `<jats:p>` stayed in the abstract preview. Decision: fix. Done with `stripTags()` on the rebuilt abstract before truncation.
3. **Empty DOI links back to the app** (`src/app/core/services/openalex.service.ts:48`, important): `work.doi ?? work.id` keeps an empty-string DOI, which gives `href=""`. Decision: fix. Done with `work.doi?.trim() || work.id`.

### After review

1. Show the result in the browser.
2. Explain why the catalog shows only 12 results (answer: Feature 1 scope; filters and "Load more" proposed for Feature 2).
3. Explain how to avoid the OpenAlex restrictions and whether an API key is needed (answer: a free key the user registers for; keep it out of the browser with a proxy).
4. Explain whether the key can be stored in a `.env` file in this project (answer: yes, via `process.loadEnvFile()`; `.env` must be in `.gitignore` first).
5. Create an empty `.env` (Claude Code permission rules blocked it; `.gitignore` was updated and the user ran `touch .env`).
6. Open `.env` (opened in VS Code without reading it).
7. Make the app use the key from `.env` (dev-server proxy `proxy.conf.mjs`).
8. Explain whether the key fix removes the cause or only hides the symptom (answer: it removes the main cause in development; open points were production, limits with a key, the misleading 429 message and repeated requests).
9. Implement a separate 429 message with a Retry countdown, a short response cache, and a dependency-free Node production server with the key.

### Browser check

- Opened http://localhost:4200 → header and 12 paper cards in the dark theme.
- Ran a page script to count elements → 12 cards, 12 Open Access badges, 1 card with "No abstract available.", 4 grid columns at 1280 px, first title link to `https://doi.org/10.18653/v1/2023.emnlp-main.495`.
- Read the console errors → none (tracking started after the page load).
- Resized the window to 420 × 800 → no effect, the viewport stayed 1280 px wide.
- Reloaded the page → 12 skeleton cards while loading; no console errors.
- Waited 3 s after the reload and counted elements → 12 cards, no error box.
- Loaded the app in iframes 400, 700 and 1100 px wide → 1, 2 and 3 grid columns.
- Opened http://localhost:4200 (after the review fixes) → red error box "Could not load papers. Please check your connection and try again."; `curl` showed OpenAlex HTTP 429 for anonymous search.
- Tried to wait 45 s with a page script → the browser tool timed out after 45 s.
- Clicked Retry → the same error box; `curl` still showed HTTP 429.
- Reloaded http://localhost:4200 with the dev proxy and the key → 12 cards, the only API request went to `localhost:4200/api/works`, no request URL contained `api_key`.
- Opened http://localhost:4000 (production server), cleared `sessionStorage` and reloaded → 12 cards, 1 `/api` request, 1 cache entry.
- Reloaded http://localhost:4000 → 12 cards, 0 `/api` requests.
- Opened http://localhost:4200, replaced `fetch` with a fake 429 (`retryAfter: 8`), cleared `sessionStorage` and called `load()` → no error box, 0 API requests: the in-memory cache still held the result.
- Cleared the cache through the service and called `load()` again → "OpenAlex rate limit reached. Please try again in 7 s." and a disabled "Retry in 7 s" button; a screenshot a moment later showed "3 s".
- Turned the fake 429 off and waited 4.5 s → "OpenAlex rate limit reached. You can try again now." and an enabled "Retry" button.
- Clicked Retry → 12 cards, no error box.
- Read the console errors → none.
- Reloaded http://localhost:4200 to remove the fake `fetch` → result not checked.
