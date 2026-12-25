// The fixed scenario set the port must reproduce (PRD, "Scenarios"; T-O04). Sites are named
// by file index only, so no record content appears here.
import { SITE_COUNT, type Size } from "./harness";

export type Step =
  | { click: string }
  | { change: [id: string, value: string] }
  | { input: [id: string, value: string] }
  | { hash: string }
  | { hashRow: number }
  | { resize: Size }
  | { searchEpa: number }
  | { hover: number; touch?: boolean }
  /** Click near the n-th visible marker, dx px to its right; touch clicks hit within 24 px. */
  | { mapClick: number; dx?: number; touch?: boolean }
  | { emptyClick: true }
  | { leave: true }
  | { wheel: { ctrl: boolean; meta?: boolean } }
  /** Hover the visible marker furthest right, to exercise the tooltip's edge clamp. */
  | { hoverEdge: true }
  | { dblclick: true }
  | { drag: [dx: number, dy: number] }
  | { snap: string }
  /** Open list rows from..to-1 in turn, snapshot each detail panel, then go back. */
  | { rows: [from: number, to: number] };

export interface Scenario {
  name: string;
  /** Boot with this hash already in the URL. */
  hash?: string;
  /** Boot with #site-<id of the site at this file index>. */
  hashRow?: number;
  failFetch?: boolean;
  /** Run with prefers-reduced-motion off, so map moves animate. */
  motion?: boolean;
  steps: Step[];
}

const STATES = ["CA", "ID", "NV", "OR", "WA"];
const SELECTS: Record<string, string[]> = {
  status: ["F", "P", "D"],
  cat: ["M", "I", "R", "W", "O"],
  fam: ["m", "s", "b", "p", "c", "q", "g", "d", "r", "a", "l", "e", "f"],
  fed: ["1", "0"],
};
const SEARCHES = [
  "mine",
  "air force",
  "Air Force",
  "  MINE  ",
  "seattle",
  "lead smelter",
  "groundwater tce",
  "Idaho",
  "PFAS",
  "xqzv",
];
const CHUNK = 55;

