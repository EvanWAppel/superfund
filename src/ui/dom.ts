// Markup helpers that keep the strict CSP (D-006): templates may carry style="...", which a
// CSP without 'unsafe-inline' would drop, so they are parked in data-css and applied through
// the CSSOM, which CSP allows. The result is the same style declarations legacy had.

export const $ = (id: string): HTMLElement => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el;
};

/** Move every data-css attribute under `root` into the element's style. */
export function applyCss(root: ParentNode) {
  for (const el of root.querySelectorAll<HTMLElement>("[data-css]")) {
    el.style.cssText = el.getAttribute("data-css") ?? "";
    el.removeAttribute("data-css");
  }
}

const park = (markup: string) => markup.replace(/ style="([^"]*)"/g, ' data-css="$1"');

export function setHtml(el: Element, markup: string) {
  el.innerHTML = park(markup);
  applyCss(el);
}

export function addHtml(el: Element, where: InsertPosition, markup: string) {
  el.insertAdjacentHTML(where, park(markup));
  applyCss(el);
}
