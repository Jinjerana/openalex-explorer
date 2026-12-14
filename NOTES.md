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

## Feature 2

### Prompt

Додай над каталогом поле пошуку за ключовими словами (назва, анотація і повний текст статті).
Якщо пошук іде через API, використай наявну функцію запиту з `src/app/core/services/openalex.service.ts`.
Коли нічого не знайдено, сторінка показує повідомлення про це. Готово коли можна вибрати запит на пошук і шукати
Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 2» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи англійською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.

### Plan changes

None

### Plan

#### Feature 2 — Search, filters, Load more and query suggestions

##### Context
Feature 1 shows 12 papers for a fixed topic. The working copy (not committed) already has these Feature 2 parts:
- a filter form: search text, publication year range, sort order;
- server-side filtering through OpenAlex params;
- "Load more" and "Showing N of M papers";
- the empty state "No papers found.".

User decisions:
- Filters: search text, year range, sort order (Relevance, Most cited, Newest). No Open Access filter.
- Filtering runs on the OpenAlex server, not on the loaded cards.
- "Load more" is in scope.
- Filter state is not kept in the URL.
- "Choose a search query" means the free-text field plus suggested queries.
- The empty-state text stays "No papers found.".
- The plan describes the existing code and adds only what is missing. The code is not rewritten.

