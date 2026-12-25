# TASKS — superfund

`[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked.

All groups run **linear**, as in federal-budget. Each group gets one branch and one PR, and a
fresh-context review runs before each merge to `main`.

## G0 · Requirements
- [x] T-R01 Import the artifact into `legacy/` unchanged
- [x] T-R02 PRD, TASKS and DECISIONS drafted from the interview; D-001 to D-009 confirmed by Evan 2026-12-24; D-010 to D-012 confirmed 2026-12-25
- [x] T-R03 Switch `CLAUDE.md`/`AGENTS.md`/`project.toml` toolchain rules from Python to TypeScript

## G1 · Scaffold
- [x] T-S01 pnpm + Vite + strict TS + Vitest (jsdom) + Biome; scripts `dev build test lint typecheck check`; pnpm pinned exactly in `packageManager`; `assetsInlineLimit: 0`
- [x] T-S02 prek hooks: Biome, tsc, Vitest
- [x] T-S03 GitHub Actions CI (lint, typecheck, test, build, SHA-pinned actions); required status check on `main` (`check` required since 2026-12-24)
- [x] T-S04 `wrangler.jsonc`: assets-only Worker serving `./dist`; deny wrangler's `esbuild`/`workerd` build scripts in `pnpm-workspace.yaml`

## G2 · Oracle harness (D-002, D-009)
- [x] T-O01 jsdom harness for `legacy/index.html`: d3 7.9.0 and topojson-client 3.1.0 UMD builds evaluated inside the window in place of the CDN tags; stubs for `fetch` (relative URLs, plus a failing variant), `ResizeObserver`, `scrollIntoView` and reduced-motion `matchMedia`; sized `#map`/`#years` and `innerWidth` for desktop and phone; waits for d3 transitions and async `hashchange`; a fresh JSDOM with a real URL per scenario
- [x] T-O02 Boot guard: every scenario except load failure asserts the "did not load" message is absent and the map drew
- [x] T-O03 Snapshot extractor (see PRD "What's compared") with style normalization (D-006), and a hashed comparator that reports scenario, id, field and hashes only, never content
- [x] T-O04 Scenario list (see PRD), desktop and phone; harness self-test: legacy against legacy is identical, and an injected change is caught and reported without content
- [x] T-O05 PR #3 review: cssText style normalization (H1), whole-body and `#svg` outer snapshots (H2), namespaces, transition durations, scroll options, `history.length`, more search and map-gesture scenarios, a motion-on set, loud timeouts, chunked detail panels, the port contract in the PRD

## G3 · Data (test-first)
- [x] T-D01 `src/data/types.ts` and the lookup tables (ST, STAT, CAT, FAM, MED, CITY, JUMP, state labels), ported verbatim
- [x] T-D02 Copy `sites.json`/`geo.json` to `public/`; shape and consistency tests (counts, codes, unique IDs, outlines, bounds, byte equality with `legacy/`)
- [x] T-D03 PR #4 review: order-aware table tests, stricter `isSite` (codes and flags), true byte equality, quiet JSON parse, deep-frozen tuples

## G4 · Model (test-first, checked against legacy internals)
- [x] T-M01 Search text, `hit` filter, counts and count text
- [x] T-M02 Dates, timeline, score gauge, detail fields
- [x] T-M03 Marker path and paint, city- and state-label visibility, fit-to-bounds transform
- [x] T-M04 Chart aggregates: status stack, contaminant bars, sites per year
- [x] T-M05 PR #5 review: score gauge, full detail facts, yearsMarkup and famBarWidth with legacy operation order, toTransform d3 chain; hay and yr cross-checked from legacy source

## G5 · UI (test-first, against the differential suite)
- [x] T-U01 Port the CSS verbatim; `index.html` shell; inline `style=""` attributes become classes or CSSOM writes (strict CSP)
- [x] T-U02 Render the filters, list, detail panel and charts
- [x] T-U03 The d3 map: layers, zoom, tooltip, halo, jump, state and zoom buttons, resize
- [x] T-U04 Events, filter state, hash routing (`#site-<id>`, `#map`, `hashchange`)
- [x] T-U05 Differential test: the TS build, bundled as an IIFE and booted in jsdom, matches legacy in every scenario; d3 sub-packages pinned to the versions inside d3 7.9.0
- [x] T-U06 CSS parity test: built CSS keeps every legacy rule, including `light-dark()`, the media queries and reduced motion; pin `build.cssTarget`

- [x] T-U07 Mutation test: seven planted bugs in the port bundle are each caught by the differential suite
- [x] T-U08 PR #6 review: strict-mode IIFE, build asserts the d3-transition patch ships, keep legacy try around replaceState, console.warn on load failure, ⌘-wheel, 160× and right-edge tooltip scenarios

## G6 · Launch polish
- [x] T-P01 Self-host Overpass 400/600/800 (@fontsource)
- [x] T-P02 OG/Twitter meta, `og:image`, favicon
- [x] T-P04 PR #7 review: og script typechecked, no raw innerHTML style= writes, no remote url()/@import, precise image alt plus twitter:image:alt
- [x] T-P03 `public/_headers`: strict CSP (no `'unsafe-inline'`; `script-src` adds `https://static.cloudflareinsights.com`; the auto-injected beacon reports to same-origin `/cdn-cgi/rum`, so `connect-src 'self'`), HSTS, nosniff, referrer, frame-ancestors

## G7 · Deploy
- [x] T-L01 Evan created Worker `superfund` with Workers Builds from the repo (2026-12-24)
- [x] T-L02 Custom domain `superfund.evanappel.me` on the Worker, proxied, so Web Analytics' automatic setup injects the beacon
- [x] T-L03 curl smoke test of the live domain (200, title, headers, data files, assets from self, no injected inline `<script>` such as Rocket Loader or bot-detection scripts, which the CSP would block); record the `*.workers.dev` status (closed, D-012; PR preview builds turned off by Evan 2026-12-25). Done 2026-12-25: live page 200 with every header, one module script, no inline or third-party scripts, data byte-identical, fonts and og image served, workers.dev 404. Workers Builds failed on every `main` build, so `main` (56d2c2c) was deployed by hand with `wrangler deploy` at Evan's go-ahead; see BLOCKED.md
- [~] T-L04 Update `project.toml` (`deploy.host = "self"` with a comment) and README; refresh the domain atlas (project.toml and README done; superfund added to the domain atlas registry, republish deferred: probes were flaky under machine load on 2026-12-25)
