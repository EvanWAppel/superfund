// Plays a scenario on a booted page and collects labelled snapshots (T-O02, T-O04).
import { boot, LOAD_FAILED, type Page, type Size, siteId } from "./harness";
import type { Scenario, Step } from "./scenarios";
import { type Snap, snapshot } from "./snapshot";

/** Every scenario except load failure must have drawn: the legacy page's data .catch turns
 * any boot error into the failure message, so a broken stub would otherwise pass silently. */
function guard(page: Page, sc: Scenario, label: string) {
  if (sc.failFetch) return;
  const count = page.document.getElementById("count")?.textContent;
  if (count === LOAD_FAILED) throw new Error(`${sc.name} [${label}]: page reported load failure`);
  if (!page.document.querySelector("#svg path")) {
    throw new Error(`${sc.name} [${label}]: map did not draw`);
  }
  if (page.errors.length) {
    throw new Error(`${sc.name} [${label}]: ${page.errors.length} script error(s)`);
  }
}

function el(page: Page, sel: string): HTMLElement {
  const e = page.document.querySelector(sel);
  if (!e) throw new Error(`no element for ${sel}`);
  return e as HTMLElement;
}

/** Screen position of the n-th visible marker, read from its transform. */
function marker(page: Page, n: number): [number, number] {
  const layer = page.document.querySelectorAll("#svg > g")[1];
  const shown = [...(layer?.querySelectorAll(":scope > path") ?? [])].filter(
    (p) => (p as SVGElement).style.display !== "none",
  );
  const m = /translate\(([-\d.e]+),([-\d.e]+)\)/.exec(
    shown[n % shown.length]?.getAttribute("transform") ?? "",
  );
  if (!m) throw new Error(`no visible marker ${n}`);
  return [Number(m[1]), Number(m[2])];
}

async function setHash(page: Page, h: string) {
  const w = page.window;
  const fired = new Promise<void>((r) => {
    w.addEventListener("hashchange", () => r(), { once: true });
    setTimeout(r, 300);
  });
  w.location.hash = h;
  await fired;
  await page.settle();
}

async function step(page: Page, s: Step, snaps: Map<string, Snap>, sc: Scenario) {
  const w = page.window;
  if ("click" in s) el(page, s.click).click();
  else if ("change" in s) {
    const e = el(page, `#${s.change[0]}`) as HTMLSelectElement;
    e.value = s.change[1];
    e.dispatchEvent(new w.Event("change", { bubbles: true }));
  } else if ("input" in s) {
    const e = el(page, `#${s.input[0]}`) as HTMLInputElement;
    e.value = s.input[1];
    e.dispatchEvent(new w.Event("input", { bubbles: true }));
  } else if ("hash" in s) return setHash(page, s.hash);
  else if ("hashRow" in s) return setHash(page, `#site-${siteId(s.hashRow)}`);
  else if ("resize" in s) return page.resize(page.size === "desktop" ? "phone" : "desktop");
  else if ("hover" in s) {
    const [x, y] = marker(page, s.hover);
    el(page, "#svg").dispatchEvent(
      new w.PointerEvent("pointermove", {
        clientX: x,
        clientY: y,
        pointerType: "mouse",
        bubbles: true,
      }),
    );
  } else if ("mapClick" in s) {
    const [x, y] = marker(page, s.mapClick);
    el(page, "#svg").dispatchEvent(
      new w.MouseEvent("click", { clientX: x, clientY: y, bubbles: true }),
    );
  } else if ("leave" in s) {
    el(page, "#svg").dispatchEvent(new w.PointerEvent("pointerleave", { pointerType: "mouse" }));
  } else if ("snap" in s) {
    guard(page, sc, s.snap);
    snaps.set(s.snap, snapshot(page));
    return;
  } else if ("eachRow" in s) {
    const n = page.document.querySelectorAll("#panel .list button").length;
    for (let i = 0; i < n; i++) {
      el(page, `#panel .list li:nth-child(${i + 1}) button`).click();
      await page.settle();
      guard(page, sc, `row ${i}`);
      snaps.set(`row ${i}`, snapshot(page));
      el(page, "#back").click();
      await page.settle();
    }
    return;
  }
  await page.settle();
}

export async function run(html: string, sc: Scenario, size: Size): Promise<Map<string, Snap>> {
  const hash = sc.hashRow !== undefined ? `#site-${siteId(sc.hashRow)}` : sc.hash;
  const page = await boot(html, {
    size,
    ...(hash !== undefined && { hash }),
    ...(sc.failFetch && { failFetch: true }),
  });
  try {
    const snaps = new Map<string, Snap>();
    guard(page, sc, "boot");
    for (const s of sc.steps) await step(page, s, snaps, sc);
    guard(page, sc, "end");
    snaps.set("end", snapshot(page));
    return snaps;
  } finally {
    page.close();
  }
}
