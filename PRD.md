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
| Map | d3 conic conformal projection of the five states plus neighbors, county mesh at zoom > 1.7, 20 site outlines, markers by status (circle on list, diamond proposed, ring removed) drawn in z-order removed < listed < proposed, selection halo; padding and label thresholds change below 940 px window and 600 px map width |
| Map controls | Mouse drag pans; on touch one finger scrolls the page and two fingers pan or zoom; pinch or Ctrl/⌘ + wheel zooms (1–160×); +, −, All buttons (+ and − always animate 250 ms, even with reduced motion); five region jump buttons; state chips zoom to the state, and toggling the active chip off zooms back to all; any resize of the map box resets the zoom |
| Legend | `#key`: on the list, proposed, removed |
| Labels | City labels shown by tier and zoom level; state labels hidden above 3× |
| Tooltip | Nearest marker within 14 px (24 px touch) shows its name; clicking the map selects without flying; list rows and deep links select and fly |
| Filters | Search (every word must match name, city, county, state, contaminants, text, EPA ID or contaminant group), state chips (toggle), status, site type, contaminant group, owner; live count; Clear filters (also zooms back to all). Any filter change clears the selection but leaves the old `#site-` hash in place |
| List | Filtered sites with marker icon, name, city and state; empty-state message |
| Detail | Focus moves to the heading on select (and it scrolls into view below 940 px); `#panel.open` lifts the mobile height cap; status badge, name, description, hazard-score gauge with 28.50 line (or "no score" note), location, county, type, federal flag, contaminants, media, EPA ID, dated timeline, partial-deletion and alternate-source notes, EPA profile link; Back to list |
| Deep links | `#site-<id>` opens and flies to the site on load and on `hashchange`; an unknown id selects nothing; selecting writes the hash, Back writes `#map` |
| Charts | Status stack bar with key; contaminant-group bars that filter the map and scroll to it when chosen; sites listed per year 1983–2025 on a fixed 36-site scale (redrawn on resize) |
| Static sections | What Superfund is, cleanup steps, national numbers, who pays, what the map can't tell you, sources and limits |
| Errors | If the data fails to load, the count reads "The site data did not load. Reload the page to try again." |
| Theme | Light and dark via `light-dark()`; reduced motion makes flights, jumps and state zooms instant (not + and −); mobile layout below 940 px and 760 px |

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
  - `public/`: `sites.json` and `geo.json`, byte-identical copies of the legacy files,
    fetched at runtime from the same relative paths the artifact uses.
  - `src/data/`: typed lookup tables (states, statuses, site types, contaminant groups, media,
    cities, jump regions, state labels), ported verbatim; `types.ts` for the JSON shapes.
  - `src/model.ts`: pure functions for search text, filter matching, counts, timeline, dates,
    marker paths and paint, chart aggregates, city-label visibility and the fit-to-bounds math.
  - `src/ui/`: DOM rendering, the d3 map, events, hash routing.
  - `test/oracle/`: the jsdom harness and the scenario list.