##### Step 1 — Existing implementation (keep as is)
**core/**
- `models/openalex.models.ts`: `SortOrder`, `WorksQuery { search, yearFrom, yearTo, sort }` and `WorksPage { papers, total }`.
- `services/openalex.service.ts`:
  - `getWorks(query, page = 1, perPage = 12): Observable<WorksPage>`;
  - `worksParams()` builds `search` (trimmed, omitted when empty), `filter=publication_year:A-B` (`>A-1` or `<B+1` for one bound), `sort`, `page`, `per-page` and `select`;
  - relevance sort without search text sends no `sort`, because OpenAlex rejects it;
  - `MAX_PAGED_RESULTS = 10000`;
  - the cache key includes all params.

**features/catalog/**
- `catalog-filters/`:
  - the form has Search, From year, To year and Sort by, with Apply and Reset buttons;
  - changes apply only on submit;
  - year validation allows 1000 to next year, and "From" must not be after "To"; an error disables Apply;
  - the fields reset when the applied query changes.
- `catalog-page/`:
  - the default query is "retrieval augmented generation", sorted by relevance;
  - the header shows the topic, or "All papers" when the search is empty;
  - Load more appends the next page, skips duplicates, and stops at the total or at 10,000;
  - if Load more fails, the cards stay and the error box shows below them; Retry loads the same page.

##### Step 2 — Query suggestions (new)
- In `catalog-filters`, add a row "Try:" below the form. It has buttons for:
  - "retrieval augmented generation"
  - "large language models"
  - "LLM agents"
  - "vector databases"
  - "prompt engineering"
- A click puts the text into Search and submits the form, like Apply. Year range and sort keep their current field values.
- The buttons are disabled while there is a year error.
- The button that matches the applied search gets `aria-pressed="true"` and a highlighted style.
- The list is a constant `SUGGESTED_QUERIES` in `catalog-filters.ts`.

##### Step 3 — Tests (Vitest)
- `catalog-filters.spec.ts`:
  - all suggestions render;
  - a click emits the query with that search text and the current year and sort;
  - the matching suggestion has `aria-pressed="true"`;
  - the buttons are disabled when there is a year error.
- `catalog-page.spec.ts`: a suggestion click sends a request with that `search` and `page=1`.
- Existing tests stay unchanged, including the empty-state test ("No papers found.").

##### Step 4 — Docs
- `README.md`: describe the suggestions.
- `NOTES.md`: before coding, create the "Feature 2" section with Prompt, Plan changes and Plan.

##### Verification
1. `npm test`, `npm run build` and `npm run test:server` pass.
2. In Chrome at http://localhost:4200, check:
   - the default load;
   - a suggestion click (new topic, request with `page=1`);
   - free text plus Apply;
   - a year range with sort;
   - Load more;
   - the year error;
   - Reset;
   - a query with no results, for example the search "xqzjvwk" → "No papers found." and no Load more;
   - the console errors.
3. Report what I checked, what I saw, what I did not check, and any console errors with their text.

##### Not in scope
- URL state, Open Access filter, debounce or live search.
- No commit unless the user asks.

### Code review

`/code-review` reported 4 findings, all marked important. Decision for all four: fix them with option B (cursor paging for findings 1, 2 and 4, plus the year-field fix for finding 3).

1. **Load more fails near 10,000 results** (`src/app/features/catalog/catalog-page/catalog-page.ts:46`): `hasMore` compared the number of loaded papers with 10,000, but OpenAlex limits page × per-page, so page 834 (10,008 items) would be rejected. Decision: fix with cursor paging. Done: `getWorks()` takes a cursor instead of a page number, and the 10,000 limit was removed.
2. **Load more can stay visible and do nothing** (`src/app/features/catalog/catalog-page/catalog-page.ts:78`): `hasMore` counted papers after duplicates were removed, so it might never reach the total. Decision: fix. Done: the button hides when there is no next cursor, or when the number of received works, duplicates included, reaches the total.
3. **A mistyped year is dropped without an error** (`src/app/features/catalog/catalog-filters/catalog-filters.ts:59`): with `type="number"` the browser reports text such as `2020-` as an empty value, and `1e3` passed as the year 1000. Decision: fix. Done: the fields are `type="text"`, and a year must be exactly four digits.
4. **Load more can skip papers because of the cache** (`src/app/core/services/openalex.service.ts:49`): page 1 could come from an old cache entry while page 2 came live. Decision: fix with cursor paging. Done: a cached page keeps its own next cursor, and Load more continues from it.

OpenAlex allows a cursor past the first page only with an API key. Decision: keep cursor paging without a fallback (option 1), so Load more does not work without a key. This is documented in `README.md`.

### After review

1. Fix the findings with option B: cursor paging plus the year-field fix.
2. Keep cursor paging as is (option 1) after the API-key requirement was found, without a fallback to page numbers.

### Browser check

All checks ran at http://localhost:4200 (dev server). "Script" means that a page script set the fields and clicked the buttons.

Before the query suggestions were added:

- Opened the page → an error overlay "NG8004: No pipe found with name 'number'" over the skeleton cards.
- Reloaded the page → no overlay, the filter form, "Showing 12 of 279,557 papers".
- Typed 2023 and 2024 into the year fields, selected "Most cited" and clicked Apply → "Showing 12 of 45,607 papers"; the first three cards had 58,068, 32,566 and 15,898 citations.
- Clicked Load more (script) → 24 cards, 24 unique links.
- Typed 2025 into "From year" with 2024 in "To year" → "From year" must not be after "To year"; Apply was disabled.
- Clicked Reset (script) → empty "From year", Relevance sort, "Showing 12 of 279,557 papers".
- Read the console errors → none.

After the query suggestions were added:

- Reloaded the page → the "Try:" row with 5 suggestions, "retrieval augmented generation" highlighted, no errors in the console messages.
- Clicked "LLM agents" → "Papers on: LLM agents", the Search field filled in, "Showing 12 of 258,778 papers".
- Typed "xqzjvwk" into Search and pressed Enter → "No papers found." and no Load more button.
- Set the years 2020–2022 and Newest, then clicked "vector databases" (script) → "Showing 12 of 406,787 papers", all 12 cards from 2022.
- Clicked Load more (script) → 24 cards, 24 unique links, all from 2020–2022.
- Set "From year" to 2030 (script) → "Enter a year between 1000 and 2027."; Apply and all suggestions were disabled.
- Clicked Reset (script) → the default topic, Relevance sort, "Showing 12 of 279,557 papers".
- Read the console errors → none.

After the review fixes:

- Reloaded the page and clicked Load more twice (script) → 12, 24, then 36 cards, all unique.
- Typed "2020-" into "From year" and pressed Enter → "Enter a year between 1000 and 2027."; the list still showed 36 papers.
- Set the years 1000–1960, clicked Apply, then Load more (script) → "Showing 12 of 16 papers", then 0 cards; a screenshot showed the topic "prompt engineering" with 14,427 papers, which the script had not clicked. Cause unknown.
- Read the console errors → none.
- Reloaded the page and repeated the 1000–1960 steps (script) → 12 of 16, then 16 of 16 papers, and the Load more button was gone.
- Reloaded the page, typed "2020-", pressed Enter and repeated the 1000–1960 steps (script) → the same correct result, 16 of 16 papers; the "prompt engineering" switch did not happen again.

## Feature 3

### Prompt

Додай перемикач світлої і темної теми.
Вибрана тема зберігається після перезавантаження сторінки.
Готово, коли:
світла тема - білий фон, оранжевий та синій акценти. Ховери - дещо темніші.
Темна тема - темно.синій фонб дуже темний майже чорний, свєтлий орфнжевий і свєтло синій акценти, ховери чуть темніші. 
Все нутцерфройдліш, модерн та мінімалістіш.
Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 3» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи англійською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.

### Plan changes

None

### Plan

#### Feature 3 — Light/dark theme switch and minimal redesign

##### Context
The app follows the system light/dark setting and has no switch. Colors are `slate-*`, `indigo-*` and `dark:` classes repeated in every template. The user wants a switch, a theme that survives a reload, a new palette (light: white with orange and blue; dark: almost black navy with light orange and light blue), slightly darker hovers, and a modern, minimal, user-friendly look.

User decisions:
- First visit: the system theme. After the first click, the saved choice wins.
- Blue is the main accent: Apply, links, focus ring. Orange: the selected "Try:" topic and the Open Access badge. The roles are the same in both themes.
- The switch is one icon button in the header, to the right of the title: moon in light, sun in dark.
- Wider redesign: spacing, type and layout of the header, filters and cards also change.

##### Step 1 — NOTES.md
Before coding, add "Feature 3" with Prompt, Plan changes and Plan.

##### Step 2 — Color tokens (`src/styles.css`)
Define tokens once in Tailwind's `@theme` with CSS `light-dark()`. Templates use `bg-surface`, `text-muted`, `bg-primary` and so on, and the `dark:` classes go away. `html` keeps `color-scheme: light dark`, so native controls and scrollbars follow the theme too.

| Token | Light | Dark |
| --- | --- | --- |
| `bg` | `#ffffff` | `#050a18` |
| `surface` / `surface-hover` | `#ffffff` / `#f1f5f9` | `#0b1328` / `#070d1d` |
| `line` (card borders) | `#e2e8f0` | `#1c2947` |
| `field-line` (inputs, outlined buttons) | `#7c8ba1` | `#536587` |
| `text` / `muted` | `#0f172a` / `#475569` | `#e6edf9` / `#9fb0cc` |
| `primary` / `primary-hover` (blue) | `#1d4ed8` / `#1e40af` | `#7cb8ff` / `#5a9ff0` |
| `on-primary` | `#ffffff` | `#050a18` |
| `accent` / `accent-hover` (orange) | `#f97316` / `#ea580c` | `#ffb070` / `#f59a52` |
| `on-accent` | `#0f172a` | `#050a18` |
| `badge` / `on-badge` | `#fff7ed` / `#c2410c` | `#2a1a10` / `#ffb070` |
| `danger` | `#b91c1c` | `#fca5a5` |

I calculated the contrast of the main pairs: all text is at least 4.5:1, field borders at least 3:1. Text on orange is dark, because white on bright orange is hard to read.

##### Step 3 — Theme logic
- `src/app/core/services/theme.service.ts` (new): `theme` signal (`'light' | 'dark'`) and `toggle()`.
  - The start value is the saved choice in `localStorage` (`openalex-theme`), otherwise the system theme.
  - Without a saved choice it follows live changes of the system theme.
  - `toggle()` saves the choice and sets `color-scheme` on `<html>`.
  - Blocked storage or an invalid saved value causes no error: same `try/catch` pattern as `response-cache.ts`.
- `src/index.html`: a small inline script in `<head>` applies the saved theme before the first paint, so there is no flash of the wrong theme.
- `src/app/shared/components/theme-toggle/theme-toggle.ts` (new): icon button with inline SVG icons, and the label "Switch to dark theme" / "Switch to light theme".

##### Step 4 — Redesign
All texts, fields and behavior stay the same.
- **Header** (`catalog-page.html`): no separate header background. Title with tighter letter spacing on the left, switch on the right, topic line below. The filter form follows on the same background, with a thin line under it.
- **Filters** (`catalog-filters.ts`): Search gets its own full-width row. From year, To year, Sort by and the buttons share the second row. On phones the years sit side by side. Fields and buttons have the same height (44 px). "Try:" topics are quiet pills; the selected one is orange.
- **Cards** (`paper-card.html`): flat, no shadow, thin border, more padding, larger title. Order: year and badge, title, authors, abstract, then citations under a thin line. Hover: slightly darker card background. Title hover: darker blue plus underline.
- **Grid**: at most 3 columns instead of 4, so the text has more room.
- **Load more, skeletons, error box**: same tokens. The error box has a neutral background with red text, and Retry uses the blue button.
- Short color transitions on hover, turned off with `prefers-reduced-motion`.

##### Step 5 — Tests and docs
- `theme.service.spec.ts`: system default, saved choice wins, invalid value ignored, toggle saves and sets `color-scheme`, live system change with and without a saved choice, blocked storage.
- `theme-toggle.spec.ts`: label and icon per theme, click switches.
- Existing tests stay unchanged.
- `README.md`: replace "The theme follows the system light/dark setting" and add the new files to the structure.

##### Verification
1. `npm test`, `npm run test:server` and `npm run build` pass.
2. In Chrome at http://localhost:4200:
   - first visit without a saved choice;
   - switch to each theme, then reload: the theme stays;
   - computed colors of the background, accents and hovers in both themes;
   - card, Apply, Reset, topic and Load more hovers;
   - keyboard: focus ring, Enter and Space on the switch;
   - selected topic, year error, empty state, error box;
   - widths of about 400, 768 and 1280 px.
3. Production build at http://localhost:4000: the saved theme applies after a reload without a flash.
4. Report what I checked, what I saw, what I did not check, and console errors with their text.

##### Decisions to review
- `light-dark()` needs Chrome 123, Safari 17.5, Firefox 120 or newer (2024). Older browsers would lose the colors. Reason: each color pair is defined once, and the saved theme applies before the first paint in production too.
- No way back to "follow the system" in the UI after the first click, because the switch has two states.
- Tabs that are already open do not sync; they take the new theme after a reload.

##### Not in scope
- New dependencies, web fonts, a new logo or favicon.
- No commit unless the user asks.

### Code review

`/code-review` reported no findings, so there was nothing to decide.

### After review

Requests before `/code-review`, after the first report:

1. Check what had not been checked, and add support for old browsers. Done: the colors use the CSS variables `--light` and `--dark` instead of `light-dark()`, which the plan names. The result was not tested in an old browser.
2. Stop checking. A check in Firefox and an extra unit test for the new CSS variables were therefore not done.

Request after `/code-review`:

1. Show the diff. No fixes were requested.

### Browser check

All checks ran in the installed Chrome without a window (headless), controlled by a script, with a clean profile. Firefox, Safari, old browsers, a real phone and a real screen reader were not checked.

Development server, http://localhost:4200, with the first version of the colors (`light-dark()`):

- Opened the page with a light system theme → white background `rgb(255, 255, 255)`, moon icon, nothing saved.
- Changed the system theme to dark without a reload → background `rgb(5, 10, 24)`, sun icon, nothing saved.
- Moved the mouse over Apply, Reset, the topics, a card, Load more and the theme button in both themes → the background changed to the hover color each time, for example Apply from `rgb(29, 78, 216)` to `rgb(30, 64, 175)` in light and from `rgb(124, 184, 255)` to `rgb(90, 159, 240)` in dark.
- Moved the mouse over a card title → no color change; the cause was probably that the pointer missed the text. The repeated check on the production server is below.
- Clicked the theme button and reloaded with a light system theme → the page stayed dark, `dark` was saved.
- Clicked the theme button again and reloaded with a dark system theme → the page stayed light, `light` was saved.
- Pressed Tab → the theme button got a 2 px blue outline.
- Pressed Enter, then Space on the theme button → dark theme, then light theme.
- Set the width to 400, 640, 768 and 1280 px → 1, 2, 2 and 3 card columns, no horizontal scrolling.
- Entered "20x" into "From year" → "Enter a year between 1000 and 2027.", Apply was disabled.
- Entered "xqzjvwk" into Search and clicked Apply → "No papers found."
- Clicked the topic "large language models" → 12 cards, the topic was selected.
- Clicked Load more → 24 cards, no error box.
- Replaced the API response with a fake HTTP 500 and clicked Apply → "OpenAlex returned an error (HTTP 500). Please try again." and a Retry button.
- Clicked the theme button while the error box was visible → the error box in light colors.
- Read the console → only `Failed to load resource: the server responded with a status of 500 (Internal Server Error)`, caused by the fake response.

Production server, http://localhost:4000, with the first version of the colors (`light-dark()`):

- Clicked the theme button and reloaded while the JS and CSS files were held back, once per theme with the opposite system theme → the background already had the saved theme's color.
- Moved the mouse over a card title in both themes → darker blue and an underline.
- Cleared `sessionStorage` and reloaded while the API response was held back → skeleton cards in the light theme.
- Read the console → no messages.

Production server, http://localhost:4000, after `light-dark()` was replaced:

- Opened the page with a light, then with a dark system theme → the right background, blue and orange colors in both.
- Changed the system theme to light without a reload → the page became light.
- Clicked the theme button and reloaded, once per theme with the opposite system theme → the saved theme stayed; the background was right before the JS and CSS files loaded.
- Read the accessibility tree → the button is named "Switch to dark theme"; the topics report pressed or not pressed.
- Turned on `prefers-reduced-motion` → no transitions on buttons, cards and titles.
- Clicked a topic with `prefers-reduced-motion` on while the API response was held back → skeleton cards without animation.
- Replaced the API response with a fake HTTP 429 and clicked the topic "prompt engineering" → "OpenAlex rate limit reached. Please try again in 4 s." and a disabled Retry button.
- Waited 4.5 s → "OpenAlex rate limit reached. You can try again now." and an enabled Retry button.
- Turned the fake response off and clicked Retry → 12 cards.
- Emulated a phone 390 px wide, reloaded and tapped the theme button → the saved theme changed from dark to light, no horizontal scrolling.
- Read the console → only `Failed to load resource: the server responded with a status of 429 (Too Many Requests)`, caused by the fake response.

## Feature 4

### Prompt

Додай фічу 3 . деталі картки. клік на картку відкриває модальне вікно з докладнішими даними про елемент. Вікно закривається кнопкою, клавішею Esc і кліком поза ним. У вікні немає undefined, null і порожніх полів.
у модальному вікні поквзуй назву книги, авторів та опис книги *з основної картки його прибери.
 Готово коли при кліку на кртку відкривається модальне вікно з зазначеною інформацією.
  Перевір чи працює при кліку та чи закривіється як треба.
    Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 4» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи українською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.

### Plan changes

None

### Plan

#### Feature 4 — Paper details in a modal window

##### Context
A card shows only a short abstract preview and three authors. The user wants a click on a card to open a modal window with the title, the authors and the abstract. The abstract leaves the card. The window closes with a button, with Esc and with a click outside. It must never show `undefined`, `null` or empty fields.

The prompt says "feature 3", but Feature 3 in `NOTES.md` is the theme switch. This work is Feature 4, as the prompt says for `NOTES.md`.

User decisions:
- A click anywhere on the card, the title included, opens the window. The link to the paper moves into the window.
- The window shows only the title, the authors and the abstract (plus the link). Year, citations and the Open Access badge stay only on the card.
- The window lists all authors that OpenAlex returned. The card keeps the first three and "et al.".
- When data is missing, the window shows "Unknown authors" or "No abstract available.".

##### Step 1 — NOTES.md
Before coding, add "Feature 4" with Prompt, Plan changes (in Ukrainian) and Plan.

##### Step 2 — Data
- `src/app/core/models/openalex.models.ts`, `Paper`: add `allAuthors: string[]`; replace `abstractPreview` with `abstract` (full text).
- `src/app/core/services/openalex.service.ts`:
  - `toPaper()` fills `allAuthors` with the existing `mainAuthors(work.authorships, Infinity)` and `abstract` with the existing `stripTags(invertedIndexToText(...))`, without truncation.
  - The cache key gets a `v2:` prefix. Otherwise, papers cached before the update (up to 5 minutes, same tab) would lack the new fields and break the window.
- `src/app/shared/utils/abstract.util.ts`: remove `truncateText()` and its tests, because nothing uses it any more.
- No extra API request: the list response already has all the data.

##### Step 3 — Card (`features/catalog/paper-card/`)
- Remove the abstract paragraph. The citation line stays at the bottom of the card.
- The title becomes a `<button>` instead of a link. Its click area covers the whole card (`after:absolute after:inset-0`), so mouse, Tab, Enter and Space all work with one real button.
- New output `open`, emitted on click. Pointer cursor and a focus ring on the card.
- `paper-card-skeleton.ts`: remove the three abstract lines, so the skeleton matches the card.

##### Step 4 — Window (new `features/catalog/paper-details/`)
- Standalone component `PaperDetails`: input `paper`, output `closed`. It uses the native `<dialog>` with `showModal()`. No new dependency. The browser handles Esc, keeps focus inside and returns it to the card after closing.
- Content: title and a close button (×, `aria-label="Close"`) at the top; below, a scrollable part with the sections "Authors" and "Abstract" and the link "Open paper" (new tab). The dialog is named by the title (`aria-labelledby`).
- A click on the backdrop closes the window only if the mouse was also pressed there. Selecting text and releasing the mouse outside does not close it.
- Colors come from the existing theme variables, so both themes work. On a phone, the window has side margins and scrolls inside.
- `src/styles.css`: while the window is open, the page behind does not scroll.
- `catalog-page`: signal `selected: Paper | null`; a card click sets it, `closed` clears it.

UI text is in English, like the rest of the app.

##### Step 5 — Tests and docs
- `paper-card.spec.ts`: the abstract and link checks change to "no abstract" and "a click emits `open`", because this behavior was asked to change.
- New `paper-details.spec.ts`: content, all authors, fallback texts, link, closing with the button, backdrop click, click inside, drag from inside to outside. jsdom has no `showModal()`, so the tests replace it with a stub; Esc is checked only in the browser.
- `catalog-page.spec.ts`: a click on a card opens the window, closing removes it.
- `openalex.service.spec.ts`: new fields, and an abstract over 200 characters stays whole.
- `README.md`: card contents, the window, the structure list, the `truncateText` mention.

##### Verification
- `npm test`, `npm run build`.
- Browser: installed Chrome, controlled by a temporary script outside the repo, against `npm start`:
  - click on the card body and on the title → the window opens with the right paper;
  - close with the button, Esc and a click outside; a click inside and a text selection dragged outside do not close it;
  - Tab and Enter open it; focus returns to the card;
  - every loaded paper: no `undefined`, `null` or empty section in the window;
  - a paper without authors and abstract (faked response) → fallback texts;
  - light and dark theme, 390 px and 1280 px, a long abstract scrolls;
  - console messages are listed in the report.
- The report says what was checked, what was seen and what was not checked.
- No commit unless the user asks.

### Code review

`/code-review` reported three findings, all marked important. All three were reproduced in the browser before the fix. The user decided to fix all of them.

1. `src/styles.css`: on a page too short to scroll, opening the window shifted the page sideways, because the scrollbar gutter was reserved only while the window was open. Decision: fix. Done: `scrollbar-gutter: stable` is now always set on `html`.
2. `paper-details.ts`: the window closed when the mouse was pressed outside it and released inside it. Decision: fix. Done: the window closes only if the mouse was both pressed and released outside; a unit test was added.
3. `paper-details.html`: a very long title on a small screen left almost no room for the authors, the abstract and the link, because the title did not scroll. Decision: fix. Done: the title scrolls with the text, and only the close button stays fixed at the top. The line under the title was removed.

### After review

1. Fix all three problems found by `/code-review`. Done, see above.

No explanations were requested.

### Browser check

All checks ran in the installed Chrome without a window (headless), controlled by a script, with a clean profile, on a development server at http://localhost:4300. Firefox, Safari, a real phone, a real screen reader, the production server and opening the "Open paper" link were not checked.

Real OpenAlex data, 1280 × 900 px. These checks ran before the review fixes and again after them, with the same results:

- Opened the page → 12 cards without an abstract.
- Clicked the body of a card → the window opened with the title of that card, the focus was on the close button, the page did not shift.
- Clicked the × button → the window closed, the focus returned to the card.
- Clicked the title of a card → the window opened with the right paper, no new tab.
- Pressed Esc → the window closed, the focus returned to the card.
- Pressed Enter on the focused card → the window opened.
- Clicked inside the window → it stayed open.
- Selected text inside the window and released the mouse outside → it stayed open.
- Turned the mouse wheel over the area outside the window → the page behind did not scroll.
- Clicked outside the window → it closed.
- Pressed Tab to the next card, then Space → a blue outline around the card, then the window opened with the right paper.
- Pressed Tab four times in the open window → the focus moved between "Open paper", the browser itself and the close button, never to the page behind.
- Clicked Load more, then opened each of the 24 cards and closed each window with Esc → the right title each time, no `undefined`, `null` or empty fields; one paper showed "No abstract available."
- Changed the system theme to dark and clicked a card → the window in dark colors.
- Read the console → no errors, only `[vite] connecting...`, `[vite] connected.` and `Angular is running in development mode.`

Fake API response, 390 × 800 px, before and after the review fixes:

- Clicked a card of a paper without any data → "Untitled", "Unknown authors", "No abstract available." and a link to the OpenAlex page.
- Clicked a card of a paper with a long title, 100 authors and 900 words of abstract → the window fit the screen, no horizontal scrolling.
- Turned the mouse wheel over that window → its text scrolled to the end.
- Read the console → no errors, only the same three messages.

Fake API response, the three review findings:

- Clicked a card on a page too short to scroll (1280 × 1400 px) → before the fix the page moved 7.5 px to the left; after it, no shift.
- Pressed the mouse outside the window and released it on the abstract → before the fix the window closed; after it, the window stayed open.
- Clicked a card with a title of about 500 characters at 390 × 800 px → the scrollable area was 134 px high before the fix and 626 px after it.
- Did the same at 800 × 390 px → 60.5 px before the fix and 277.5 px after it.
- Turned the mouse wheel over the window at both sizes → the "Open paper" link was reachable, before and after the fix.
- Read the console → no errors, only the same three messages.
