// @vitest-environment node
// T-U06: the built stylesheet keeps every legacy rule, light-dark(), media queries and
// reduced motion included, once both are read through the same CSS parser.
import { JSDOM } from "jsdom";
import { build, type Rolldown } from "vite";
import { describe, expect, it } from "vitest";
import { read, root } from "./helpers/paths";

// The minifier reorders declarations inside a rule (safely) and writes `max-width: N` as the
// equivalent range `(width<=N)`, so compare each rule as its selector plus a sorted set of
// declarations, with range queries read back as max-width.
// It also writes `background:none` as the equivalent `background:0 0` (both reset every
// background longhand to its initial value), which jsdom expands differently.
const unrange = (css: string) =>
  css
    .replace(/\(width<=(\d+px)\)/g, "(max-width:$1)")
    .replace(/background:0 0\b/g, "background:none");

const flatten = (list: CSSRuleList, prefix = ""): string[] =>
  [...list].flatMap((r) => {
    if ("selectorText" in r && "style" in r) {
      const st = (r as CSSStyleRule).style;
      const decl = [...Array(st.length).keys()]
        .map((i) => `${st.item(i)}:${st.getPropertyValue(st.item(i))}`)
        .sort()
        .join(";");
      return [`${prefix}${(r as CSSStyleRule).selectorText}{${decl}}`];
    }
    if ("media" in r && "cssRules" in r) {
      const m = r as CSSMediaRule;
      return flatten(m.cssRules, `${prefix}@media ${m.media.mediaText} `);
    }
    return [`${prefix}${r.cssText}`];
  });

const rules = (css: string): string[] => {
  const doc = new JSDOM("").window.document;
  const style = doc.createElement("style");
  style.textContent = unrange(css);
  doc.head.append(style);
  return flatten(style.sheet?.cssRules as CSSRuleList).map((r) => r.replace(/\s+/g, " "));
};

const legacyCss = () => {
  const html = read("legacy/index.html");
  return html.slice(html.indexOf("<style>") + 7, html.indexOf("</style>"));
};

async function builtCss(): Promise<string> {
  const out = (await build({ root, logLevel: "silent", build: { write: false } })) as
    | Rolldown.RolldownOutput
    | Rolldown.RolldownOutput[];
  const files = (Array.isArray(out) ? out : [out]).flatMap((o) => o.output);
  const css = files.find((f) => f.type === "asset" && f.fileName.endsWith(".css"));
  if (css?.type !== "asset") throw new Error("no CSS asset in the build");
  return String(css.source);
}

describe("CSS parity", () => {
  it("src/style.css is the legacy stylesheet, verbatim", () => {
    expect(read("src/style.css").endsWith(legacyCss())).toBe(true);
  });

  it("the minified build keeps every legacy rule", async () => {
    const legacy = rules(legacyCss());
    // Fontsource's @font-face rules are the one intended addition (T-P01).
    const built = rules(await builtCss()).filter((r) => !r.startsWith("@font-face"));
    expect(legacy.length).toBeGreaterThan(80);
    expect(legacy.filter((r) => !built.includes(r))).toEqual([]);
    expect(built.filter((r) => !legacy.includes(r))).toEqual([]);
  }, 60_000);

  it("adds self-hosted @font-face rules for Overpass 400, 600 and 800", async () => {
    const faces = rules(await builtCss()).filter((r) => r.startsWith("@font-face"));
    for (const w of ["400", "600", "800"]) {
      expect(faces.some((r) => r.includes("Overpass") && r.includes(`font-weight: ${w}`))).toBe(
        true,
      );
    }
  }, 60_000);

  it("keeps the features older targets would rewrite", async () => {
    const css = await builtCss();
    for (const s of ["light-dark(", "prefers-reduced-motion", "width<=940px", "width<=760px"]) {
      expect(css.includes(s)).toBe(true);
    }
  }, 60_000);
});
