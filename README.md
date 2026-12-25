# superfund

**Live:** https://superfund.evanappel.me

A map of the 220 Superfund sites in California, Idaho, Nevada, Oregon and Washington: 166 on the
National Priorities List, 7 proposed and 47 cleaned up enough to be removed. Filter by state, status,
site type, contaminant or owner, choose a marker to read what went wrong there, then read how the program
works and who pays for it.

## How it's built

Vite and vanilla TypeScript, with d3 for the map and no framework. The page began as a single-file
claude.ai artifact, kept frozen in `legacy/`. The rewrite is a faithful port, and the old page is the
proof. A jsdom harness boots both pages side by side, plays 98 scenarios at desktop and phone sizes, and
compares everything a reader would see: copy, list, detail panels, charts, every map marker, transition
timings. Differences are reported as paths and hashes, never content, so the agent that wrote the port
never reads the site records (D-002, D-009). It works like tracing paper over an original drawing.

| Path | What |
|---|---|
| `src/data/` | Lookup tables ported verbatim from the artifact; types for the two data files |
| `src/model.ts` | Pure logic: search and filters, markers, map rules, detail facts, chart geometry |
| `src/main.ts`, `src/ui/` | The page: rendering, the d3 map, events, CSP-safe styles |
| `public/` | `sites.json` and `geo.json` (a frozen snapshot, byte-identical to `legacy/`), headers, icons |
| `test/oracle/` | The differential harness, its scenarios and the planted-bug test |

## Commands

```sh
pnpm install
pnpm dev     # local server
pnpm check   # lint, typecheck, tests (a few minutes: the oracle boots every scenario twice), build
pnpm og      # re-render public/og.png after the data changes; look at it before committing
```

## Data

EPA's National Priorities List layer, updated December 15, 2026, and read on December 23, 2026.
Site types and contaminants come from EPA's Superfund data reports. The snapshot doesn't update itself;
see the page's "Sources and limits" section.

## Deploy

An assets-only Cloudflare Worker (`wrangler.jsonc`), meant to be deployed by Workers Builds on every merge to `main`.
Those builds currently fail (see `BLOCKED.md`): the live site was deployed by hand with `wrangler deploy` from `main`.
`superfund.evanappel.me` is the only address. Security headers, including a strict CSP, live in
`public/_headers`. `main` is protected, and the CI check must pass before anything merges.
