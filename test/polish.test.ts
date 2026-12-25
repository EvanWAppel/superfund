// @vitest-environment node
// G6 launch polish, checked on the production build: self-hosted font, link-preview meta,
// favicon, og image and security headers (T-P01–T-P03, D-005, D-006).
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { read, root } from "./helpers/paths";

const SITE = "https://superfund.evanappel.me/";
let out = "";
const file = (p: string) => readFileSync(join(out, p), "utf8");
const assets = () => readdirSync(join(out, "assets"));

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), "sf-polish-"));
  await build({ root, logLevel: "silent", build: { outDir: out, emptyOutDir: true } });
}, 60_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe("self-hosted Overpass (T-P01)", () => {
  it("ships latin 400, 600 and 800 as woff2 next to the page", () => {
    for (const w of [400, 600, 800]) {
      expect(
        assets().some((f) => f.startsWith(`overpass-latin-${w}-normal`) && f.endsWith(".woff2")),
      ).toBe(true);
    }
  });

  it("references no remote URL or @import from its CSS and JS", () => {
    const code = assets()
      .filter((f) => /\.(js|css)$/.test(f))
      .map((f) => file(`assets/${f}`))
      .join("\n");
    expect(/url\(\s*["']?https?:/.test(code)).toBe(false);
    expect(code.includes("@import")).toBe(false);
  });

  it("loads nothing from a third party", () => {
    const text = [
      file("index.html"),
      ...assets()
        .filter((f) => /\.(js|css)$/.test(f))
        .map((f) => file(`assets/${f}`)),
    ].join("\n");
    for (const host of ["fonts.googleapis", "fonts.gstatic", "cdnjs.cloudflare", "cdn.jsdelivr"]) {
      expect(text.includes(host)).toBe(false);
    }
  });
});

describe("link previews and favicon (T-P02)", () => {
  const head = () => new JSDOM(file("index.html")).window.document.head;
  const meta = (sel: string) => head().querySelector(sel)?.getAttribute("content") ?? "";

  it("describes the page for search and social cards", () => {
    expect(meta('meta[name="description"]').length).toBeGreaterThan(60);
    expect(meta('meta[property="og:title"]')).toBe("Western Superfund sites");
    expect(meta('meta[property="og:description"]')).toBe(meta('meta[name="description"]'));
    expect(meta('meta[property="og:url"]')).toBe(SITE);
    expect(meta('meta[property="og:image"]')).toBe(`${SITE}og.png`);
    expect(meta('meta[name="twitter:card"]')).toBe("summary_large_image");
    expect(head().querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(SITE);
  });

  it("has an SVG favicon and a 1200×630 og.png", () => {
    expect(head().querySelector('link[rel="icon"]')?.getAttribute("href")).toBe("/favicon.svg");
    expect(file("favicon.svg").startsWith("<svg")).toBe(true);
    const png = readFileSync(join(out, "og.png"));
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
  });

  it("copies the data files", () => {
    for (const f of ["sites.json", "geo.json"]) expect(existsSync(join(out, f))).toBe(true);
  });
});

describe("security headers (T-P03)", () => {
  const headers = () => read("public/_headers");
  const csp = () => /Content-Security-Policy: (.*)/.exec(headers())?.[1] ?? "";

  it("ships _headers with the build", () => {
    expect(file("_headers")).toBe(headers());
  });

  it("has a strict CSP: nothing inline, only the analytics beacon from outside", () => {
    expect(csp().includes("'unsafe-inline'")).toBe(false);
    expect(csp().includes("'unsafe-eval'")).toBe(false);
    expect(csp()).toMatch(/default-src 'none'/);
    expect(csp()).toMatch(/script-src 'self' https:\/\/static\.cloudflareinsights\.com;/);
    for (const d of [
      "style-src 'self'",
      "font-src 'self'",
      "img-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
    ]) {
      expect(csp().includes(d)).toBe(true);
    }
  });

  it("sets HSTS, nosniff and a referrer policy, and caches hashed assets for good", () => {
    for (const h of [
      "Strict-Transport-Security: max-age=31536000",
      "X-Content-Type-Options: nosniff",
      "Referrer-Policy: strict-origin-when-cross-origin",
    ]) {
      expect(headers().includes(h)).toBe(true);
    }
    expect(headers()).toMatch(
      /\/assets\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/,
    );
    const rules = headers()
      .split("\n")
      .filter((l) => !l.startsWith("#"))
      .join("\n");
    expect(rules.includes("no-transform")).toBe(false);
  });

  it("writes style= only through setHtml, which moves it into the CSSOM", () => {
    // Direct innerHTML/insertAdjacentHTML writes would have style attributes dropped by the
    // CSP, so any template carrying style= must go through setHtml (D-006, D-011).
    const src = [read("src/main.ts"), read("src/model.ts")].join("\n");
    const direct = [...src.matchAll(/(?:\.innerHTML\s*=|insertAdjacentHTML\()([^;]*)/g)].map(
      (m) => m[1] ?? "",
    );
    expect(direct.some((d) => d.includes("style="))).toBe(false);
    expect(/style="/.test(read("src/model.ts"))).toBe(false);
  });

  it("has no inline script or style in the built page", () => {
    const doc = new JSDOM(file("index.html")).window.document;
    expect([...doc.querySelectorAll("script")].every((s) => s.hasAttribute("src"))).toBe(true);
    expect(doc.querySelectorAll("style, [style]").length).toBe(0);
  });
});
