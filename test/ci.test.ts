// @vitest-environment node
import { describe, expect, it } from "vitest";
import { read } from "./helpers/paths";

describe("CI workflow", () => {
  it("pins pnpm exactly once, in packageManager", () => {
    // Workers Builds and pnpm/action-setup both read packageManager; a range or a second pin
    // lets them disagree, and Workers Builds falls back to pnpm 9 without it (federal-budget
    // PR #7 review).
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+$/);
    expect(pkg.devEngines).toBeUndefined();
    expect(read(".github/workflows/ci.yml")).not.toMatch(/^\s+version:/m);
    // The lockfile must not carry a second pnpm pin of its own (federal-budget has a stale one).
    expect(read("pnpm-lock.yaml")).not.toContain("packageManagerDependencies");
  });

  it("pins every action to a full commit SHA", () => {
    const uses = [...read(".github/workflows/ci.yml").matchAll(/uses: (\S+)/g)].map((m) => m[1]);
    expect(uses.length).toBeGreaterThan(0);
    for (const u of uses) expect(u).toMatch(/@[0-9a-f]{40}$/);
  });

  it("runs lint, typecheck, test and build", () => {
    const ci = read(".github/workflows/ci.yml");
    for (const step of ["lint", "typecheck", "test", "build"]) {
      expect(ci).toContain(`run: pnpm ${step}`);
    }
  });
});
