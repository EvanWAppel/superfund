# DECISIONS — the Ledger

The durable *why*. One entry per decision with a **real trade-off** — what was chosen, what was rejected, and why. Append-only; newest at the bottom. The agent drafts the entry; the human confirms it.

## D-001 · 2026-12-24 · Rebuild in TypeScript, not ship the artifact as-is
**Chose:** a faithful rewrite to Vite + vanilla TypeScript, with pnpm, Vitest, Biome and tsc, the same toolchain as federal-budget.
**Rejected:** shipping the single-file artifact with light hardening, as reactor-sim did (fastest, but the logic stays untestable and it isn't TypeScript); adding features in v1 (puts Sunday at risk); a UI framework (the page is plain DOM plus d3).
**Why:** Evan asked for TypeScript. Pure modules can be unit-tested. This overrides the uv/pytest/ruff/ty defaults in the portfolio `CLAUDE.md` for this project only. Confirmed by Evan in the interview.

## D-002 · 2026-12-24 · Golden master against the frozen legacy page, map included *(drafted — awaiting Evan's confirmation)*
**Chose:** keep the artifact as `legacy/`, drive it in jsdom with d3 and topojson injected from `node_modules`, fetch served locally, and a fixed map size, and record its output (including each marker's transform and visibility) for a fixed scenario set. The TS build must match exactly.
**Rejected:** unit tests against hand-computed expectations only; goldens that skip the map because jsdom has no layout.
**Why:** "faithful" needs an oracle. d3's projection and zoom math are pure arithmetic, so once the box has a size jsdom can record the map too. Cost: the harness stubs `ResizeObserver`, `matchMedia` and element sizes, and pixel rendering stays unverified (CSS parity covers styling).

## D-003 · 2026-12-24 · Assets-only Cloudflare Worker via Workers Builds
**Chose:** an assets-only Worker configured in `wrangler.jsonc`, serving `dist/`, built and deployed by Workers Builds on merge to `main`, with preview URLs on other branches.
**Rejected:** Cloudflare Pages (power-mix moved off it, since Cloudflare is moving static hosting to Workers); Vercel (DNS is on Cloudflare, and no interactive sibling uses Vercel).
**Why:** it matches power-mix and movie-money, the config lives in the repo, no API token is stored, and DNS is one hop away. Trade-off: merging to `main` *is* deploying, so the merge is the human approval gate. Confirmed by Evan in the interview.

## D-004 · 2026-12-24 · Ship the data as a frozen snapshot; Evan verifies
**Chose:** copy `sites.json` and `geo.json` byte for byte from the artifact, with shape and consistency tests only. Evan spot-checks the figures.
**Rejected:** a refresh script that rebuilds `sites.json` from EPA's ArcGIS layer.
**Why:** site types and contaminants came from EPA's FY2024 reports plus hand fills for 19 sites, so a faithful automated refresh is a project of its own and won't fit the weekend. The agent never opens the records. Risk: an error in the artifact's data ships with it. Confirmed by Evan in the interview.

## D-005 · 2026-12-24 · v1 departures from the artifact
**Chose:** drop the `window.claude.hot` hooks; bundle d3 and topojson-client from npm; self-host Overpass; add OG/Twitter meta, an `og:image` and a favicon; add strict `_headers`; enable Cloudflare Web Analytics.
**Rejected:** a byte-faithful port that keeps the CDN scripts and Google Fonts.
**Why:** the hooks only work in the artifact runtime. Bundling and self-hosting remove every third-party request except the analytics beacon, so the CSP can stay `self`-only. Confirmed by Evan in the interview.

## D-006 · 2026-12-24 · Strict CSP; computed styles go through the CSSOM *(drafted — awaiting Evan's confirmation)*
**Chose:** the port sets bar widths, the score gauge and the chart segment colors with `el.style`, and turns the static `style=""` attributes into classes, so the CSP needs no `'unsafe-inline'` for styles.
**Rejected:** allowing `'unsafe-inline'` styles to keep the markup closer to legacy.
**Why:** the legacy page writes inline style attributes, which a strict CSP blocks, and federal-budget hit the same thing (its D-006). CSSOM writes are allowed under a CSP and render the same pixels. The goldens compare computed style values, not raw `style` markup.

## D-007 · 2026-12-24 · GitHub Actions as a required check *(drafted — awaiting Evan's confirmation)*
**Chose:** a CI workflow (lint, typecheck, test, build) that is a required status check on `main`.
**Rejected:** relying on local prek hooks and the orchestrator's central Check alone.
**Why:** Workers Builds deploys whatever reaches `main` without running the tests. A required check means only green code merges, so only green code deploys. It needs no secrets. Same as federal-budget's D-007.

## D-008 · 2026-12-24 · `deploy.host = "self"` until `_system` has a Cloudflare value
**Chose:** `host = "self"` in `project.toml`, with a comment that it's a Cloudflare Worker, as movie-money does.
**Rejected:** `"cloudflare-workers"` (power-mix) or `"cloudflare"` (reactor-sim), which fail today's schema.
**Why:** it validates now. Trade-off: the fleet still records the same host three ways until `_system` adds a value. Confirmed by Evan in the interview.
