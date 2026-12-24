// @vitest-environment node
// T-O04: every scenario, legacy against legacy, must be identical. This proves the harness
// is deterministic before the port is judged by it. G5's differential test reuses `differ`.
import { describe, expect, it } from "vitest";
import { compareSnaps, formatDiffs } from "./compare";
import { legacyHtml, type Size } from "./harness";
import { run } from "./run";
import { SCENARIOS, SIZES_RUN } from "./scenarios";
import type { Snap } from "./snapshot";

export async function differ(portHtml: string, name: string, size: (typeof SIZES_RUN)[number]) {
  const sc = SCENARIOS.find((s) => s.name === name);
  if (!sc) throw new Error(`unknown scenario ${name}`);
  const [a, b] = await Promise.all([run(legacyHtml(), sc, size), run(portHtml, sc, size)]);
  expect([...b.keys()]).toEqual([...a.keys()]);
  const out = [...a].flatMap(([label, snap]) =>
    compareSnaps(`${size} · ${name} · ${label}`, snap, b.get(label) ?? {}),
  );
  return { report: formatDiffs(out), legacy: a };
}

// Scenarios whose end state is meant to equal the boot state: they undo their own action, so
// one of their intermediate snapshots must differ instead.
const NO_OP = new Set([
  "boot",
  "state CA off",
  "state ID off",
  "state NV off",
  "state OR off",
  "state WA off",
  "zoom in then all",
  "clear filters",
  "motion: zoom buttons",
]);
// Negative tests: doing nothing is the behavior under test.
const STILL = new Set([
  "touch move shows no tooltip",
  "plain wheel doesn't zoom",
  "click on empty map",
]);
// Whether a click 20 px off a marker lands near a different one depends on the data, so
// these are compared but not checked for change.
const EITHER = new Set(["mouse click 20 px off misses", "touch tap 20 px off hits"]);
// The action logs grow with every step, so leave them out when asking "did the page change?".
const withoutLogs = ({ transitions: _t, scrolls: _s, ...rest }: Snap): Snap => rest;
const bootSnap = new Map<string, Promise<Snap>>();
const bootOf = (size: Size) => {
  const boot = SCENARIOS.find((s) => s.name === "boot");
  if (!boot) throw new Error("no boot scenario");
  if (!bootSnap.has(size)) {
    bootSnap.set(
      size,
      run(legacyHtml(), boot, size).then((m) => withoutLogs(m.get("end") ?? {})),
    );
  }
  return bootSnap.get(size) as Promise<Snap>;
};

for (const size of SIZES_RUN) {
  describe(`legacy matches itself at ${size} size`, () => {
    it.concurrent.each(SCENARIOS.map((s) => s.name))(
      "%s",
      async (name) => {
        const { report, legacy } = await differ(legacyHtml(), name, size);
        expect(report).toBe("");
        // Not vacuous: every scenario that should change the page does.
        const base = await bootOf(size);
        const moved = (label: string) =>
          compareSnaps(name, base, withoutLogs(legacy.get(label) ?? {})).length > 0;
        if (!EITHER.has(name)) expect(moved("end")).toBe(!NO_OP.has(name) && !STILL.has(name));
        if (NO_OP.has(name) && name !== "boot") {
          expect([...legacy.keys()].filter((l) => l !== "end").some(moved)).toBe(true);
        }
      },
      120_000,
    );
  });
}
