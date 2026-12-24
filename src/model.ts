// Pure logic, ported from the legacy page's script and kept to its exact expressions so the
// rendered output matches (D-002). No DOM access here.
import { CAT, FAM, MED, ST, type StatusCode } from "./data/tables";
import type { IsoDate, Site } from "./data/types";

export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const day = (d: IsoDate) =>
  d
    ? new Date(`${d}T12:00`).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "";

// ---- search and filters ----------------------------------------------------------------

export type SearchableSite = Site & { hay: string };

export const searchText = (x: Site) =>
  [x.name, x.city, x.county, ST[x.st], x.top, x.txt, x.epa, [...x.fam].map((c) => FAM[c]).join(" ")]
    .join(" ")
    .toLowerCase();

export const withSearch = (x: Site): SearchableSite => ({ ...x, hay: searchText(x) });

/** Filter state. Empty strings mean "any"; `sel` is the selected site id. */
export interface Filter {
  q: string;
  st: string;
  status: string;
  cat: string;
  fam: string;
  fed: string;
  sel: string;
}

export const EMPTY_FILTER: Readonly<Filter> = Object.freeze({
  q: "",
  st: "",
  status: "",
  cat: "",
  fam: "",
  fed: "",
  sel: "",
});

export const hit = (s: SearchableSite, f: Filter) =>
  (!f.st || s.st === f.st) &&
  (!f.status || s.s === f.status) &&
  (!f.cat || s.cat === f.cat) &&
  (!f.fam || s.fam.includes(f.fam)) &&
  // Legacy compares the number to the select's string loosely (s.fed==f.fed).
  (f.fed === "" || String(s.fed) === f.fed) &&
  (!f.q ||
    f.q
      .toLowerCase()
      .split(/\s+/)
      .every((w) => s.hay.includes(w)));

export const countText = (n: number, total: number) =>
  n === total ? `All ${n} sites` : `${n} of ${total} sites`;

// ---- markers ---------------------------------------------------------------------------

/** Diamond for proposed sites, circle otherwise, as an SVG path centred on 0,0. */
export const markerPath = (s: StatusCode, r: number) =>
  s === "P"
    ? `M0 ${-r * 1.25}L${r * 1.25} 0L0 ${r * 1.25}L${-r * 1.25} 0Z`
    : `M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

export const markerPaint = (s: StatusCode) =>
  s === "F"
    ? 'fill="var(--hot)" stroke="var(--ring)" stroke-width="1.3"'
    : s === "P"
      ? 'fill="var(--prop)" stroke="#221a00" stroke-width="1.3"'
      : 'fill="var(--land)" stroke="var(--done)" stroke-width="2.6"';

/** The paint attributes as name/value pairs, for setting on an SVG element. */
export const markerPaintAttrs = (s: StatusCode): [string, string][] =>
  [...markerPaint(s).matchAll(/([\w-]+)="([^"]+)"/g)].map((m) => [m[1] as string, m[2] as string]);

export const markerIcon = (s: StatusCode) =>
  `<svg viewBox="-8 -8 16 16" aria-hidden="true"><path d="${markerPath(s, 5.5)}" ${markerPaint(s)}/></svg>`;

/** Draw order: removed under listed under proposed. */
export const markerOrder = (a: Site, b: Site) => "DFP".indexOf(a.s) - "DFP".indexOf(b.s);

// ---- map rules -------------------------------------------------------------------------

export const cityVisible = (tier: number, k: number, width: number) =>
  tier === 1 ? k >= (width < 600 ? 1.6 : 1) : tier === 2 ? k > 1.8 : tier === 3 ? k > 3.5 : k > 9;

export const stateLabelVisible = (k: number) => !(k > 3);
export const countyVisible = (k: number) => k > 1.7;

/** Zoom target: scale k, centred on projected point (cx, cy). */
export interface Target {
  k: number;
  cx: number;
  cy: number;
}

type Projection = (p: [number, number]) => [number, number] | null;

/** Legacy fit(): frame a [west, south, east, north] box at 86% of the view, capped at max. */
export function fitTarget(
  proj: Projection,
  [a, b, c, d]: readonly [number, number, number, number],
  W: number,
  H: number,
  max = 60,
): Target {
  const p = proj([a, d]) as [number, number];
  const q = proj([c, b]) as [number, number];
  const x0 = Math.min(p[0], q[0]);
  const x1 = Math.max(p[0], q[0]);
  const y0 = Math.min(p[1], q[1]);
  const y1 = Math.max(p[1], q[1]);
  const k = Math.min(max, 0.86 * Math.min(W / (x1 - x0), H / (y1 - y0)));
  return { k, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

/** Legacy flyTo(): centre a site at no less than 8x. */
export const flyTarget = ([cx, cy]: [number, number], k: number): Target => ({
  k: Math.max(k, 8),
  cx,
  cy,
});

// ---- detail ----------------------------------------------------------------------------

export type TimelineEvent = [label: string, date: IsoDate];

export const timeline = (s: Site): TimelineEvent[] =>
  (
    [
      ["Proposed", s.prop],
      ["Listed", s.list],
      ["Construction complete", s.cc],
      ["Removed", s.dele],
    ] as TimelineEvent[]
  )
    .filter((x) => x[1])
    // Legacy's comparator, kept as is: it never returns 0, which fixes the tie order.
    .sort((a, b) => (a[1] < b[1] ? -1 : 1));

export const detailFacts = (s: Site) => ({
  state: ST[s.st],
  countyLabel: `${s.county} ${s.county.includes(",") ? "counties" : "County"}`,
  category: CAT[s.cat],
  media: [...s.med].map((m) => MED[m]).join(", "),
  profileUrl: `https://cumulis.epa.gov/supercpad/cursites/csitinfo.cfm?id=${s.id.padStart(7, "0")}`,
});

// ---- charts ----------------------------------------------------------------------------

export interface Segment {
  label: string;
  n: number;
  bg: string;
  fg: string;
  note: string;
}

export function statusSegments(sites: Site[]): Segment[] {
  const F = sites.filter((s) => s.s === "F");
  return [
    {
      label: "Proposed",
      n: sites.filter((s) => s.s === "P").length,
      bg: "var(--prop)",
      fg: "#221a00",
      note: "Waiting for a final decision, some since the 1990s.",
    },
    {
      label: "Listed, work under way",
      n: F.filter((s) => !s.cc).length,
      bg: "var(--hot)",
      fg: "light-dark(#fff,#1a0c05)",
      note: "Being studied, designed or built.",
    },
    {
      label: "Listed, construction complete",
      n: F.filter((s) => s.cc).length,
      bg: "var(--deep)",
      fg: "var(--seaink)",
      note: "Remedy in place, still monitored or treating water.",
    },
    {
      label: "Removed from the list",
      n: sites.filter((s) => s.s === "D").length,
      bg: "var(--done)",
      fg: "light-dark(#fff,#06201d)",
      note: "Cleanup goals met.",
    },
  ];
}

/** [group code, site count], largest first; the stable sort keeps table order on ties. */
export const famCounts = (sites: Site[]): [string, number][] =>
  Object.keys(FAM)
    .map((k): [string, number] => [k, sites.filter((s) => s.fam.includes(k)).length])
    .sort((a, b) => b[1] - a[1]);

export function perYear(sites: Site[]): Record<string, number> {
  const by: Record<string, number> = {};
  for (const s of sites) {
    if (s.list) {
      const y = s.list.slice(0, 4);
      by[y] = (by[y] ?? 0) + 1;
    }
  }
  return by;
}