- **Live differential test (D-002, D-009).** No golden files are stored. Each test boots
  `legacy/index.html` and the TS build side by side in fresh jsdom windows, plays the same
  scenario on both and compares what they show. The comparison reports only the scenario,
  the element or site id, the field and a short hash of each side, never the content, so the
  agent never reads site records in a test failure.
  - *Harness.* d3 7.9.0 and topojson-client 3.1.0 load as their UMD `dist` builds, evaluated
    inside the jsdom window in place of the CDN tags, so they see the harness `document` and
    timers. The port's bundled d3 sub-packages are pinned to the versions inside that build.
    The port loads as an IIFE bundle (jsdom doesn't run module scripts). Stubs: `fetch`
    (relative URLs resolved against the page URL, sites and geo served from `legacy/`, plus a
    failing variant), `ResizeObserver`, `scrollIntoView`, and `matchMedia` overridden to
    match `prefers-reduced-motion`. The harness sizes the map box and `#years`, and sets
    `innerWidth`. d3 transitions with duration 0 still start on the next frame, and + and −
    always run for 250 ms, so the harness waits for transitions to end. It also waits after
    setting `location.hash`, because `hashchange` fires asynchronously.
  - *Boot guard.* The legacy page's data `.catch` turns *any* boot error into the "did not
    load" message. Every scenario except the load-failure one asserts that the message is
    absent and that the map drew, so a broken stub can't pass unnoticed.
  - *What's compared.* The whole body with scripts removed (static copy, labels, aria
    attributes), the title, count text, list and detail markup, chip `aria-pressed`, select
    values, the location hash and `history.length`, focus, `#panel.open`, the legend, chart
    markup, the map SVG including its own `viewBox` and cursor, each marker's order,
    visibility and transform, outlines, the halo, label visibility, the tooltip, the
    duration of every map transition each action schedules, and every `scrollIntoView` call
    with its options. Markup is normalized before comparison: `style` attributes become their
    sorted `cssText` declarations (which keep `var()` shorthands, D-006), and every non-HTML
    element is tagged with its namespace.
  - *Scenarios,* at a desktop size (1280 window, map 880×656) and a phone size (390 window,
    map 390×557): boot; every state chip, on and off; every status, site type, contaminant
    group and owner value; searches, including mixed case, padded, state-name, contaminant-
    group, EPA-id and no-match queries; combined filters; Clear filters; every one of the 220
    detail panels, in chunks; deep links on load and on `hashchange`, including an unknown
    id; Back; contaminant-bar clicks; jump, state, zoom and All buttons; mouse and touch
    hover and click, including near-misses and empty space; plain and Ctrl wheel,
    double-click, drag and the pan clamp; resizes, including with a site selected; the load
    failure; and a set run with reduced motion off.
  - *Port contract,* so a faithful port can be judged by these stubs (PR #3 review): it
    measures the map and chart with `clientWidth`/`clientHeight` and the window with
    `innerWidth`, as legacy does; it fetches `sites.json` and `geo.json` by relative URL; it
    reads reduced motion through `matchMedia`; it writes dynamic styles through `el.style`
    (D-006), so no class mapping is needed; and it boots in the harness as an IIFE bundle
    inlined into the built page.
- **Hosting:** an assets-only Cloudflare Worker configured in `wrangler.jsonc` (assets from
  `dist/`), built and deployed by Workers Builds: `pnpm build`, then `npx wrangler deploy` on
  `main`. The workers.dev and preview URLs are closed, so the custom domain is the only address
  (D-012). No API token is stored anywhere. `public/_headers` carries the security headers, which
  apply because the Worker has no script. Lessons carried over from federal-budget's D-010:
  pin pnpm exactly in `packageManager` (Workers Builds otherwise uses pnpm 9, which can't read
  the lockfile); deny wrangler's `esbuild` and `workerd` build scripts in `pnpm-workspace.yaml`;
  Web Analytics comes from the zone's automatic setup on the proxied custom domain, and its
  beacon reports to the same-origin `/cdn-cgi/rum`. Unknown paths return 404, which is
  fine for a one-page site. Vite's `assetsInlineLimit` is 0, so no font becomes a `data:`
  URI that `font-src 'self'` would block.
- **CI:** a GitHub Actions workflow runs lint, typecheck, tests and build. It is a required
  check on `main`, so only green code merges, and so only green code deploys.

## Data

`sites.json` and `geo.json` ship exactly as the artifact published them. The agent never opens
the records. Tests check shape and internal consistency only: 220 sites; counts of 166 on the list,
7 proposed and 47 removed, matching the page's copy; every status, site type, contaminant and
medium code is a known key; IDs are unique; every outline belongs to a site; coordinates fall
inside the five states' bounding box; `public/` copies match `legacy/` byte for byte. Evan
spot-checks the figures against EPA's profiles.

## Definition of done

- [x] Differential suite green: the TS build matches the legacy page in every scenario.
- [x] Unit tests, Biome and `tsc` green; prek hooks installed.
- [x] CI is a required check on `main`.
- [x] `https://superfund.evanappel.me` serves the build over HTTPS. A curl check confirms a 200,
      the title, the security headers, both data files, and the font and scripts served from self.
- [x] `*.workers.dev` origin status recorded in `project.toml`.
- [~] `project.toml` and README updated (done); domain atlas refreshed (registry updated, republish pending a clean probe run).
