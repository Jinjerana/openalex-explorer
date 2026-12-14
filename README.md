# OpenAlex Explorer

A catalog of scientific papers from the public [OpenAlex API](https://docs.openalex.org/).
On load, the app fetches 12 papers about **retrieval augmented generation** and shows them as cards.

Above the cards, a filter form lets you change:

- the search text (leave it empty to see all papers);
- the publication year range ("From year", "To year");
- the sort order: Relevance, Most cited, or Newest.

Below the form, **Try:** buttons search for a suggested topic in one click (retrieval augmented generation, large language models, LLM agents, vector databases, prompt engineering). They keep the current year range and sort order. The button for the current topic is highlighted.

Changes apply when you click **Apply** (or press Enter). **Reset** restores the defaults. OpenAlex filters and sorts on the server, so the results cover all matching papers, not only the loaded ones. The filters are not kept in the URL; a reload resets them.

**Load more** adds the next 12 papers. The page shows "Showing N of M papers". The button disappears after the last page.

**Load more needs an OpenAlex API key** (see below). The app uses cursor paging, and OpenAlex allows a cursor past the first page only with a key. Without a key, the first page, filters and suggestions work, but Load more shows an OpenAlex error.

Each card shows:

- the title;
- the publication year;
- the first three authors (then "et al.");
- the citation count;
- an "Open Access" badge for open access papers.

A click on a card opens a modal window with the title, all authors that OpenAlex returned, the full abstract, and an **Open paper** link (the paper's DOI, or its OpenAlex page, in a new tab). If OpenAlex has no authors or no abstract, the window says so. The × button, Esc, or a click outside closes the window.

While the request runs, the page shows skeleton cards. If the request fails, it shows an error message with a **Retry** button.
If OpenAlex answers with a rate limit (HTTP 429), the message shows how long to wait, and **Retry** is disabled until then.
Results are cached for 5 minutes in the browser tab (sessionStorage), so a reload does not call the API again.

The button at the top right switches between the light and dark theme. Until the first click, the theme follows the system setting. The choice is saved in the browser (localStorage), so it survives a reload.
The theme does not use the CSS function `light-dark()`, so it adds no browser requirement of its own. Tailwind CSS v4 needs Chrome 111, Safari 16.4, Firefox 128 or newer.

## Tech stack

- Angular 21 (standalone components, signals, zoneless change detection)
- TypeScript (strict mode)
- Tailwind CSS v4 (via PostCSS)
- Vitest for unit tests

## Requirements

- Node.js 24 or newer (Angular 21 needs `^20.19.0 || ^22.12.0 || >=24.0.0`)
- npm

## Scripts

| Command               | What it does                                                    |
| --------------------- | --------------------------------------------------------------- |
| `npm install`         | Install dependencies.                                           |
| `npm start`           | Start the dev server at http://localhost:4200.                  |
| `npm test`            | Run the app's unit tests with Vitest.                           |
| `npm run test:server` | Run the production server's tests with Node's test runner.      |
| `npm run build`       | Build for production into `dist/`.                              |
| `npm run serve:prod`  | Serve the build at http://localhost:4000 (run `build` first).   |

## Project structure

```
proxy.conf.mjs                      Dev-server proxy: /api → OpenAlex, adds the API key
server/
├── server.mjs                      Production server: static files + /api proxy (no dependencies)
└── openalex-proxy.mjs              Shared: loads .env, rewrites paths, allow-list
src/app/
├── app.ts, app.config.ts          Root component and providers (HttpClient)
├── core/
│   ├── models/openalex.models.ts  API types and the Paper view model
│   ├── models/api-error.ts        Classifies HTTP errors, reads the 429 wait time
│   ├── services/openalex.service.ts  Fetches works and maps them to Paper
│   ├── services/response-cache.ts Short-lived cache in sessionStorage
│   └── services/theme.service.ts  Light/dark theme, saved in localStorage
├── shared/components/
│   └── theme-toggle/              Light/dark theme button
├── shared/utils/
│   ├── abstract.util.ts           Inverted index → text
│   ├── authors.util.ts            First N author names
│   └── markup.util.ts             Removes HTML/JATS tags from titles and abstracts
└── features/catalog/
    ├── catalog-page/              Header, grid, Load more, loading / error / empty states
    ├── catalog-filters/           Search, year range, sort form and suggested queries
    ├── paper-card/                One paper card
    ├── paper-details/            Modal window with the paper's details
    ├── paper-card-skeleton/       Loading placeholder card
    └── error-state/               Error message, rate-limit countdown, Retry button
```

## OpenAlex API notes

- Endpoint: `GET https://api.openalex.org/works?search=retrieval augmented generation&per-page=12`. The browser calls `/api/works`; a proxy forwards it (see below).
- Filters map to OpenAlex params: `search`, `filter=publication_year:2020-2024` (or `>2019`, `<2025` for one bound), and `sort=relevance_score:desc`, `cited_by_count:desc` or `publication_date:desc`. OpenAlex rejects relevance sort without search text, so the app then sends no `sort`. Paging uses `cursor` and `per-page=12`: the first request sends `cursor=*`, and Load more sends `meta.next_cursor` from the previous response. Cursor paging has no 10,000-result limit, and a cached page is always continued from its own cursor.
- The app adds `select=id,doi,display_name,publication_year,authorships,cited_by_count,open_access,abstract_inverted_index`, so the API returns only the fields it uses.
- OpenAlex does not return abstracts as plain text. It returns `abstract_inverted_index`, which maps each word to its positions. `invertedIndexToText` places each word at its positions and joins them in order.
- Requests without a key share a small free daily budget per IP address, and anonymous search can be rate-limited (HTTP 429). A free API key avoids this.

## OpenAlex API key and proxy

The browser never talks to OpenAlex directly. It calls `/api/works` on the same host, and a proxy forwards the call to `https://api.openalex.org/works` and adds `api_key`. The key never reaches the browser bundle.

- **Development** (`npm start`): the Angular dev-server proxy, configured in `proxy.conf.mjs`.
- **Production** (`npm run build`, then `npm run serve:prod`): `server/server.mjs`, a small Node server with no dependencies. It serves `dist/openalex-explorer/browser` and proxies `/api`. Settings: `PORT` (default 4000) and `OPENALEX_API_KEY`.
- Both proxies forward only `/works`, so the key cannot be used for other OpenAlex endpoints. They pass status codes, the JSON body and `Retry-After` through, so the rate-limit message works.
- Without a key, both proxies forward requests anonymously. The app still works, except Load more.

Set up the key:

1. Get a free key at https://openalex.org/settings/api.
2. Copy `.env.example` to `.env` in the project root.
3. Set `OPENALEX_API_KEY=` to your key. `.env` is in `.gitignore`; never commit it.
4. Restart `npm start` or `npm run serve:prod`. The terminal shows `OpenAlex API key found`.

On a hosting platform, set `OPENALEX_API_KEY` as an environment variable or secret instead of uploading `.env`. A variable that is already set wins over the file.
