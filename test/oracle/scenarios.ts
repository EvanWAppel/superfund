// The fixed scenario set the port must reproduce (PRD, "Scenarios"; T-O04). Sites are named
// by file index only, so no record content appears here.
import type { Size } from "./harness";

export type Step =
  | { click: string }
  | { change: [id: string, value: string] }
  | { input: [id: string, value: string] }
  | { hash: string }
  | { hashRow: number }
  | { resize: Size }
  | { hover: number }
  | { mapClick: number }
  | { leave: true }
  | { snap: string }
  /** Open each list row in turn, snapshot its detail panel, then go back. */
  | { eachRow: true };

export interface Scenario {
  name: string;
  /** Boot with this hash already in the URL. */
  hash?: string;
  /** Boot with #site-<id of the site at this file index>. */
  hashRow?: number;
  failFetch?: boolean;
  steps: Step[];
}

const STATES = ["CA", "ID", "NV", "OR", "WA"];
const SELECTS: Record<string, string[]> = {
  status: ["F", "P", "D"],
  cat: ["M", "I", "R", "W", "O"],
  fam: ["m", "s", "b", "p", "c", "q", "g", "d", "r", "a", "l", "e", "f"],
  fed: ["1", "0"],
};
const SEARCHES = ["mine", "air force", "seattle", "lead smelter", "groundwater tce", "xqzv"];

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

  { name: "every detail panel", steps: [{ eachRow: true }] },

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
  { name: "map click selects without flying", steps: [{ mapClick: 60 }] },
  { name: "map click on filtered map", steps: [{ change: ["status", "D"] }, { mapClick: 5 }] },

  {
    name: "resize to the other size",
    steps: [{ click: "#zin" }, { snap: "zoomed" }, { resize: "phone" }],
  },
];

/** Every scenario runs at both sizes. A resize step flips to the size it isn't already. */
export const SIZES_RUN: Size[] = ["desktop", "phone"];
