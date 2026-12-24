// Boots a page (the frozen legacy one, or the TS build) inside jsdom with everything jsdom
// lacks stubbed in before any script runs (PRD, "Live differential test"; T-O01).
// Nothing here logs page content: errors are collected for assertions, never printed.
import { type DOMWindow, JSDOM, VirtualConsole } from "jsdom";
import { read } from "../helpers/paths";

export type Size = "desktop" | "phone";

// Realistic layouts: desktop map is the 1fr column beside the 400 px sidebar; phone map is
// min(66vh, 560px) at full width. #years is one column of the .cols grid.
export const SIZES: Record<Size, { inner: number; map: [number, number]; years: number }> = {
  desktop: { inner: 1280, map: [880, 656], years: 594 },
  phone: { inner: 390, map: [390, 557], years: 358 },
};

export const LOAD_FAILED = "The site data did not load. Reload the page to try again.";
const LOADING = "Loading sites…";
const URL_BASE = "https://superfund.test/";

const D3_TAG = '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>';
const TOPO_TAG =
  '<script src="https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js"></script>';

/** An inline <script> holding `src`; jsdom runs inline scripts but no module scripts. */
export const inlineScript = (src: string) => {
  if (src.includes("</script")) throw new Error("script source would close its own tag");
  return `<script>${src}</script>`;
};

export const replaceOnce = (html: string, find: string, put: string) => {
  const at = html.indexOf(find);
  if (at < 0 || html.indexOf(find, at + 1) >= 0) throw new Error("expected exactly one match");
  return html.slice(0, at) + put + html.slice(at + find.length);
};

let legacyCache: string | undefined;
/** legacy/index.html with the CDN tags swapped for the same library versions, inlined. */
export function legacyHtml(): string {
  legacyCache ??= replaceOnce(
    replaceOnce(
      read("legacy/index.html"),
      D3_TAG,
      inlineScript(read("node_modules/d3/dist/d3.min.js")),
    ),
    TOPO_TAG,
    inlineScript(read("node_modules/topojson-client/dist/topojson-client.min.js")),
  );
  return legacyCache;
}

/** The data files, as text, so every fetch hands the page a fresh object to mutate. */
const DATA: Record<string, string> = {
  "sites.json": read("legacy/sites.json"),
  "geo.json": read("legacy/geo.json"),
};

const siteList = () => JSON.parse(DATA["sites.json"] ?? "[]") as { id: string; epa: string }[];
export const SITE_COUNT = siteList().length;

/** Site ids in file order, resolved here so scenarios can name sites by index only. */
export const siteId = (index: number): string => {
  const s = siteList()[index];
  if (!s) throw new Error(`no site at index ${index}`);
  return s.id;
};
export const siteEpa = (index: number): string => {
  const s = siteList()[index];
  if (!s) throw new Error(`no site at index ${index}`);
  return s.epa;
};

export interface Page {
  window: DOMWindow;
  document: Document;
  /** Script errors and console.error calls, for assertions only. */
  errors: string[];
  /** scrollIntoView calls: element id (or tag) and the options passed, in order. */
  scrolls: string[];
  /** Durations of the d3 transitions each action scheduled on the map, in order. */
  transitions: number[][];
  size: Size;
  resize(size: Size): Promise<void>;
  /** Record transitions scheduled by the action just taken, then wait for them to end. */
  settle(): Promise<void>;
  close(): void;
}

export interface BootOptions {
  size: Size;
  hash?: string;
  failFetch?: boolean;
  /** Leave prefers-reduced-motion off, so map moves animate (default: reduced motion on). */
  motion?: boolean;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Scheduled = Element & { __transition?: Record<string, { duration: number }> };

export async function boot(html: string, opts: BootOptions): Promise<Page> {
  const errors: string[] = [];
  const scrolls: string[] = [];
  const transitions: number[][] = [];
  const observers: { cb: ResizeObserverCallback; el: Element }[] = [];
  let size = opts.size;

  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(`jsdomError: ${e.message}`));
  vc.on("error", (...a: unknown[]) => errors.push(`console.error: ${a.map(String).join(" ")}`));

