// What a reader can see, captured as flat fields (PRD, "What's compared"; T-O03).
import type { Page } from "./harness";

export type Snap = Record<string, string>;

/** Fields holding markup; the comparator walks these as trees instead of comparing strings. */
export const MARKUP_FIELDS = [
  "body",
  "panel",
  "svg",
  "key",
  "stand",
  "standkey",
  "fambars",
  "years",
  "jump",
  "states",
  "tip",
  "catOptions",
  "famOptions",
] as const;

/** Regions captured as their own fields; the body snapshot keeps only their own tags. */
const DYNAMIC = [
  "panel",
  "svg",
  "key",
  "stand",
  "standkey",
  "fambars",
  "years",
  "jump",
  "states",
  "tip",
  "cat",
  "fam",
];

const XHTML = "http://www.w3.org/1999/xhtml";

/**
 * Serialize an element (or its children) for comparison. Style attributes become their
 * sorted declarations from cssText, which keeps shorthands such as `background:var(--x)`
 * that the longhand list drops, so `style="..."` and `el.style` writes compare equal
 * (D-006). Non-HTML elements are tagged with their namespace, which serialization loses.
 */
export function normalize(el: Element, opts: { outer?: boolean; hollow?: string[] } = {}) {
  const clone = el.cloneNode(true) as Element;
  // Read styles from the live elements: a clone re-parses the style attribute text, and
  // jsdom re-reads its own light-dark() serialization differently from the original.
  const live = [el, ...el.querySelectorAll("*")];
  const all = [clone, ...clone.querySelectorAll("*")];
  for (const [i, e] of all.entries()) {
    if (e.namespaceURI !== XHTML) e.setAttribute("data-ns", e.namespaceURI ?? "none");
    if (e.hasAttribute("style")) {
      const decl = (live[i] as HTMLElement).style.cssText
        .split(/;\s*/)
        .filter(Boolean)
        .sort()
        .join(";");
      e.removeAttribute("style");
      if (decl) e.setAttribute("data-norm-style", decl);
    }
  }
  // Drop scripts with the whitespace before each, so legacy's three script tags and the
  // port's one leave the same text behind.
  for (const s of clone.querySelectorAll("script")) {
    const prev = s.previousSibling;
    if (prev?.nodeType === 3 && !prev.nodeValue?.trim()) prev.remove();
    s.remove();
  }
  for (const id of opts.hollow ?? []) clone.querySelector(`#${id}`)?.replaceChildren();
  return opts.outer ? clone.outerHTML : clone.innerHTML;
}

export function snapshot(page: Page): Snap {
  const d = page.document;
  const w = page.window;
  const $ = (id: string) => {
    const el = d.getElementById(id);
    if (!el) throw new Error(`missing #${id}`);
    return el;
  };
  const inner = (id: string) => normalize($(id));
  const outer = (id: string) => normalize($(id), { outer: true });
  const active = d.activeElement;

  const s: Snap = {
    title: d.title,
    count: $("count").textContent ?? "",
    hash: w.location.hash,
    historyLength: String(w.history.length),
    focus: active && active !== d.body ? active.id || active.tagName : "",
    panelOpen: String($("panel").classList.contains("open")),
    scrolls: page.scrolls.join(" | "),
    transitions: JSON.stringify(page.transitions),
    body: normalize(d.body, { outer: true, hollow: DYNAMIC }),
    panel: inner("panel"),
    svg: outer("svg"),
    key: inner("key"),
    stand: inner("stand"),
    standkey: inner("standkey"),
    fambars: inner("fambars"),
    years: outer("years"),
    jump: inner("jump"),
    states: inner("states"),
    tip: outer("tip"),
    catOptions: inner("cat"),
    famOptions: inner("fam"),
  };
  for (const id of ["q", "status", "cat", "fam", "fed"]) {
    s[`value:${id}`] = ($(id) as HTMLInputElement).value;
  }
  return s;
}