export const SCENARIOS: Scenario[] = [
  { name: "boot", steps: [] },
  { name: "load-failure", failFetch: true, steps: [] },

  ...STATES.flatMap((st) => [
    { name: `state ${st}`, steps: [{ click: `[data-st="${st}"]` }] },
    {
      name: `state ${st} off`,
      steps: [{ click: `[data-st="${st}"]` }, { snap: "on" }, { click: `[data-st="${st}"]` }],
    },
  ]),
  ...Object.entries(SELECTS).flatMap(([id, values]) =>
    values.map((v) => ({ name: `${id}=${v}`, steps: [{ change: [id, v] as [string, string] }] })),
  ),
  ...SEARCHES.map((q) => ({
    name: `search ${q}`,
    steps: [{ input: ["q", q] as [string, string] }],
  })),

  {
    name: "combo CA solvents",
    steps: [{ click: '[data-st="CA"]' }, { change: ["fam", "s"] }],
  },
  { name: "combo removed mining", steps: [{ change: ["status", "D"] }, { change: ["cat", "I"] }] },
  { name: "combo air federal", steps: [{ input: ["q", "air"] }, { change: ["fed", "1"] }] },
  {
    name: "clear filters",
    steps: [
      { click: '[data-st="WA"]' },
      { change: ["status", "F"] },
      { input: ["q", "mine"] },
      { snap: "filtered" },
      { click: "#reset" },
    ],
  },

  ...Array.from({ length: Math.ceil(SITE_COUNT / CHUNK) }, (_, i) => ({
    name: `detail panels ${i * CHUNK}–${Math.min(SITE_COUNT, (i + 1) * CHUNK) - 1}`,
    steps: [{ rows: [i * CHUNK, Math.min(SITE_COUNT, (i + 1) * CHUNK)] as [number, number] }],
  })),
  { name: "search by EPA id", steps: [{ searchEpa: 17 }] },

  { name: "deep link on load", hashRow: 0, steps: [] },
  { name: "deep link on load, later site", hashRow: 150, steps: [] },
  { name: "deep link on load, unknown id", hash: "#site-9999999", steps: [] },
  {
    name: "deep link on hashchange",
    steps: [{ hashRow: 40 }, { snap: "first" }, { hashRow: 200 }],
  },
  { name: "unknown id on hashchange", steps: [{ hash: "#site-9999999" }] },
  {
    name: "select then back",
    steps: [{ click: "#panel .list li:nth-child(4) button" }, { snap: "open" }, { click: "#back" }],
  },
  {
    name: "filter while selected keeps the hash",
    steps: [{ click: "#panel .list li:nth-child(3) button" }, { change: ["status", "F"] }],
  },
  {
    name: "state chip while selected",
    steps: [{ click: "#panel .list li:nth-child(5) button" }, { click: '[data-st="OR"]' }],
  },

  ...["s", "m", "f"].map((k) => ({ name: `contaminant bar ${k}`, steps: [{ click: `#fb-${k}` }] })),
  ...[0, 1, 2, 3, 4].map((j) => ({ name: `jump ${j}`, steps: [{ click: `[data-j="${j}"]` }] })),

  { name: "zoom in", steps: [{ click: "#zin" }] },
  {
    name: "zoom in twice, out once",
    steps: [{ click: "#zin" }, { click: "#zin" }, { click: "#zout" }],
  },
  { name: "zoom in then all", steps: [{ click: "#zin" }, { snap: "zoomed" }, { click: "#zfit" }] },
  {
    name: "zoom past county and city tiers",
    steps: [{ click: '[data-j="2"]' }, { click: "#zin" }],
  },

  { name: "hover marker", steps: [{ hover: 0 }, { snap: "first" }, { hover: 120 }] },
  { name: "hover then leave", steps: [{ hover: 30 }, { leave: true }] },
  { name: "touch move shows no tooltip", steps: [{ hover: 30, touch: true }] },
  { name: "zoom hides the tooltip", steps: [{ hover: 30 }, { snap: "tip" }, { click: "#zin" }] },
  { name: "map click selects without flying", steps: [{ mapClick: 60 }] },
  { name: "map click on filtered map", steps: [{ change: ["status", "D"] }, { mapClick: 5 }] },
  { name: "mouse click 20 px off misses", steps: [{ mapClick: 60, dx: 20 }] },
  { name: "touch tap 20 px off hits", steps: [{ mapClick: 60, dx: 20, touch: true }] },
  { name: "click on empty map", steps: [{ emptyClick: true }] },
  { name: "plain wheel doesn't zoom", steps: [{ wheel: { ctrl: false } }] },
  { name: "ctrl wheel zooms", steps: [{ wheel: { ctrl: true } }] },
  { name: "cmd wheel zooms", steps: [{ wheel: { ctrl: false, meta: true } }] },
  {
    name: "zoom stops at 160x",
    steps: [{ click: '[data-j="2"]' }, { click: "#zin" }, { click: "#zin" }, { click: "#zin" }],
  },
  { name: "tooltip clamps at the right edge", steps: [{ hoverEdge: true }] },
  { name: "double-click zooms", steps: [{ dblclick: true }] },
  { name: "drag pans", steps: [{ click: "#zin" }, { drag: [-60, 40] }] },
  { name: "drag clamps at the edge", steps: [{ drag: [5000, 5000] }] },

  {
    name: "resize to the other size",
    steps: [{ click: "#zin" }, { snap: "zoomed" }, { resize: "phone" }],
  },
  {
    name: "resize while selected",
    steps: [{ click: "#panel .list li:nth-child(7) button" }, { resize: "phone" }],
  },

  // With motion on, map moves animate for 650 ms and selection scrolls smoothly.
  {
    name: "motion: select from list",
    motion: true,
    steps: [{ click: "#panel .list li:nth-child(9) button" }],
  },
  { name: "motion: jump", motion: true, steps: [{ click: '[data-j="1"]' }] },
  { name: "motion: state chip", motion: true, steps: [{ click: '[data-st="NV"]' }] },
  {
    name: "motion: zoom buttons",
    motion: true,
    steps: [{ click: "#zin" }, { snap: "zoomed" }, { click: "#zfit" }],
  },
  { name: "motion: deep link on load", motion: true, hashRow: 75, steps: [] },
];

/** Every scenario runs at both sizes. A resize step flips to the size it isn't already. */
export const SIZES_RUN: Size[] = ["desktop", "phone"];
