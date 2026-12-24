// @vitest-environment node
// T-U05: the TS page matches the legacy page in every scenario, at both sizes (D-002, D-009).
import { describe, expect, it } from "vitest";
import { differ } from "./differ";
import { portHtml } from "./port";
import { SCENARIOS, SIZES_RUN } from "./scenarios";

for (const size of SIZES_RUN) {
  describe(`port matches legacy at ${size} size`, () => {
    it.concurrent.each(SCENARIOS.map((s) => s.name))(
      "%s",
      async (name) => {
        const { report } = await differ(await portHtml(), name, size);
        expect(report).toBe("");
      },
      300_000,
    );
  });
}
