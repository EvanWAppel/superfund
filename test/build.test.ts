// @vitest-environment node
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { build, resolveConfig } from "vite";
import { describe, expect, it } from "vitest";
import { root } from "./helpers/paths";

describe("vite build", () => {
  it("never inlines an asset, since font-src 'self' blocks data: URIs", async () => {
    const cfg = await resolveConfig({ root, logLevel: "silent" }, "build");
    expect(cfg.build.assetsInlineLimit).toBe(0);
  });

  it("emits index.html with the page title and a bundled script, inlining nothing", async () => {
    const outDir = mkdtempSync(join(tmpdir(), "sf-build-"));
    await build({ root, logLevel: "silent", build: { outDir, emptyOutDir: true } });
    try {
      const html = readFileSync(join(outDir, "index.html"), "utf8");
      const doc = new JSDOM(html).window.document;
      expect(doc.title).toBe("Western Superfund sites");
      const script = doc.querySelector('script[type="module"]');
      expect(script?.getAttribute("src")).toMatch(/^\/assets\/[^/]+\.js$/);
      // The shipped bundle must keep d3-transition's patch on selection.prototype, which
      // tree-shaking could drop; the jsdom suite only runs an IIFE build (PR #6 review).
      const js = readdirSync(join(outDir, "assets")).filter((f) => f.endsWith(".js"));
      expect(
        js.some((f) =>
          readFileSync(join(outDir, "assets", f), "utf8").includes("prototype.transition="),
        ),
      ).toBe(true);
      // font-src 'self' blocks data: URIs, so nothing may be inlined (PRD, Hosting).
      for (const f of readdirSync(join(outDir, "assets"))) {
        expect(readFileSync(join(outDir, "assets", f), "utf8")).not.toContain("data:font");
      }
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  }, 30_000);
});
