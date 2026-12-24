// Runs one scenario on legacy and on another page side by side and reports differences by
// path and hash only (D-009). Shared by the legacy self-test and the port test.
import { expect } from "vitest";
import { compareSnaps, formatDiffs } from "./compare";
import { legacyHtml } from "./harness";
import { run } from "./run";
import { SCENARIOS, type SIZES_RUN } from "./scenarios";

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
