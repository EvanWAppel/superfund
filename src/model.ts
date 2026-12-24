// Pure logic, ported from the legacy page's script and kept to its exact expressions so the
// rendered output matches (D-002). No DOM access here.
import { type ZoomTransform, zoomIdentity } from "d3";
import { CAT, FAM, MED, ST, STAT, type StatusCode } from "./data/tables";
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

// Returns a copy; legacy mutates in place and relies on object identity (new Set(vis), s.p),
// so the UI must build this array once and use it everywhere.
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

// f.q must already be trimmed: legacy trims at input, not here.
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

/** `width` is the map box width W, not innerWidth. */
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

/**
 * The zoom transform for a target, built with legacy's exact d3 chain. d3-zoom snaps to its
 * target at the end of a transition, so this must match legacy bit for bit.
 */
export const toTransform = (t: Target, W: number, H: number): ZoomTransform =>
  zoomIdentity
    .translate(W / 2, H / 2)
    .scale(t.k)
    .translate(-t.cx, -t.cy);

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

/**
 * Everything the detail panel shows besides the timeline. Strings are raw: callers escape
 * name, county, state, contaminants and ids, as legacy does; badge and typeLine come from
 * fixed tables and legacy writes them unescaped.
 */
export const detailFacts = (s: Site) => ({
  badge: STAT[s.s],
  state: ST[s.st],
  countyLabel: `${s.county} ${s.county.includes(",") ? "counties" : "County"}`,
  category: CAT[s.cat],
  typeLine: `${CAT[s.cat]}${s.fed ? " (federal facility)" : ""}`,
  contaminants: s.top || "Not itemized in EPA’s files",
  /** Legacy gates the row on s.med itself, not on the mapped list. */
  showMedia: Boolean(s.med),
  media: [...s.med].map((m) => MED[m]).join(", "),
  partNote: Boolean(s.part),
  altNote: Boolean(s.alt),
  profileId: s.id.padStart(7, "0"),
  profileUrl: `https://cumulis.epa.gov/supercpad/cursites/csitinfo.cfm?id=${s.id.padStart(7, "0")}`,
});

/** Hazard-score gauge, or null when EPA gives none (legacy: s.score==null). */
export const scoreView = (s: Site) =>
  s.score == null ? null : { label: s.score.toFixed(2), width: `${s.score}%` };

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

/** Contaminant bar width, with legacy's operation order (n/max*100), as a CSS length. */
export const famBarWidth = (n: number, max: number) => `${(n / max) * 100}%`;

/** Legacy yr(): the sites-per-year bars, 1983–2025 on a fixed 36-site scale, as SVG markup. */
export function yearsMarkup(by: Record<string, number>, W: number): string {
  const y0 = 1983;
  const n = 43;
  const w = W / n;
  const m = 36;
  let o = "";
  for (let i = 0; i < n; i++) {
    const y = y0 + i;
    const v = by[y] || 0;
    const h = (v / m) * 195;
    if (v) {
      o += `<rect x="${i * w + 1}" y="${225 - h}" width="${Math.max(2, w - 2)}" height="${h}" fill="var(--deep)"><title>${y}: ${v}</title></rect>`;
    }
    if (y === 1983 || y === 1990) {
      o += `<text x="${i * w + w / 2}" y="${219 - h}" text-anchor="${i ? "middle" : "start"}">${v}</text>`;
    }
    if (y === 1983 || y % 10 === 0 || y === 2025) {
      o += `<text x="${y === 1983 ? 0 : y === 2025 ? W : i * w + w / 2}" y="244" text-anchor="${y === 1983 ? "start" : y === 2025 ? "end" : "middle"}">${y}</text>`;
    }
  }
  return `${o}<line x1="0" x2="${W}" y1="225.5" y2="225.5" stroke="var(--line)"/>`;
}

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
