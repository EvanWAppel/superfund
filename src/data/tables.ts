// Lookup tables, copied verbatim from the legacy page's script (T-D01). Key order matters:
// it sets the order of select options, state chips, contaminant bars and the legend.

const freeze = <T extends object>(o: T): Readonly<T> => Object.freeze(o);
const freezeRows = <T extends readonly unknown[]>(rows: T[]): readonly T[] =>
  Object.freeze(rows.map((r) => Object.freeze(r)));

export type StateCode = "CA" | "ID" | "NV" | "OR" | "WA";
export type StatusCode = "F" | "P" | "D";
export type CategoryCode = "M" | "I" | "R" | "W" | "O";

export const ST: Readonly<Record<StateCode, string>> = freeze({
  CA: "California",
  ID: "Idaho",
  NV: "Nevada",
  OR: "Oregon",
  WA: "Washington",
});

export const STAT: Readonly<Record<StatusCode, string>> = freeze({
  F: "On the National Priorities List",
  P: "Proposed for the list",
  D: "Removed from the list",
});

export const CAT: Readonly<Record<CategoryCode, string>> = freeze({
  M: "Manufacturing and processing",
  I: "Mining",
  R: "Recycling",
  W: "Waste management",
  O: "Groundwater plumes, bases and other",
});

export const FAM: Readonly<Record<string, string>> = freeze({
  m: "Metals",
  s: "Chlorinated solvents",
  b: "Petroleum and benzene",
  p: "PAHs and wood preservatives",
  c: "PCBs",
  q: "Pesticides",
  g: "Mercury",
  d: "Dioxins and furans",
  r: "Radioactive material",
  a: "Asbestos",
  l: "Perchlorate",
  e: "Explosives",
  f: "PFAS",
});

export const MED: Readonly<Record<string, string>> = freeze({
  S: "soil",
  G: "groundwater",
  D: "sediment",
  W: "solid waste",
  U: "surface water",
  V: "soil gas",
  A: "air",
  B: "buildings",
  L: "leachate or liquid waste",
  F: "landfill gas",
  H: "fish and shellfish",
  N: "free chemical liquids",
});

/** [name, lat, lon, tier]: tier 1 shows first; higher tiers need more zoom. */
export type City = readonly [name: string, lat: number, lon: number, tier: 1 | 2 | 3 | 4];
export const CITY: readonly City[] = freezeRows([
  ["Seattle", 47.61, -122.33, 1],
  ["Spokane", 47.66, -117.43, 1],
  ["Portland", 45.52, -122.68, 1],
  ["Boise", 43.62, -116.2, 1],
  ["Reno", 39.53, -119.81, 1],
  ["Las Vegas", 36.17, -115.14, 1],
  ["Sacramento", 38.58, -121.49, 1],
  ["San Francisco", 37.77, -122.42, 1],
  ["Fresno", 36.74, -119.79, 1],
  ["Los Angeles", 34.05, -118.24, 1],
  ["San Diego", 32.72, -117.16, 1],
  ["Eugene", 44.05, -123.09, 2],
  ["Yakima", 46.6, -120.51, 2],
  ["Pocatello", 42.87, -112.45, 2],
  ["Redding", 40.59, -122.39, 2],
  ["Medford", 42.33, -122.87, 2],
  ["Bakersfield", 35.37, -119.02, 2],
  ["San Jose", 37.34, -121.89, 3],
  ["Oakland", 37.8, -122.27, 3],
  ["Tacoma", 47.25, -122.44, 3],
  ["Bellingham", 48.75, -122.48, 3],
  ["Stockton", 37.96, -121.29, 3],
  ["Riverside", 33.95, -117.4, 3],
  ["Richland", 46.29, -119.28, 3],
  ["Bremerton", 47.57, -122.63, 3],
  ["Elko", 40.83, -115.76, 2],
  ["Coeur d’Alene", 47.68, -116.78, 3],
  ["Monterey", 36.6, -121.89, 3],
  ["Palo Alto", 37.44, -122.14, 4],
  ["Anaheim", 33.84, -117.91, 4],
  ["Pasadena", 34.15, -118.14, 4],
] as City[]);

/** [label, west, south, east, north] */
export type Jump = readonly [label: string, w: number, s: number, e: number, n: number];
export const JUMP: readonly Jump[] = freezeRows([
  ["Puget Sound", -123.1, 47, -121.9, 48],
  ["Portland", -123.1, 45.3, -122.2, 45.85],
  ["Silicon Valley", -122.2, 37.2, -121.7, 37.48],
  ["Los Angeles", -118.6, 33.6, -117.2, 34.4],
  ["Spokane and Silver Valley", -118.4, 47.2, -115.9, 48.1],
] as Jump[]);

/** [name, lat, lon] for the large state names drawn on the map. */
export type StateLabel = readonly [name: string, lat: number, lon: number];
export const STATE_LABELS: readonly StateLabel[] = freezeRows([
  ["Washington", 48.15, -120.3],
  ["Oregon", 43.7, -120.4],
  ["Idaho", 44.4, -114.6],
  ["Nevada", 39.9, -116.6],
  ["California", 40.75, -121.2],
] as StateLabel[]);
