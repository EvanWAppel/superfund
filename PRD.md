# PRD — superfund

**Status:** draft from the Requirements interview, 2026-12-24. **Target:** live at
`https://superfund.evanappel.me` by Sunday 2026-12-27.

## What it is

An interactive map of the 220 Superfund National Priorities List sites in California, Idaho,
Nevada, Oregon and Washington: 166 on the list, 7 proposed and 47 removed. Readers filter by
state, status, site type, contaminant, owner or free text, choose a marker or list row to read
that site's history, hazard score, contaminants and dates, and then read how the program works
and who pays for it.

The page already exists. It was built as a claude.ai artifact and imported unchanged into
`legacy/`: `index.html` (32 KB, all logic and CSS inline, d3 and topojson-client from CDNs),
`sites.json` (the 220 site records) and `geo.json` (state and county TopoJSON plus 20 simplified
site outlines). This project rebuilds it as a proper TypeScript codebase without changing what
a reader sees.

## Goals

1. **Faithful port.** The rebuilt page matches the artifact's map, filters, list, detail panel,
   charts, copy, deep links (`#site-<id>`), dark mode and mobile layout. A reader moving from one
   to the other should notice nothing.
2. **Proof of faithfulness.** The legacy page is the oracle. A jsdom harness drives it through a
   fixed set of scenarios and records what it shows. The new build has to reproduce those
   recordings exactly.
3. **Real unit tests.** Filtering, search, formatting, marker geometry, timeline building, chart
   aggregates and map label rules live in pure TypeScript modules, tested without a browser.
4. **Shipped.** Served at the subdomain over HTTPS from a Cloudflare Worker, with security
   headers, social previews and cookieless analytics.

## Non-goals (v1)

- New states, new filters, new copy or a redesign. Fixes are limited to bugs the port uncovers,
  and each one is logged in `DECISIONS.md`.
- Refreshing or re-verifying the data. `sites.json` and `geo.json` ship as a frozen snapshot
  (EPA layer updated 2026-12-15, read 2026-12-23). Evan spot-checks them.
- A data-refresh pipeline from EPA's ArcGIS layer.
- Accounts, a backend, or any server-side code. The site is static.

## Users

Curious general readers, mostly arriving from a shared link, often on a phone. Some will look
up the site nearest their home, which is why the "What the map can't tell you" copy matters.

## Functional requirements

Carried over from the artifact unchanged:

| Area | Behavior |
|---|---|
| Map | d3 conic conformal projection of the five states plus neighbors, county mesh at zoom > 1.7, 20 site outlines, markers by status (circle on list, diamond proposed, ring removed), selection halo |
| Map controls | Drag to pan; pinch or Ctrl/⌘ + wheel to zoom (1–160×); +, −, All buttons; five region jump buttons; state chips zoom to the state |
| Labels | City labels shown by tier and zoom level; state labels hidden above 3× |
| Tooltip | Nearest marker within 14 px (24 px touch) shows its name; click selects |
| Filters | Search (every word must match name, city, county, state, contaminants, text, EPA ID or contaminant group), state chips (toggle), status, site type, contaminant group, owner; live count; Clear filters |
| List | Filtered sites with marker icon, name, city and state; empty-state message |
| Detail | Status badge, name, description, hazard-score gauge with 28.50 line (or "no score" note), location, county, type, federal flag, contaminants, media, EPA ID, dated timeline, partial-deletion and alternate-source notes, EPA profile link; Back to list |
| Deep links | `#site-<id>` opens and flies to the site on load and on `hashchange`; selecting writes the hash, Back writes `#map` |
| Charts | Status stack bar with key; contaminant-group bars that filter the map when chosen; sites listed per year 1983–2025 (redrawn on resize) |
| Static sections | What Superfund is, cleanup steps, national numbers, who pays, what the map can't tell you, sources and limits |
| Errors | If the data fails to load, the count reads "The site data did not load. Reload the page to try again." |
| Theme | Light and dark via `light-dark()`; reduced motion makes map moves instant; mobile layout below 940 px and 760 px |

