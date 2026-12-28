// @vitest-environment node
// The Worker serves exactly what Vite builds (D-003).
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type ParseError, parse } from "jsonc-parser";
import { describe, expect, it } from "vitest";
import { read, root } from "./helpers/paths";

const jsonc = (path: string) => {
  const errors: ParseError[] = [];
  const out = parse(read(path), errors);
  if (errors.length) throw new Error(`${path}: invalid JSONC at offset ${errors[0]?.offset}`);
  return out;
};

describe("Worker config (D-003)", () => {
  const cfg = jsonc("wrangler.jsonc");

  it("targets the superfund Worker and serves Vite's output directory", () => {
    expect(cfg.name).toBe("superfund");
    expect(cfg.assets?.directory).toBe("./dist");
  });

  it("closes workers.dev and preview URLs, leaving the custom domain as the only address", () => {
    expect(cfg.workers_dev).toBe(false);
    expect(cfg.preview_urls).toBe(false);
  });

  it("builds dist/ itself, so a deploy never depends on the dashboard's build command", () => {
    // Workers Builds ran `npx wrangler deploy` straight after install and failed on a missing
    // dist/ (2026-12-25). Wrangler's custom build runs first, assets-only Worker included.
    expect(cfg.build?.command).toBe("pnpm build");
  });

  it("a dry-run deploy from a tree without dist/ builds it, then reads the assets", () => {
    // The exact Workers Builds failure: deploy straight after install, no dist/ yet.
    const dir = mkdtempSync(join(tmpdir(), "sf-deploy-"));
    try {
      for (const p of [
        "index.html",
        "src",
        "public",
        "package.json",
        "vite.config.ts",
        "tsconfig.json",
        "wrangler.jsonc",
      ]) {
        cpSync(resolve(root, p), join(dir, p), { recursive: true });
      }
      symlinkSync(resolve(root, "node_modules"), join(dir, "node_modules"));
      const out = execFileSync(
        resolve(root, "node_modules/.bin/wrangler"),
        ["deploy", "--dry-run"],
        {
          cwd: dir,
          encoding: "utf8",
          env: { ...process.env, WRANGLER_HIDE_BANNER: "true", WRANGLER_SEND_METRICS: "false" },
        },
      );
      expect(out.includes("[custom build]")).toBe(true);
      expect(existsSync(join(dir, "dist", "index.html"))).toBe(true);
      expect(/Read \d+ files from the assets directory/.test(out)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);

  it("has no Worker script, so _headers applies to every response", () => {
    expect(cfg.main).toBeUndefined();
    expect(cfg.assets?.run_worker_first).toBeUndefined();
  });

  it("uses a compatibility date no later than the bundled workerd", () => {
    // A date after workerd's own makes deploys risky across time zones (federal-budget PR #7).
    // workerd is wrangler's dependency, not hoisted, so resolve it from wrangler's location.
    const req = createRequire(resolve(root, "package.json"));
    const fromWrangler = createRequire(req.resolve("wrangler/package.json"));
    const workerd = JSON.parse(
      readFileSync(fromWrangler.resolve("workerd/package.json"), "utf8"),
    ).version.match(/^1\.(\d{4})(\d{2})(\d{2})\./);
    expect(workerd).not.toBeNull();
    expect(cfg.compatibility_date <= `${workerd[1]}-${workerd[2]}-${workerd[3]}`).toBe(true);
  });

  it("denies wrangler's native build scripts, which an assets-only deploy never needs", () => {
    const ws = read("pnpm-workspace.yaml");
    expect(ws).toMatch(/esbuild: false/);
    expect(ws).toMatch(/workerd: false/);
  });
});
