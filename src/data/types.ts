// Shapes of the two frozen data files (D-004), with runtime guards used by the data tests
// and at load time.
import type { Topology } from "topojson-specification";
import { CAT, type CategoryCode, ST, STAT, type StateCode, type StatusCode } from "./tables";

/** "YYYY-MM-DD", or "" when the event hasn't happened. */
export type IsoDate = string;
export type Flag = 0 | 1;

export interface Site {
  id: string;
  epa: string;
  name: string;
  st: StateCode;
  city: string;
  county: string;
  s: StatusCode;
  lat: number;
  lon: number;
  score: number | null;
  prop: IsoDate;
  list: IsoDate;
  cc: IsoDate;
  dele: IsoDate;
  part: Flag;
  cat: CategoryCode;
  fed: Flag;
  /** Contaminant-group codes, one character each (keys of FAM). */
  fam: string;
  top: string;
  /** Media codes, one character each (keys of MED). */
  med: string;
  txt: string;
  /** Present (as 1) only on sites whose type and contaminants came from other sources. */
  alt?: 1;
}

export interface Geo {
  topo: Topology;
  /** Simplified outlines keyed by EPA id: [lon, lat] rings. */
  shapes: Record<string, [number, number][]>;
}

const STRINGS = [
  "id",
  "epa",
  "name",
  "st",
  "city",
  "county",
  "s",
  "prop",
  "list",
  "cc",
  "dele",
  "cat",
  "fam",
  "top",
  "med",
  "txt",
] as const;
const NUMBERS = ["lat", "lon", "part", "fed"] as const;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export function isSite(v: unknown): v is Site {
  if (!isObj(v)) return false;
  return (
    STRINGS.every((k) => typeof v[k] === "string") &&
    NUMBERS.every((k) => typeof v[k] === "number") &&
    (v.score === null || typeof v.score === "number") &&
    (v.alt === undefined || v.alt === 1) &&
    (v.fed === 0 || v.fed === 1) &&
    (v.part === 0 || v.part === 1) &&
    Object.hasOwn(ST, v.st as string) &&
    Object.hasOwn(STAT, v.s as string) &&
    Object.hasOwn(CAT, v.cat as string)
  );
}

export function isGeo(v: unknown): v is Geo {
  return (
    isObj(v) &&
    isObj(v.topo) &&
    v.topo.type === "Topology" &&
    isObj(v.topo.objects) &&
    isObj(v.shapes) &&
    Object.values(v.shapes).every(Array.isArray)
  );
}
