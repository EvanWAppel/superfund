// Plays a scenario on a booted page and collects labelled snapshots (T-O02, T-O04).
import { boot, LOAD_FAILED, type Page, type Size, siteEpa, siteId } from "./harness";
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

const svg = (page: Page) => el(page, "#svg");

const centre = (page: Page): [number, number] => {
  const box = el(page, "#map");
  return [box.clientWidth / 2, box.clientHeight / 2];
};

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
  const fired = new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("hashchange did not fire within 1 s")), 1000);
    w.addEventListener(
      "hashchange",
      () => {
        clearTimeout(t);
        resolve();
      },
      { once: true },
    );
  });
  w.location.hash = h;
  await fired;
  await page.settle();
}

function setValue(page: Page, id: string, value: string, type: "input" | "change") {
  const e = el(page, `#${id}`) as HTMLInputElement;
  e.value = value;
  e.dispatchEvent(new page.window.Event(type, { bubbles: true }));
}

async function step(page: Page, s: Step, snaps: Map<string, Snap>, sc: Scenario) {
  const w = page.window;
  const mouse = (cx: number, cy: number) => ({
    clientX: cx,
    clientY: cy,
    bubbles: true,
    cancelable: true,
    // d3-zoom listens for drag moves on event.view; jsdom's window type isn't the DOM lib's.
    view: w as unknown as Window,
    button: 0,
  });

  if ("click" in s) el(page, s.click).click();
  else if ("change" in s) setValue(page, s.change[0], s.change[1], "change");
  else if ("input" in s) setValue(page, s.input[0], s.input[1], "input");
  else if ("searchEpa" in s) setValue(page, "q", siteEpa(s.searchEpa), "input");
  else if ("hash" in s) return setHash(page, s.hash);
  else if ("hashRow" in s) return setHash(page, `#site-${siteId(s.hashRow)}`);
  else if ("resize" in s) return page.resize(page.size === "desktop" ? "phone" : "desktop");
  else if ("hover" in s) {
    const [x, y] = marker(page, s.hover);
    const pointerType = s.touch ? "touch" : "mouse";
    svg(page).dispatchEvent(new w.PointerEvent("pointermove", { ...mouse(x, y), pointerType }));
  } else if ("hoverEdge" in s) {
    const xs = [...Array(400).keys()].map((n) => marker(page, n));
    const [x, y] = xs.reduce((a, b) => (b[0] > a[0] ? b : a));
    svg(page).dispatchEvent(
      new w.PointerEvent("pointermove", { ...mouse(x, y), pointerType: "mouse" }),
    );
  } else if ("mapClick" in s) {
    const [x, y] = marker(page, s.mapClick);
    const init = mouse(x + (s.dx ?? 0), y);
    svg(page).dispatchEvent(
      s.touch
        ? new w.PointerEvent("click", { ...init, pointerType: "touch" })
        : new w.MouseEvent("click", init),
    );
  } else if ("emptyClick" in s) {
    svg(page).dispatchEvent(new w.MouseEvent("click", mouse(1, 1)));
  } else if ("leave" in s) {
    svg(page).dispatchEvent(new w.PointerEvent("pointerleave", { pointerType: "mouse" }));
  } else if ("wheel" in s) {
    const [x, y] = centre(page);
    svg(page).dispatchEvent(
      new w.WheelEvent("wheel", {
        ...mouse(x, y),
        deltaY: -120,
        ctrlKey: s.wheel.ctrl,
        metaKey: s.wheel.meta ?? false,
      }),
    );
    // d3-zoom ends a wheel gesture 150 ms after the last event.
    await new Promise((r) => setTimeout(r, 200));
  } else if ("dblclick" in s) {
    const [x, y] = centre(page);
    svg(page).dispatchEvent(new w.MouseEvent("dblclick", mouse(x, y)));
  } else if ("drag" in s) {
    const [x, y] = centre(page);
    const [dx, dy] = s.drag;
    svg(page).dispatchEvent(new w.MouseEvent("mousedown", mouse(x, y)));
    w.dispatchEvent(new w.MouseEvent("mousemove", mouse(x + dx / 2, y + dy / 2)));
    w.dispatchEvent(new w.MouseEvent("mousemove", mouse(x + dx, y + dy)));
    w.dispatchEvent(new w.MouseEvent("mouseup", mouse(x + dx, y + dy)));
  } else if ("snap" in s) {
    guard(page, sc, s.snap);
    snaps.set(s.snap, snapshot(page));
    return;
  } else if ("rows" in s) {
    for (let i = s.rows[0]; i < s.rows[1]; i++) {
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
    ...(sc.motion && { motion: true }),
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
