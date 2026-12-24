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

const inline = (src: string) => {
  if (src.includes("</script")) throw new Error("library source would close its script tag");
  return `<script>${src}</script>`;
};

const replaceOnce = (html: string, find: string, put: string) => {
  const at = html.indexOf(find);
  if (at < 0 || html.indexOf(find, at + 1) >= 0) throw new Error(`expected one ${find}`);
  return html.slice(0, at) + put + html.slice(at + find.length);
};

let legacyCache: string | undefined;
/** legacy/index.html with the CDN tags swapped for the same library versions, inlined. */
export function legacyHtml(): string {
  legacyCache ??= replaceOnce(
    replaceOnce(read("legacy/index.html"), D3_TAG, inline(read("node_modules/d3/dist/d3.min.js"))),
    TOPO_TAG,
    inline(read("node_modules/topojson-client/dist/topojson-client.min.js")),
  );
  return legacyCache;
}

/** The data files, as text, so every fetch hands the page a fresh object to mutate. */
const DATA: Record<string, string> = {
  "sites.json": read("legacy/sites.json"),
  "geo.json": read("legacy/geo.json"),
};

/** Site ids in file order, resolved here so scenarios can name sites by index only. */
export const siteId = (index: number): string => {
  const sites = JSON.parse(DATA["sites.json"] ?? "[]") as { id: string }[];
  const s = sites[index];
  if (!s) throw new Error(`no site at index ${index}`);
  return s.id;
};

export interface Page {
  window: DOMWindow;
  document: Document;
  /** Script errors and console.error calls, for assertions only. */
  errors: string[];
  /** Ids (or tag names) of elements scrollIntoView was called on, in order. */
  scrolls: string[];
  size: Size;
  resize(size: Size): Promise<void>;
  settle(): Promise<void>;
  close(): void;
}

export interface BootOptions {
  size: Size;
  hash?: string;
  failFetch?: boolean;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function boot(html: string, opts: BootOptions): Promise<Page> {
  const errors: string[] = [];
  const scrolls: string[] = [];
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
        if (opts.failFetch || body === undefined) {
          return { ok: false, status: 404, json: async () => Promise.reject(new Error("404")) };
        }
        return { ok: true, status: 200, json: async () => JSON.parse(body) };
      }) as unknown as typeof fetch;

      w.ResizeObserver = class {
        constructor(private cb: ResizeObserverCallback) {}
        observe(el: Element) {
          observers.push({ cb: this.cb, el });
        }
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;

      w.Element.prototype.scrollIntoView = function (this: Element) {
        scrolls.push(this.id || this.tagName);
      };

      w.matchMedia = ((q: string) => ({
        matches: /prefers-reduced-motion\s*:\s*reduce/.test(q),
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
      Object.defineProperty(w.Element.prototype, "clientWidth", {
        configurable: true,
        get(this: Element) {
          return dims(this)[0];
        },
      });
      Object.defineProperty(w.Element.prototype, "clientHeight", {
        configurable: true,
        get(this: Element) {
          return dims(this)[1];
        },
      });
      Object.defineProperty(w, "innerWidth", { configurable: true, get: () => SIZES[size].inner });
    },
  });

  const w = dom.window;
  const doc = w.document;

  // Wait for d3 transitions on the map to finish: d3 keeps a __transition record on the node
  // while one is scheduled or running, even at duration 0 (which still starts next frame).
  const settle = async () => {
    await sleep(20);
    for (let i = 0; i < 200; i++) {
      const svg = doc.getElementById("svg") as (Element & { __transition?: unknown }) | null;
      if (!svg?.__transition) break;
      await sleep(10);
    }
    await sleep(20);
  };

  for (let i = 0; i < 500; i++) {
    const t = doc.getElementById("count")?.textContent;
    if (t && t !== LOADING) break;
    await sleep(10);
  }
  await settle();

  return {
    window: w,
    document: doc,
    errors,
    scrolls,
    get size() {
      return size;
    },
    async resize(next: Size) {
      size = next;
      for (const o of observers) {
        o.cb([{ target: o.el } as unknown as ResizeObserverEntry], {} as ResizeObserver);
      }
      await settle();
    },
    settle,
    close: () => w.close(),
  };
}
