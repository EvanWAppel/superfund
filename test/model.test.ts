// @vitest-environment node
// The pure model against the legacy helpers and the frozen data (T-M01–T-M04). Cross-checks
// assert mismatch counts only, so a failure never prints a site record.
import { geoConicConformal } from "d3";
import { describe, expect, it } from "vitest";
import { FAM, ST } from "../src/data/tables";
import type { Site } from "../src/data/types";
import {
  cityVisible,
  countText,
  countyVisible,
  day,
  detailFacts,
  EMPTY_FILTER,
  esc,
  type Filter,
  famCounts,
  fitTarget,
  flyTarget,
  hit,
  markerIcon,
  markerPaint,
  markerPath,
  perYear,
  searchText,
  stateLabelVisible,
  statusSegments,
  timeline,
  withSearch,
} from "../src/model";
import { legacyFn } from "./helpers/legacy";
import { read } from "./helpers/paths";

const raw: Site[] = JSON.parse(read("public/sites.json"));
const sites = raw.map(withSearch);
const mismatches = <T>(xs: T[], f: (x: T) => boolean) => xs.filter((x) => !f(x)).length;

const lEsc = legacyFn<(s: unknown) => string>("esc");
const lPt = legacyFn<(s: string, r: number) => string>("pt");
const lPaint = legacyFn<(s: string) => string>("paint");
const lMark = legacyFn<(s: string) => string>("mark", { pt: lPt, paint: lPaint });
const lDay = legacyFn<(d: string) => string>("day");
const lHit = (f: Filter) => legacyFn<(s: unknown) => boolean>("hit", { f });
// Legacy builds the search text inline in start(); this is that expression, verbatim.
const lHay = (x: Site) =>
  [x.name, x.city, x.county, ST[x.st], x.top, x.txt, x.epa, [...x.fam].map((c) => FAM[c]).join(" ")]
    .join(" ")
    .toLowerCase();

describe("text helpers", () => {
  it("escapes exactly as legacy does", () => {
    for (const s of [`a&b<c>"d'e`, "", 5, "plain", "&#38;"]) expect(esc(s)).toBe(lEsc(s));
    expect(mismatches(sites, (s) => esc(s.txt) === lEsc(s.txt))).toBe(0);
  });

  it("formats dates exactly as legacy does", () => {
    for (const d of ["", "1983-09-08", "2000-02-29", "2026-12-15"]) expect(day(d)).toBe(lDay(d));
    const all = sites.flatMap((s) => [s.prop, s.list, s.cc, s.dele]);
    expect(mismatches(all, (d) => day(d) === lDay(d))).toBe(0);
  });

  it("builds the same search text", () => {
    expect(mismatches(sites, (s) => searchText(s) === lHay(s))).toBe(0);
    expect(mismatches(sites, (s) => s.hay === lHay(s))).toBe(0);
  });
});

describe("filtering", () => {
  const filters: Filter[] = [
    EMPTY_FILTER,
    ...Object.keys(ST).map((st) => ({ ...EMPTY_FILTER, st })),
    ...["F", "P", "D"].map((status) => ({ ...EMPTY_FILTER, status })),
    ...["M", "I", "R", "W", "O"].map((cat) => ({ ...EMPTY_FILTER, cat })),
    ...Object.keys(FAM).map((fam) => ({ ...EMPTY_FILTER, fam })),
    ...["1", "0"].map((fed) => ({ ...EMPTY_FILTER, fed })),
    ...["mine", "Air Force", "seattle", "lead smelter", "groundwater tce", "xqzv", "ca"].map(
      (q) => ({
        ...EMPTY_FILTER,
        q,
      }),
    ),
    { ...EMPTY_FILTER, st: "CA", fam: "s", status: "F", fed: "0", q: "valley" },
  ];

  it("matches legacy's hit() for every site under every filter", () => {
    for (const f of filters) {
      const legacy = lHit(f);
      expect(mismatches(sites, (s) => hit(s, f) === legacy(s))).toBe(0);
    }
  });

  it("narrows under each filter and never widens", () => {
    for (const f of filters.slice(1))
      expect(sites.filter((s) => hit(s, f)).length).toBeLessThan(220);
    expect(sites.filter((s) => hit(s, EMPTY_FILTER)).length).toBe(220);
  });

  it("writes the count line", () => {
    expect(countText(220, 220)).toBe("All 220 sites");
    expect(countText(12, 220)).toBe("12 of 220 sites");
    expect(countText(0, 220)).toBe("0 of 220 sites");
  });
});

describe("markers", () => {
  it("draws the same path, paint and icon as legacy for each status", () => {
    for (const s of ["F", "P", "D"] as const) {
      for (const r of [5.5, 12]) expect(markerPath(s, r)).toBe(lPt(s, r));
      expect(markerPaint(s)).toBe(lPaint(s));
      expect(markerIcon(s)).toBe(lMark(s));
    }
  });
});