  const dom = new JSDOM(html, {
    url: URL_BASE + (opts.hash ?? ""),
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      w.fetch = (async (input: unknown) => {
        const name = new URL(String(input), w.location.href).pathname.split("/").pop() ?? "";
        const body = DATA[name];
        const headers = new w.Headers({ "content-type": "application/json" });
        if (opts.failFetch || body === undefined) {
          const fail = async () => Promise.reject(new Error("404"));
          return { ok: false, status: 404, headers, json: fail, text: fail };
        }
        return {
          ok: true,
          status: 200,
          headers,
          json: async () => JSON.parse(body),
          text: async () => body,
        };
      }) as unknown as typeof fetch;

      // Like browsers, deliver an initial observation shortly after observe().
      w.ResizeObserver = class {
        constructor(private cb: ResizeObserverCallback) {}
        observe(el: Element) {
          observers.push({ cb: this.cb, el });
          w.setTimeout(() => this.cb([entry(el)], this as unknown as ResizeObserver), 0);
        }
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;

      w.Element.prototype.scrollIntoView = function (this: Element, arg?: unknown) {
        scrolls.push(`${this.id || this.tagName}:${JSON.stringify(arg ?? null)}`);
      };

      w.matchMedia = ((q: string) => ({
        matches: !opts.motion && /prefers-reduced-motion\s*:\s*reduce/.test(q),
        media: q,
        onchange: null,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
        dispatchEvent: () => false,
      })) as unknown as typeof w.matchMedia;

      const dims = (el: Element): [number, number] => {
        const s = SIZES[size];
        if (el.id === "map") return s.map;
        if (el.id === "years") return [s.years, 250];
        return [0, 0];
      };
      const define = (proto: object, name: string, get: (el: Element) => number) =>
        Object.defineProperty(proto, name, {
          configurable: true,
          get(this: Element) {
            return get(this);
          },
        });
      define(w.Element.prototype, "clientWidth", (el) => dims(el)[0]);
      define(w.Element.prototype, "clientHeight", (el) => dims(el)[1]);
      // The tooltip's size feeds its edge clamping: give it a text-dependent box.
      const tipBox = (el: Element): [number, number] =>
        el.id === "tip"
          ? [Math.min(240, 20 + 8 * (el.textContent ?? "").length), el.textContent ? 30 : 0]
          : [0, 0];
      define(w.HTMLElement.prototype, "offsetWidth", (el) => tipBox(el)[0]);
      define(w.HTMLElement.prototype, "offsetHeight", (el) => tipBox(el)[1]);
      Object.defineProperty(w, "innerWidth", { configurable: true, get: () => SIZES[size].inner });
    },
  });

  const w = dom.window;
  const doc = w.document;
  const entry = (el: Element) => {
    const [width, height] = [el.clientWidth, el.clientHeight];
    return { target: el, contentRect: { width, height } } as unknown as ResizeObserverEntry;
  };

  const settle = async () => {
    const svg = doc.getElementById("svg") as Scheduled | null;
    transitions.push(Object.values(svg?.__transition ?? {}).map((t) => t.duration));
    // d3 records a scheduled transition on the node synchronously, so with none pending one
    // macrotask (for promise callbacks and timers at 0) is enough. Otherwise poll until it
    // ends; even a 0 ms transition only starts on the next frame.
    await sleep(0);
    for (let i = 0; svg?.__transition; i++) {
      if (i > 300) throw new Error("map transition did not finish within 3 s");
      await sleep(10);
    }
    await sleep(0);
  };

  for (let i = 0; doc.getElementById("count")?.textContent === LOADING; i++) {
    if (i > 500) throw new Error("page did not finish loading within 5 s");
    await sleep(10);
  }
  await settle();
  transitions.length = 0;

  return {
    window: w,
    document: doc,
    errors,
    scrolls,
    transitions,
    get size() {
      return size;
    },
    async resize(next: Size) {
      size = next;
      for (const o of observers) o.cb([entry(o.el)], {} as ResizeObserver);
      await settle();
    },
    settle,
    close: () => w.close(),
  };
}
