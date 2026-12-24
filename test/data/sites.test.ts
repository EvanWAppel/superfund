// @vitest-environment node
// Shape and consistency checks on the frozen data (D-004, T-D02). Assertions compare counts
// and booleans only, so a failure never prints a site record.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CAT, FAM, MED, ST, STAT } from "../../src/data/tables";
import { isGeo, isSite } from "../../src/data/types";
import { read, root } from "../helpers/paths";

// A JSON SyntaxError quotes the text around the fault, which would print record content.
const quietParse = (path: string): unknown => {
  try {
    return JSON.parse(read(path));
  } catch {
    throw new Error(`${path} is not valid JSON`);
  }
};
const bytes = (path: string) => readFileSync(resolve(root, path));
const sites = quietParse("public/sites.json") as unknown[];
const geo = quietParse("public/geo.json");
const typed = sites.filter(isSite);
const count = (f: (s: (typeof typed)[number]) => boolean) => typed.filter(f).length;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

describe("public data", () => {
  it("is byte-identical to the legacy files", () => {
    expect(bytes("public/sites.json").equals(bytes("legacy/sites.json"))).toBe(true);
    expect(bytes("public/geo.json").equals(bytes("legacy/geo.json"))).toBe(true);
  });

  it("has 220 well-typed sites: 166 listed, 7 proposed, 47 removed, as the page says", () => {
    expect(sites.length).toBe(220);
    expect(typed.length).toBe(220);
    expect([
      count((s) => s.s === "F"),
      count((s) => s.s === "P"),
      count((s) => s.s === "D"),
    ]).toEqual([166, 7, 47]);
  });

  it("uses only known codes", () => {
    expect(count((s) => !(s.st in ST))).toBe(0);
    expect(count((s) => !(s.s in STAT))).toBe(0);
    expect(count((s) => !(s.cat in CAT))).toBe(0);
    expect(count((s) => [...s.fam].some((c) => !(c in FAM)))).toBe(0);
    expect(count((s) => [...s.med].some((c) => !(c in MED)))).toBe(0);
  });

  it("has unique site and EPA ids", () => {
    expect(new Set(typed.map((s) => s.id)).size).toBe(220);
    expect(new Set(typed.map((s) => s.epa)).size).toBe(220);
    expect(count((s) => !/^\d+$/.test(s.id))).toBe(0);
  });

  it("rejects records with unknown codes or flags", () => {
    const base = typed[0] as object;
    for (const bad of [
      { st: "AZ" },
      { s: "X" },
      { cat: "Z" },
      { fed: 2 },
      { part: true },
      { alt: 0 },
    ]) {
      expect(isSite({ ...base, ...bad })).toBe(false);
    }
  });

  it("has fed and part flags of 0 or 1 and dates that are empty or ISO", () => {
    expect(count((s) => ![0, 1].includes(s.fed) || ![0, 1].includes(s.part))).toBe(0);
    expect(
      count((s) => [s.prop, s.list, s.cc, s.dele].some((d) => d !== "" && !DATE.test(d))),
    ).toBe(0);
  });

  it("marks the 19 sites filled from other sources, as the footer says", () => {
    expect(count((s) => s.alt === 1)).toBe(19);
  });

  it("places every site inside the five states' bounding box", () => {
    expect(count((s) => s.lat < 32.5 || s.lat > 49.1 || s.lon < -124.9 || s.lon > -111)).toBe(0);
  });

  it("has state and county TopoJSON and 20 outlines, each keyed to a site", () => {
    expect(isGeo(geo)).toBe(true);
    if (!isGeo(geo)) return;
    expect(Object.keys(geo.topo.objects).sort()).toEqual(["counties", "states"]);
    const epa = new Set(typed.map((s) => s.epa));
    const keys = Object.keys(geo.shapes);
    expect(keys.length).toBe(20);
    expect(keys.filter((k) => !epa.has(k)).length).toBe(0);
  });
});