describe("map rules", () => {
  it("shows city tiers at legacy's zoom thresholds", () => {
    expect([cityVisible(1, 1, 800), cityVisible(1, 1.5, 500), cityVisible(1, 1.6, 500)]).toEqual([
      true,
      false,
      true,
    ]);
    expect([cityVisible(2, 1.8, 800), cityVisible(2, 1.81, 800)]).toEqual([false, true]);
    expect([cityVisible(3, 3.5, 800), cityVisible(3, 3.6, 800)]).toEqual([false, true]);
    expect([cityVisible(4, 9, 800), cityVisible(4, 9.1, 800)]).toEqual([false, true]);
  });

  it("hides state names above 3x and shows counties above 1.7x", () => {
    expect([stateLabelVisible(3), stateLabelVisible(3.01)]).toEqual([true, false]);
    expect([countyVisible(1.7), countyVisible(1.71)]).toEqual([false, true]);
  });

  it("fits a box the way legacy's fit() does", () => {
    const proj = geoConicConformal()
      .parallels([34, 47])
      .rotate([118.5, 0])
      .scale(2000)
      .translate([400, 300]);
    const t = fitTarget(proj, [-123.1, 47, -121.9, 48], 880, 656);
    // Legacy: k = min(60, .86 * min(W/(x1-x0), H/(y1-y0))), centred on the box.
    const p = proj([-123.1, 48]) as [number, number];
    const q = proj([-121.9, 47]) as [number, number];
    const [x0, x1] = [Math.min(p[0], q[0]), Math.max(p[0], q[0])];
    const [y0, y1] = [Math.min(p[1], q[1]), Math.max(p[1], q[1])];
    expect(t.k).toBe(Math.min(60, 0.86 * Math.min(880 / (x1 - x0), 656 / (y1 - y0))));
    expect([t.cx, t.cy]).toEqual([(x0 + x1) / 2, (y0 + y1) / 2]);
    expect(fitTarget(proj, [-125, 30, -110, 50], 880, 656, 0.5).k).toBe(0.5);
  });

  it("flies to at least 8x, keeping a deeper zoom", () => {
    expect(flyTarget([10, 20], 1)).toEqual({ k: 8, cx: 10, cy: 20 });
    expect(flyTarget([10, 20], 30)).toEqual({ k: 30, cx: 10, cy: 20 });
  });
});

describe("detail", () => {
  it("orders the timeline by date and drops missing events", () => {
    const s = {
      ...sites[0],
      prop: "1990-01-02",
      list: "1989-05-06",
      cc: "",
      dele: "2001-01-01",
    } as Site;
    expect(timeline(s)).toEqual([
      ["Listed", "1989-05-06"],
      ["Proposed", "1990-01-02"],
      ["Removed", "2001-01-01"],
    ]);
  });

  it("names counties, pads the EPA profile id and lists media", () => {
    const base = sites[0] as Site;
    const one = detailFacts({ ...base, county: "Kern", id: "1234", med: "SG" });
    expect(one.countyLabel).toBe("Kern County");
    expect(one.profileUrl).toBe(
      "https://cumulis.epa.gov/supercpad/cursites/csitinfo.cfm?id=0001234",
    );
    expect(one.media).toBe("soil, groundwater");
    const two = detailFacts({ ...base, county: "Kern, Tulare", med: "" });
    expect(two.countyLabel).toBe("Kern, Tulare counties");
    expect(two.media).toBe("");
  });
});

describe("chart aggregates", () => {
  it("splits sites into the four status segments", () => {
    const seg = statusSegments(sites);
    expect(seg.map((s) => s.n)).toEqual([
      7,
      sites.filter((s) => s.s === "F" && !s.cc).length,
      sites.filter((s) => s.s === "F" && s.cc).length,
      47,
    ]);
    expect(seg.reduce((a, s) => a + s.n, 0)).toBe(220);
  });

  it("counts contaminant groups, largest first, ties in table order", () => {
    const c = famCounts(sites);
    expect(c.map(([k]) => k).sort()).toEqual(Object.keys(FAM).sort());
    for (let i = 1; i < c.length; i++) {
      const [ka, na] = c[i - 1] as [string, number];
      const [kb, nb] = c[i] as [string, number];
      expect(
        na > nb || (na === nb && Object.keys(FAM).indexOf(ka) < Object.keys(FAM).indexOf(kb)),
      ).toBe(true);
    }
  });

  it("counts sites listed per year, removed ones included", () => {
    const y = perYear(sites);
    expect(Object.values(y).reduce((a, b) => a + b, 0)).toBe(sites.filter((s) => s.list).length);
  });
});
