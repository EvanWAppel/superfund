# TASKS — superfund

`[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked.

All groups run **linear**, as in federal-budget. Each group gets one branch and one PR, and a
fresh-context review runs before each merge to `main`.

## G0 · Requirements
- [x] T-R01 Import the artifact into `legacy/` unchanged
- [~] T-R02 PRD, TASKS and DECISIONS drafted from the interview; awaiting Evan's confirmation
- [x] T-R03 Switch `CLAUDE.md`/`AGENTS.md`/`project.toml` toolchain rules from Python to TypeScript

## G1 · Scaffold
- [ ] T-S01 pnpm + Vite + strict TS + Vitest (jsdom) + Biome; scripts `dev build test lint typecheck check`
- [ ] T-S02 prek hooks: Biome, tsc, Vitest
- [ ] T-S03 GitHub Actions CI (lint, typecheck, test, build, SHA-pinned actions); required status check on `main`
- [ ] T-S04 `wrangler.jsonc`: assets-only Worker serving `./dist`

## G2 · Oracle
- [ ] T-O01 jsdom harness for `legacy/index.html`: inject d3 7.9.0 and topojson-client 3.1.0 from node_modules in place of the CDN tags, serve `sites.json`/`geo.json` to `fetch`, stub `ResizeObserver` and the reduced-motion `matchMedia` query, give `#map` and `#years` fixed sizes, and use a fresh JSDOM with a real URL per scenario
- [ ] T-O02 Scenario list (see PRD): boot, every filter value, searches, combos, reset, all 220 detail panels, deep links, Back, contaminant bars, jump and zoom buttons, load failure
- [ ] T-O03 Record goldens to `test/golden/*.json`; a harness test asserts the legacy page matches its own goldens

## G3 · Data (test-first)
- [ ] T-D01 `src/data/types.ts` and the lookup tables (ST, STAT, CAT, FAM, MED, CITY, JUMP, state labels), ported verbatim
- [ ] T-D02 Copy `sites.json`/`geo.json` to `public/data/`; shape and consistency tests (counts, codes, unique IDs, outlines, bounds, byte equality with `legacy/`)

## G4 · Model (test-first, against goldens)
- [ ] T-M01 Search text, `hit` filter, counts and count text
- [ ] T-M02 Dates, timeline, score gauge, detail fields
- [ ] T-M03 Marker path and paint, city- and state-label visibility, fit-to-bounds transform
- [ ] T-M04 Chart aggregates: status stack, contaminant bars, sites per year

## G5 · UI (test-first, against goldens)
- [ ] T-U01 Port the CSS verbatim; `index.html` shell; inline `style=""` attributes become classes or CSSOM writes (strict CSP)
- [ ] T-U02 Render the filters, list, detail panel and charts
- [ ] T-U03 The d3 map: layers, zoom, tooltip, halo, jump, state and zoom buttons, resize
- [ ] T-U04 Events, filter state, hash routing (`#site-<id>`, `#map`, `hashchange`)
- [ ] T-U05 DOM golden test: TS build booted in jsdom reproduces every scenario
- [ ] T-U06 CSS parity test: built CSS keeps every legacy rule, including `light-dark()`, the media queries and reduced motion; pin `build.cssTarget`

## G6 · Launch polish
- [ ] T-P01 Self-host Overpass 400/600/800 (@fontsource)
- [ ] T-P02 OG/Twitter meta, `og:image`, favicon
- [ ] T-P03 `public/_headers`: strict CSP (no `'unsafe-inline'`; adds `https://static.cloudflareinsights.com` to `script-src` and `https://cloudflareinsights.com` to `connect-src`), HSTS, nosniff, referrer, frame-ancestors

## G7 · Deploy
- [ ] T-L01 Evan connects the repo in Workers Builds (build `pnpm build`, deploy `npx wrangler deploy`) and enables Web Analytics
- [ ] T-L02 Custom domain `superfund.evanappel.me` on the Worker
- [ ] T-L03 curl smoke test of the live domain; record the `*.workers.dev` status
- [ ] T-L04 Update `project.toml` (`deploy.host = "self"` with a comment) and README; refresh the domain atlas