Changes from the artifact, all chosen in the interview:

- Drop the `window.claude.hot` snapshot and restore hooks. They only work in the artifact runtime.
- Bundle d3 (the modules the page uses) and topojson-client from npm instead of the CDNs.
- Self-host the Overpass font instead of loading Google Fonts.
- Add Open Graph and Twitter meta tags, an `og:image`, and a favicon.
- Add a `_headers` file with a strict CSP, HSTS, nosniff, a referrer policy and frame-ancestors.
- Enable Cloudflare Web Analytics.

## Technical approach

- **Stack:** Vite + vanilla TypeScript (strict), pnpm, Vitest (jsdom for DOM tests), Biome for
  lint and format, `tsc --noEmit` for typecheck, prek for pre-commit hooks. No UI framework.
  Same toolchain as `federal-budget`.
- **Layout:**
  - `legacy/`: the artifact, frozen. It is the oracle and never edited.
  - `public/data/`: `sites.json` and `geo.json`, byte-identical copies of the legacy files,
    fetched at runtime as the artifact does.
  - `src/data/`: typed lookup tables (states, statuses, site types, contaminant groups, media,
    cities, jump regions, state labels), ported verbatim; `types.ts` for the JSON shapes.
  - `src/model.ts`: pure functions for search text, filter matching, counts, timeline, dates,
    marker paths and paint, chart aggregates, city-label visibility and the fit-to-bounds math.
  - `src/ui/`: DOM rendering, the d3 map, events, hash routing.
  - `test/golden/`: scenarios recorded from the legacy page.
- **Golden master.** A Vitest + jsdom harness loads `legacy/index.html`. Before the inline
  script runs it injects d3 7.9.0 and topojson-client 3.1.0 from `node_modules` (the same
  versions the CDN tags pin), serves the two JSON files to `fetch`, stubs `ResizeObserver`, and
  gives the map box a fixed size, so the map draws. `prefers-reduced-motion` is stubbed to
  match, so every map move is instant. For each scenario it records the count text, list HTML,
  detail HTML, chip and select state, the location hash, each marker's visibility and
  transform, the outlines, the halo, label visibility and the three charts. Scenarios: boot,
  every state chip, every status, site type, contaminant group and owner value, a few searches,
  combined filters, Clear filters, every one of the 220 detail panels, deep link on load and on
  `hashchange`, Back, contaminant-bar clicks, the jump and zoom buttons, and the load-failure
  message. The model tests and the DOM tests must both match those recordings exactly.
- **Hosting:** an assets-only Cloudflare Worker configured in `wrangler.jsonc` (assets from
  `dist/`), built and deployed by Workers Builds: `pnpm build`, then `npx wrangler deploy` on
  `main`. Other branches get preview URLs. No API token is stored anywhere. `public/_headers`
  carries the security headers.
- **CI:** a GitHub Actions workflow runs lint, typecheck, tests and build. It is a required
  check on `main`, so only green code merges, and so only green code deploys.

## Data

`sites.json` and `geo.json` ship exactly as the artifact published them. The agent never opens
the records. Tests check shape and internal consistency only: 220 sites; counts of 166 on the list,
7 proposed and 47 removed, matching the page's copy; every status, site type, contaminant and
medium code is a known key; IDs are unique; every outline belongs to a site; coordinates fall
inside the five states' bounding box; `public/data/` matches `legacy/` byte for byte. Evan
spot-checks the figures against EPA's profiles.

## Definition of done

- [ ] Golden-master suite green: the TS build reproduces every recorded scenario.
- [ ] Unit tests, Biome and `tsc` green; prek hooks installed.
- [ ] CI is a required check on `main`.
- [ ] `https://superfund.evanappel.me` serves the build over HTTPS. A curl check confirms a 200,
      the title, the security headers, both data files, and the font and scripts served from self.
- [ ] `*.workers.dev` origin status recorded in `project.toml`.
- [ ] `project.toml` and README updated; domain atlas refreshed.
