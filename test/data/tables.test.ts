// @vitest-environment node
// The lookup tables are ported verbatim: each one must equal the constant in the legacy
// page's script, evaluated from its source text (T-D01).
import { describe, expect, it } from "vitest";
import { CAT, CITY, FAM, JUMP, MED, ST, STAT, STATE_LABELS } from "../../src/data/tables";
import { read } from "../helpers/paths";

const src = read("legacy/index.html");
const legacyConst = (name: string): unknown => {
  const m = new RegExp(`(?:const |,)${name}=(\\{[^;]*?\\}|\\[\\[.*?\\]\\]);`).exec(src);
  if (!m) throw new Error(`legacy constant ${name} not found`);
  return new Function(`return ${m[1]}`)();
};

describe("lookup tables match legacy", () => {
  it.each([
    ["ST", ST],
    ["STAT", STAT],
    ["CAT", CAT],
    ["FAM", FAM],
    ["MED", MED],
    ["CITY", CITY],
    ["JUMP", JUMP],
  ])("%s", (name, table) => {
    // Entries, not toEqual on the objects: key order sets option, chip and bar order.
    expect(Object.entries(table)).toEqual(Object.entries(legacyConst(name) as object));
  });

  it("state labels", () => {
    const m = /const sl=(\[\[.*?\]\]);/.exec(src);
    expect(m).not.toBeNull();
    expect(STATE_LABELS).toEqual(new Function(`return ${m?.[1]}`)());
  });

  it("keeps key order, which drives option, chip and bar order", () => {
    expect(Object.keys(FAM).join("")).toBe("msbpcqgdralef");
    expect(Object.keys(ST)).toEqual(["CA", "ID", "NV", "OR", "WA"]);
  });

  it("is frozen, tuples included", () => {
    for (const t of [ST, STAT, CAT, FAM, MED, CITY, JUMP, STATE_LABELS]) {
      expect(Object.isFrozen(t)).toBe(true);
    }
    for (const row of [...CITY, ...JUMP, ...STATE_LABELS]) expect(Object.isFrozen(row)).toBe(true);
  });
});
