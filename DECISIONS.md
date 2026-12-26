# DECISIONS — the Ledger

The durable *why*. One entry per decision with a **real trade-off** — what was chosen, what was rejected, and why. Append-only; newest at the bottom. The agent drafts the entry; the human confirms it.

## D-001 · 2026-12-24 · Rebuild in TypeScript, not ship the artifact as-is
**Chose:** a faithful rewrite to Vite + vanilla TypeScript, with pnpm, Vitest, Biome and tsc, the same toolchain as federal-budget.
**Rejected:** shipping the single-file artifact with light hardening, as reactor-sim did (fastest, but the logic stays untestable and it isn't TypeScript); adding features in v1 (puts Sunday at risk); a UI framework (the page is plain DOM plus d3).
**Why:** Evan asked for TypeScript. Pure modules can be unit-tested. This overrides the uv/pytest/ruff/ty defaults in the portfolio `CLAUDE.md` for this project only. Confirmed by Evan in the interview.

## D-002 · 2026-12-24 · The frozen legacy page is the oracle, map included
**Chose:** keep the artifact as `legacy/`, drive it in jsdom with d3 and topojson injected from `node_modules`, fetch served locally, and a fixed map size, and record its output (including each marker's transform and visibility) for a fixed scenario set. The TS build must match exactly. (How the comparison runs is D-009.)
**Rejected:** unit tests against hand-computed expectations only; checks that skip the map because jsdom has no layout.
**Why:** "faithful" needs an oracle. d3's projection and zoom math are pure arithmetic, so once the box has a size jsdom can record the map too. Cost: the harness stubs `ResizeObserver`, `matchMedia` and element sizes, and pixel rendering stays unverified (CSS parity covers styling). Confirmed by Evan 2026-12-24.

## D-003 · 2026-12-24 · Assets-only Cloudflare Worker via Workers Builds *(preview URLs amended by D-012)*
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

## D-006 · 2026-12-24 · Strict CSP; computed styles go through the CSSOM
**Chose:** the port sets bar widths, the score gauge and the chart segment colors with `el.style`, and turns the static `style=""` attributes into classes, so the CSP needs no `'unsafe-inline'` for styles.
**Rejected:** allowing `'unsafe-inline'` styles to keep the markup closer to legacy.
**Why:** the legacy page writes inline style attributes, which a strict CSP blocks, and federal-budget hit the same thing (its D-006). CSSOM writes are allowed under a CSP and render the same pixels. The differential test strips `style` attributes and compares each element's parsed `el.style` declarations instead (PR #1 review). Confirmed by Evan 2026-12-24.

## D-007 · 2026-12-24 · GitHub Actions as a required check
**Chose:** a CI workflow (lint, typecheck, test, build) that is a required status check on `main`.
**Rejected:** relying on local prek hooks and the orchestrator's central Check alone.
**Why:** Workers Builds deploys whatever reaches `main` without running the tests. A required check means only green code merges, so only green code deploys. It needs no secrets. Same as federal-budget's D-007. Confirmed by Evan 2026-12-24.

## D-008 · 2026-12-24 · `deploy.host = "self"` until `_system` has a Cloudflare value
**Chose:** `host = "self"` in `project.toml`, with a comment that it's a Cloudflare Worker, as movie-money does.
**Rejected:** `"cloudflare-workers"` (power-mix) or `"cloudflare"` (reactor-sim), which fail today's schema.
**Why:** it validates now. Trade-off: the fleet still records the same host three ways until `_system` adds a value. Confirmed by Evan in the interview.

## D-009 · 2026-12-24 · Live differential test with hashed output, not stored goldens
**Chose:** each test boots the legacy page and the TS build side by side in jsdom, plays the same scenario on both and compares them. A custom comparator reports only the scenario, the id, the field and short hashes, never the content.
**Rejected:** recorded goldens as federal-budget does them (all 220 detail panels would copy every site record into about 10 MB of JSON, and any diff the agent reads shows raw records); hashed recorded goldens (just as safe, but stores a second derived copy of the data); plain goldens with the guardrail waived.
**Why:** PR #1 review found that stored goldens put raw site records in the agent's view, which conflicts with D-004. `legacy/` is frozen, so a live comparison proves the same thing as a recording. Cost: every test run boots the legacy page too, which is slower, and debugging a mismatch means working from ids and hashes. Confirmed by Evan 2026-12-24.

## D-010 · 2026-12-24 · Only a failed data load shows the reload message *(confirmed by Evan 2026-12-25)*
**Chose:** the port shows "The site data did not load…" only when fetching or parsing `sites.json`/`geo.json` fails. An error while drawing the page is left to throw, so it reaches the console.
**Rejected:** copying legacy's `.catch`, which turns *any* boot error into the reload message.
**Why:** the house rule is "don't hide or wrap errors", and the PR #1 review showed how that catch hides bugs. Readers see the same thing whenever the data fails to arrive. The only difference is on a bug, where legacy blames the network and the port fails loudly. The load-failure scenario still matches legacy exactly.

## D-011 · 2026-12-24 · Template and static styles go through `data-css` and the CSSOM *(confirmed by Evan 2026-12-25)*
**Chose:** `index.html` and the render templates keep legacy's `style="..."` text, but as `data-css`, which `src/ui/dom.ts` moves into `el.style` and then removes. This applies D-006 to static markup too.
**Rejected:** converting the static styles to classes (the whole-body comparison would then differ from legacy); keeping `style` attributes (the strict CSP drops them).
**Why:** one mechanism serves the strict CSP and the differential test, and the templates stay close to legacy. Cost: until the script runs, the nine static elements lack their small margins and the font-size tweak. That doesn't matter, because the page draws nothing without the script anyway.

## D-012 · 2026-12-24 · One public address: close workers.dev and preview URLs (amends D-003) *(confirmed by Evan 2026-12-25)*
**Chose:** `workers_dev: false` and `preview_urls: false` in `wrangler.jsonc`, so `superfund.evanappel.me` is the only address, and PR preview builds get turned off in the dashboard (Evan did so 2026-12-25).
**Rejected:** D-003's preview URLs on workers.dev, which the PRD had kept open for PR previews.
**Why:** both workers.dev toggles were already off when Evan created the Worker, and `wrangler deploy` would have switched them back on. federal-budget made the same call (its D-011), and showed that PR preview builds fail on the beta `wrangler preview` command while `main` deploys fine. Analytics only injects on the proxied custom domain, so it sees all traffic. Cost: PRs get no preview link. Required CI and the differential suite remain the merge gate.

## D-013 · 2026-12-26 · Wrangler builds the site before deploying
**Chose:** `build.command = "pnpm build"` in `wrangler.jsonc`, so `wrangler deploy` builds `dist/` itself.
**Rejected:** relying only on the Workers Builds dashboard's build command.
**Why:** Workers Builds ran `npx wrangler deploy` straight after install and failed with no `dist/` (the log Evan pasted on 2026-12-25). With the build in config, the deploy works whatever the dashboard says, and `wrangler deploy` by hand stays one command. Cost: if the dashboard build command is also set, the site builds twice, which adds a couple of seconds.
