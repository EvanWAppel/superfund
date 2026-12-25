// @vitest-environment node
// The differential test must be able to fail: plant small, realistic bugs in the port's
// bundle and require that each is caught (T-U05).
import { describe, expect, it } from "vitest";
import { differ } from "./differ";
import { replaceOnce } from "./harness";
import { portHtml } from "./port";

const MUTANTS: [what: string, find: string, put: string, scenario: string][] = [
  [
    "map moves ignore reduced motion",
    "reducedMotion() ? 0 : 650",
    "reducedMotion() ? 0 : 600",
    "motion: jump",
  ],
  ["back-button copy", ">Back to list<", ">Back to the list<", "select then back"],
  ["score shown to one decimal", "s.score.toFixed(2)", "s.score.toFixed(1)", "detail panels 0–54"],
  ["status bar colour", 'bg: "var(--deep)"', 'bg: "var(--hot)"', "boot"],
  ["static copy", "Who pays", "Who pays?", "boot"],
  ["zoom buttons step", "scaleBy, 1.8)", "scaleBy, 2)", "zoom in"],
  ["search ignores case", "f.q.toLowerCase()", "f.q", "search Idaho"],
];

describe("planted bugs are caught", () => {
  it.concurrent.each(MUTANTS)(
    "%s",
    async (_what, find, put, scenario) => {
      // replaceOnce throws if the bug site moved or became ambiguous.
      const html = replaceOnce(await portHtml(), find, put);
      const { report } = await differ(html, scenario, "desktop");
      expect(report.length > 0).toBe(true);
    },
    180_000,
  );
});
