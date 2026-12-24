// Compares two snapshots and reports only where they differ: the scenario, the field, a
// structural path of tag names and indexes, and short hashes. Never content (D-009).
import { createHash } from "node:crypto";
import { JSDOM } from "jsdom";
import { MARKUP_FIELDS, type Snap } from "./snapshot";

export interface Diff {
  scenario: string;
  field: string;
  path: string;
  what: string;
  legacy: string;
  port: string;
}

const MAX_PER_FIELD = 5;
const markup = new Set<string>(MARKUP_FIELDS);
const parser = new JSDOM("").window;

export const hash = (s: string | undefined) =>
  s === undefined ? "absent" : createHash("sha256").update(s).digest("hex").slice(0, 8);

function walk(a: Node, b: Node, path: string, out: Omit<Diff, "scenario" | "field">[]) {
  if (out.length >= MAX_PER_FIELD) return;
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) {
    out.push({ path, what: "node type", legacy: hash(a.nodeName), port: hash(b.nodeName) });
    return;
  }
  const TEXT = 3;
  const COMMENT = 8;
  const ELEMENT = 1;
  if (a.nodeType === TEXT || a.nodeType === COMMENT) {
    if (a.nodeValue !== b.nodeValue) {
      out.push({
        path,
        what: "text",
        legacy: hash(a.nodeValue ?? ""),
        port: hash(b.nodeValue ?? ""),
      });
    }
    return;
  }
  if (a.nodeType === ELEMENT) {
    const ea = a as Element;
    const eb = b as Element;
    const names = [...new Set([...ea.getAttributeNames(), ...eb.getAttributeNames()])].sort();
    for (const n of names) {
      const va = ea.getAttribute(n) ?? undefined;
      const vb = eb.getAttribute(n) ?? undefined;
      if (va !== vb) out.push({ path, what: `attr ${n}`, legacy: hash(va), port: hash(vb) });
    }
  }
  const ca = [...a.childNodes];
  const cb = [...b.childNodes];
  if (ca.length !== cb.length) {
    out.push({ path, what: "child count", legacy: String(ca.length), port: String(cb.length) });
  }
  for (let i = 0; i < Math.min(ca.length, cb.length); i++) {
    const c = ca[i] as Node;
    walk(
      c,
      cb[i] as Node,
      `${path}>${c.nodeType === 1 ? c.nodeName.toLowerCase() : "#text"}[${i}]`,
      out,
    );
  }
}

const tree = (html: string) => {
  const t = parser.document.createElement("template");
  t.innerHTML = html;
  return t.content;
};

export function compareSnaps(scenario: string, legacy: Snap, port: Snap): Diff[] {
  const diffs: Diff[] = [];
  const fields = [...new Set([...Object.keys(legacy), ...Object.keys(port)])].sort();
  for (const field of fields) {
    const a = legacy[field];
    const b = port[field];
    if (a === b) continue;
    if (markup.has(field) && a !== undefined && b !== undefined) {
      const found: Omit<Diff, "scenario" | "field">[] = [];
      walk(tree(a), tree(b), field, found);
      // Equal trees with different strings (attribute order) are not a difference.
      for (const f of found) diffs.push({ scenario, field, ...f });
    } else {
      diffs.push({ scenario, field, path: field, what: "value", legacy: hash(a), port: hash(b) });
    }
  }
  return diffs;
}

export const formatDiffs = (diffs: Diff[]) =>
  diffs
    .map((d) => `${d.scenario} :: ${d.path} :: ${d.what} :: legacy ${d.legacy} ≠ port ${d.port}`)
    .join("\n");
