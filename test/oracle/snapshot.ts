// What a reader can see, captured as flat fields (PRD, "What's compared"; T-O03).
import type { DOMWindow } from "jsdom";
import type { Page } from "./harness";

export type Snap = Record<string, string>;

/** Fields holding markup; the comparator walks these as trees instead of comparing strings. */
export const MARKUP_FIELDS = [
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

/**
 * Replace every style attribute with its parsed declarations, sorted, so `style="..."` in
 * legacy markup and `el.style` writes in the port compare equal (D-006).
 */
export function normalize(html: string, w: DOMWindow): string {
  const t = w.document.createElement("template");
  t.innerHTML = html;
  for (const el of t.content.querySelectorAll("[style]")) {
    const st = (el as HTMLElement).style;
    const decl: string[] = [];
    for (let i = 0; i < st.length; i++) {
      const p = st.item(i);
      decl.push(`${p}:${st.getPropertyValue(p)}${st.getPropertyPriority(p) ? "!important" : ""}`);
    }
    el.removeAttribute("style");
    if (decl.length) el.setAttribute("data-norm-style", decl.sort().join(";"));
  }
  return t.innerHTML;
}

export function snapshot(page: Page): Snap {
  const d = page.document;
  const $ = (id: string) => {
    const el = d.getElementById(id);
    if (!el) throw new Error(`missing #${id}`);
    return el;
  };
  const html = (el: Element, outer = false) =>
    normalize(outer ? el.outerHTML : el.innerHTML, page.window);
  const active = d.activeElement;

  const s: Snap = {
    count: $("count").textContent ?? "",
    hash: page.window.location.hash,
    focus: active && active !== d.body ? active.id || active.tagName : "",
    panelOpen: String($("panel").classList.contains("open")),
    scrolls: page.scrolls.join(","),
    panel: html($("panel")),
    svg: html($("svg")),
    key: html($("key")),
    stand: html($("stand")),
    standkey: html($("standkey")),
    fambars: html($("fambars")),
    years: html($("years")),
    jump: html($("jump")),
    states: html($("states")),
    tip: html($("tip"), true),
    catOptions: html($("cat")),
    famOptions: html($("fam")),
  };
  for (const id of ["q", "status", "cat", "fam", "fed"]) {
    s[`value:${id}`] = ($(id) as HTMLInputElement).value;
  }
  return s;
}
