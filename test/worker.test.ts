// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { root } from "./helpers/paths";

const read = (p: string) => readFileSync(resolve(root, p), "utf8");
// wrangler.jsonc allows // comments; strip whole-line ones before parsing.
const jsonc = (p: string) => JSON.parse(read(p).replace(/^\s*\/\/.*$/gm, ""));

describe("Cloudflare Worker config (D-003)", () => {
  it("is an assets-only Worker named superfund serving dist/", () => {
    const w = jsonc("wrangler.jsonc");
    expect(w.name).toBe("superfund");
    expect(w.main).toBeUndefined();
    expect(w.assets).toEqual({ directory: "./dist" });
    expect(w.compatibility_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("denies wrangler's native build scripts, which an assets-only deploy never needs", () => {
    const ws = read("pnpm-workspace.yaml");
    expect(ws).toMatch(/esbuild: false/);
    expect(ws).toMatch(/workerd: false/);
  });
});
