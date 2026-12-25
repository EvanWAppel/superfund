// @vitest-environment node
// Self-tests for the oracle harness (T-O01–T-O03). Nothing here prints page content.
import { afterEach, describe, expect, it } from "vitest";
import { compareSnaps, formatDiffs } from "./compare";
import { boot, LOAD_FAILED, legacyHtml, type Page } from "./harness";
import { MARKUP_FIELDS, normalize, snapshot } from "./snapshot";

let pages: Page[] = [];
const open = async (...args: Parameters<typeof boot>) => {
  const p = await boot(...args);
  pages.push(p);
  return p;
};
afterEach(() => {
  for (const p of pages) p.close();
  pages = [];
});

describe("legacy boot", () => {
  for (const size of ["desktop", "phone"] as const) {
    it(`draws the list, charts and map at ${size} size with no errors`, async () => {
      const p = await open(legacyHtml(), { size });
      const s = snapshot(p);
      expect(s.count).toMatch(/^All \d+ sites$/);
      expect(p.document.querySelectorAll("#svg path").length).toBeGreaterThan(100);
      expect(p.document.querySelectorAll("#panel .list button").length).toBeGreaterThan(100);
      expect(p.document.querySelectorAll("#years rect").length).toBeGreaterThan(10);
      expect(p.errors.length).toBe(0);
    }, 20_000);
  }

  it("projects differently at phone size than at desktop size", async () => {
    const d = snapshot(await open(legacyHtml(), { size: "desktop" }));
    const m = snapshot(await open(legacyHtml(), { size: "phone" }));
    expect(compareSnaps("sizes", d, m).length).toBeGreaterThan(0);
  }, 20_000);

  it("shows the load-failure message when the data can't be fetched", async () => {
    const p = await open(legacyHtml(), { size: "desktop", failFetch: true });
    expect(snapshot(p).count).toBe(LOAD_FAILED);
    expect(p.document.querySelectorAll("#svg *").length).toBe(0);
  }, 20_000);
});

describe("style normalization (D-006)", () => {
  it("treats a style attribute and the same CSSOM writes as equal", async () => {
    const p = await open(legacyHtml(), { size: "desktop" });
    const a = p.document.createElement("div");
    a.setAttribute("style", "flex:12;background:var(--prop);color:#221a00");
    const b = p.document.createElement("div");
    b.style.color = "#221a00";
    b.style.flex = "12";
    b.style.background = "var(--prop)";
    expect(normalize(a, { outer: true })).toBe(normalize(b, { outer: true }));
    expect(normalize(a, { outer: true }).includes("var(--prop)")).toBe(true);
  }, 20_000);

  it("keeps var() shorthands, so different colours compare different", async () => {
    const p = await open(legacyHtml(), { size: "desktop" });
    const a = p.document.createElement("div");
    a.setAttribute("style", "background:var(--prop)");
    const b = p.document.createElement("div");
    b.setAttribute("style", "background:var(--hot)");
    expect(normalize(a, { outer: true }) === normalize(b, { outer: true })).toBe(false);
  }, 20_000);

  it("records namespaces, so an SVG path and an HTML path compare different", async () => {
    const p = await open(legacyHtml(), { size: "desktop" });
    const g = p.document.createElement("div");
    g.append(p.document.createElementNS("http://www.w3.org/2000/svg", "path"));
    const h = p.document.createElement("div");
    h.append(p.document.createElement("path"));
    expect(normalize(g) === normalize(h)).toBe(false);
  }, 20_000);
});

describe("hashed comparator (D-009)", () => {
  it("finds no difference between two identical boots", async () => {
    const a = snapshot(await open(legacyHtml(), { size: "desktop" }));
    const b = snapshot(await open(legacyHtml(), { size: "desktop" }));
    expect(formatDiffs(compareSnaps("boot", a, b))).toBe("");
  }, 20_000);

  it("reports an injected change by path and hash, never by content", async () => {
    const a = await open(legacyHtml(), { size: "desktop" });
    const b = await open(legacyHtml(), { size: "desktop" });
    const row = b.document.querySelector("#panel .list b");
    const original = row?.textContent ?? "";
    expect(original.length).toBeGreaterThan(0);
    if (row) row.textContent = "INJECTED";
    const diffs = compareSnaps("boot", snapshot(a), snapshot(b));
    expect(diffs.map((d) => d.field)).toEqual(["panel"]);
    const out = formatDiffs(diffs);
    expect(out).toMatch(/panel/);
    expect(out).toMatch(/[0-9a-f]{8}/);
    expect(out.includes(original)).toBe(false);
    expect(out.includes("INJECTED")).toBe(false);
  }, 20_000);

  it("compares every markup field structurally", () => {
    expect(MARKUP_FIELDS).toEqual(
      expect.arrayContaining([
        "body",
        "panel",
        "svg",
        "stand",
        "standkey",
        "fambars",
        "years",
        "key",
      ]),
    );
  });
});
