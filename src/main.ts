// The page: a TypeScript port of legacy/index.html's script, kept function for function so
// the differential test can hold it to the oracle (D-002). Logic lives in model.ts.
import "@fontsource/overpass/latin-400.css";
import "@fontsource/overpass/latin-600.css";
import "@fontsource/overpass/latin-800.css";
import "./style.css";
import {
  zoom as d3zoom,
  type GeoPermissibleObjects,
  geoBounds,
  geoConicConformal,
  geoPath,
  pointer,
  select,
  type ZoomTransform,
  zoomIdentity,
} from "d3";
import type { Feature, FeatureCollection } from "geojson";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection } from "topojson-specification";
import { CAT, CITY, type City, FAM, JUMP, ST, STATE_LABELS, type StateLabel } from "./data/tables";
import type { Geo, Site } from "./data/types";
import {
  cityVisible,
  countText,
  countyVisible,
  day,
  detailFacts,
  EMPTY_FILTER,
  esc,
  type Filter,
  famBarWidth,
  famCounts,
  fitTarget,
  flyTarget,
  hit,
  markerIcon,
  markerOrder,
  markerPaintAttrs,
  markerPath,
  perYear,
  type SearchableSite,
  scoreView,
  stateLabelVisible,
  statusSegments,
  timeline,
  toTransform,
  withSearch,
  yearsMarkup,
} from "./model";
import { $, applyCss, setHtml } from "./ui/dom";

type Pt = [number, number];
type MapSite = SearchableSite & { p?: Pt };

const reducedMotion = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

let sites: MapSite[] = [];
const f: Filter = { ...EMPTY_FILTER };
let draw = () => {};
let flyTo = (_s: MapSite) => {};

applyCss(document.body);

const opt = (id: string, o: Readonly<Record<string, string>>) =>
  $(id).insertAdjacentHTML(
    "beforeend",
    Object.entries(o)
      .map(([k, v]) => `<option value="${k}">${v}</option>`)
      .join(""),
  );
opt("cat", CAT);
opt("fam", FAM);
$("states").innerHTML = Object.entries(ST)
  .map(([k, v]) => `<button data-st="${k}" aria-pressed="false" aria-label="${v}">${k}</button>`)
  .join("");
$("key").innerHTML = (
  [
    ["F", "On the list"],
    ["P", "Proposed"],
    ["D", "Removed"],
  ] as const
)
  .map(([k, v]) => `<li>${markerIcon(k)}${v}</li>`)
  .join("");
$("jump").innerHTML = JUMP.map((j, i) => `<button data-j="${i}">${j[0]}</button>`).join("");

const matches = (s: MapSite) => hit(s, f);

function list() {
  const v = sites.filter(matches);
  $("panel").classList.remove("open");
  setHtml(
    $("panel"),
    v.length
      ? `<ul class="list">${v
          .map(
            (s) =>
              `<li><button data-id="${esc(s.id)}">${markerIcon(s.s)}<span><b>${esc(s.name)}</b><small>${esc(s.city)}, ${esc(s.st)}</small></span></button></li>`,
          )
          .join("")}</ul>`
      : '<p style="padding:20px 16px">No sites match all of these filters. Clear one to widen the search.</p>',
  );
}

function detail(s: MapSite) {
  const tl = timeline(s);
  const d = detailFacts(s);
  const sv = scoreView(s);
  const score =
    sv === null
      ? '<p class="note">EPA’s layer gives no hazard score for this site.</p>'
      : `<div><b>Hazard score ${sv.label}</b> of 100<div class="gauge"><i style="width:${sv.width}"></i><u></u></div><p class="note" style="margin-top:6px">The black line marks 28.50, the usual cutoff for listing.</p></div>`;
  $("panel").classList.add("open");
  setHtml(
    $("panel"),
    `<div class="det"><button class="plain" id="back" style="justify-self:start">Back to list</button>
 <span class="stat ${s.s}">${d.badge}</span><h3 tabindex="-1" id="dh">${esc(s.name)}</h3><p>${esc(s.txt)}</p>${score}
 <dl><dt>Location</dt><dd>${esc(s.city)}, ${esc(d.state)}<br><span class="note">${esc(s.county)} ${s.county.includes(",") ? "counties" : "County"}</span></dd>
 <dt>Site type</dt><dd>${d.typeLine}</dd>
 <dt>Contaminants</dt><dd>${esc(d.contaminants)}</dd>
 ${d.showMedia ? `<dt>Found in</dt><dd>${d.media}</dd>` : ""}
 <dt>EPA ID</dt><dd>${esc(s.epa)}</dd></dl>
 <ul class="tl">${tl.map(([a, b]) => `<li><b>${day(b)}</b> ${a}</li>`).join("")}</ul>
 ${d.partNote ? '<p class="note">Part of this site has already been removed from the list.</p>' : ""}${d.altNote ? '<p class="note">This site is missing from EPA’s contaminant file, so its type and contaminants came from other sources.</p>' : ""}
 <p><a href="https://cumulis.epa.gov/supercpad/cursites/csitinfo.cfm?id=${esc(d.profileId)}">Open EPA’s profile for this site</a></p></div>`,
  );
  $("panel").scrollTop = 0;
}

function sync() {
  for (const k of ["q", "status", "cat", "fam", "fed"] as const) {
    const el = $(k) as HTMLInputElement;
    if (el.value !== f[k]) el.value = f[k];
  }
  for (const b of document.querySelectorAll<HTMLElement>("[data-st]")) {
    b.setAttribute("aria-pressed", String(b.dataset.st === f.st));
  }
  $("count").textContent = countText(sites.filter(matches).length, sites.length);
  const s = sites.find((x) => x.id === f.sel);
  if (s) detail(s);
  else list();
  draw();
}

function select_(id: string, fly?: boolean) {
  f.sel = id;
  sync();
  const s = sites.find((x) => x.id === id);
  try {
    history.replaceState(null, "", s ? `#site-${id}` : "#map");
  } catch (err) {
    // Legacy ignores this too: sandboxed or opaque origins refuse replaceState, and the
    // selection should still fly and take focus.
    console.warn("superfund: could not update the URL", err);
  }
  if (s) {
    if (fly) flyTo(s);
    $("dh").focus({ preventScroll: true });
    if (innerWidth <= 940) {
      $("dh").scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
    }
  }
}

$("q").addEventListener("input", (e) => {
  f.q = (e.target as HTMLInputElement).value.trim();
  f.sel = "";
  sync();
});
for (const k of ["status", "cat", "fam", "fed"] as const) {
  $(k).addEventListener("change", (e) => {
    f[k] = (e.target as HTMLSelectElement).value;
    f.sel = "";
    sync();
  });
}
$("panel").addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const b = t.closest<HTMLElement>("[data-id]");
  if (b) select_(b.dataset.id ?? "", true);
  else if (t.id === "back") select_("");
});
$("fambars").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-f]");
  if (b) {
    Object.assign(f, { fam: b.dataset.f, sel: "" });
    sync();
    $("map").scrollIntoView();
  }
});

function charts() {
  const seg = statusSegments(sites);
  setHtml(
    $("stand"),
    seg
      .map((s) => `<div style="flex:${s.n};background:${s.bg};color:${s.fg}">${s.n}</div>`)
      .join(""),
  );
  setHtml(
    $("standkey"),
    seg
      .map(
        (s) =>
          `<div><b><i class="sw" style="background:${s.bg}"></i>${s.label}: ${s.n}</b>${s.note}</div>`,
      )
      .join(""),
  );
  const c = famCounts(sites);
  const max = c[0]?.[1] ?? 0;
  setHtml(
    $("fambars"),
    c
      .map(
        ([k, n]) =>
          `<button data-f="${k}" id="fb-${k}">${FAM[k]}<span><i style="width:${famBarWidth(n, max)}"></i></span><b>${n}</b></button>`,
      )
      .join(""),
  );
  const by = perYear(sites);
  const yr = () => {
    const el = $("years");
    el.innerHTML = yearsMarkup(by, el.clientWidth);
  };
  new ResizeObserver(yr).observe($("years"));
  yr();
}

function map(geo: Geo) {
  const svg = select<SVGSVGElement, unknown>("#svg");
  const box = $("map");
  const feat = (k: "states" | "counties") =>
    feature(geo.topo, geo.topo.objects[k] as GeometryCollection) as FeatureCollection;
  const states = feat("states").features;
  const ours: Record<string, string> = { "06": "CA", 16: "ID", 32: "NV", 41: "OR", 53: "WA" };
  const five: FeatureCollection = {
    type: "FeatureCollection",
    features: states.filter((d) => ours[String(d.id)]),
  };
  const cm = mesh(geo.topo, geo.topo.objects.counties as GeometryCollection, (a, b) => a !== b);
  const proj = geoConicConformal().parallels([34, 47]).rotate([118.5, 0]);
  const path = geoPath(proj);
  const g = svg.append("g");
  const lay = svg.append("g");
  const lab = svg.append("g");
  let W = 0;
  let H = 0;
  let t: ZoomTransform = zoomIdentity;
  let vis: MapSite[] = [];
  const at = (p: Pt | undefined) => t.apply(p as Pt);

  const mk = lay
    .selectAll<SVGPathElement, MapSite>("path")
    .data([...sites].sort(markerOrder))
    .join("path")
    .attr("d", (s) => markerPath(s.s, 5.5))
    .each(function (s) {
      for (const [k, v] of markerPaintAttrs(s.s)) this.setAttribute(k, v);
    });
  const halo = lay
    .append("circle")
    .attr("r", 12)
    .attr("fill", "none")
    .attr("stroke", "var(--ink)")
    .attr("stroke-width", 3)
    .style("display", "none");

  type Placed<T> = T & { p?: Pt };
  const place = () => {
    g.attr("transform", t.toString());
    mk.attr("transform", (s) => `translate(${at(s.p)})`);
    const s = sites.find((x) => x.id === f.sel);
    halo.style("display", () => (s ? null : "none"));
    if (s) halo.attr("transform", `translate(${at(s.p)})`);
    lab
      .selectAll<SVGTextElement, Placed<City>>(".city")
      .attr("transform", (d) => `translate(${at(d.p)})`)
      .style("display", (d) => (cityVisible(d[3], t.k, W) ? null : "none"));
    lab
      .selectAll<SVGTextElement, Placed<StateLabel>>(".stl")
      .attr("transform", (d) => `translate(${at(d.p)})`)
      .style("display", () => (stateLabelVisible(t.k) ? null : "none"));
    g.select(".cty").style("display", () => (countyVisible(t.k) ? null : "none"));
  };

  const zoom = d3zoom<SVGSVGElement, unknown>()
    .scaleExtent([1, 160])
    .filter((e) =>
      e.type === "wheel" ? e.ctrlKey || e.metaKey : e.touches ? e.touches.length > 1 : !e.button,
    )
    .on("zoom", (e) => {
      t = e.transform;
      place();
      tip(null);
    });
  svg.call(zoom);
  const move = (x: ZoomTransform) =>
    svg
      .transition()
      .duration(reducedMotion() ? 0 : 650)
      .call(zoom.transform, x);
  const frame = (a: number, b: number, c: number, d: number, max = 60) =>
    move(toTransform(fitTarget(proj, [a, b, c, d], W, H, max), W, H));

  // Legacy keeps projected points on the data rows themselves.
  const cities = CITY.map((c) => [...c]) as unknown as Placed<City>[];
  const labels = STATE_LABELS.map((d) => [...d]) as unknown as Placed<StateLabel>[];

  const size = () => {
    const w = box.clientWidth;
    const h = box.clientHeight;
    if (!w || (w === W && h === H)) return;
    W = w;
    H = h;
    svg.attr("viewBox", `0 0 ${W} ${H}`);
    proj.fitExtent(
      [
        [W < 600 ? 8 : 24, innerWidth <= 940 ? 46 : 14],
        [W - (W < 600 ? 8 : 24), H - 66],
      ],
      five,
    );
    g.html("");
    g.selectAll("path")
      .data(states)
      .join("path")
      .attr("d", path)
      .attr("fill", (d) => (ours[String(d.id)] ? "var(--land)" : "var(--far)"))
      .attr("stroke", "var(--line)")
      .attr("vector-effect", "non-scaling-stroke");
    g.append("path")
      .attr("class", "cty")
      .attr("d", path(cm as GeoPermissibleObjects))
      .attr("fill", "none")
      .attr("stroke", "var(--cty)")
      .attr("vector-effect", "non-scaling-stroke");
    g.append("g")
      .selectAll("path")
      .data(sites.filter((s) => geo.shapes[s.epa]))
      .join("path")
      .attr("class", "shp")
      .attr(
        "d",
        (s) =>
          `M${(geo.shapes[s.epa] ?? [])
            .map((p) => (proj(p) ?? []).map((v) => v.toFixed(2)).join())
            .join("L")}Z`,
      )
      .attr("fill", "var(--hot)")
      .attr("fill-opacity", 0.2)
      .attr("stroke", "var(--hot)")
      .attr("stroke-opacity", 0.6)
      .attr("vector-effect", "non-scaling-stroke")
      .style("display", (s) => (matches(s) ? null : "none"));
    for (const s of sites) s.p = proj([s.lon, s.lat]) as Pt;
    for (const c of cities) c.p = proj([c[2], c[1]]) as Pt;
    lab.html("");
    lab
      .selectAll(".city")
      .data(cities)
      .join("text")
      .attr("class", "city")
      .attr("x", 9)
      .attr("y", 4)
      .text((d) => d[0]);
    for (const d of labels) d.p = proj([d[2], d[1]]) as Pt;
    lab
      .selectAll(".stl")
      .data(labels)
      .join("text")
      .attr("class", "stl")
      .text((d) => d[0]);
    zoom
      .extent([
        [0, 0],
        [W, H],
      ])
      .translateExtent([
        [-W * 0.2, -H * 0.2],
        [W * 1.2, H * 1.2],
      ]);
    svg.call(zoom.transform, zoomIdentity);
  };

  const near = (e: MouseEvent) => {
    const [x, y] = pointer(e, svg.node());
    let b: MapSite | null = null;
    let bd = (e as PointerEvent).pointerType === "touch" ? 24 : 14;
    for (const s of vis) {
      const p = at(s.p);
      const d = Math.hypot(p[0] - x, p[1] - y);
      if (d < bd) {
        bd = d;
        b = s;
      }
    }
    return b;
  };
  const tip = (s: MapSite | null) => {
    const el = $("tip");
    el.hidden = !s;
    svg.style("cursor", () => (s ? "pointer" : null));
    if (!s) return;
    el.textContent = s.name;
    const p = at(s.p);
    el.style.left = `${Math.max(4, Math.min(W - el.offsetWidth - 4, p[0] + 12))}px`;
    el.style.top = `${Math.max(4, p[1] - el.offsetHeight - 8)}px`;
  };
  svg
    .on("pointermove", (e: PointerEvent) => {
      if (e.pointerType !== "touch") tip(near(e));
    })
    .on("pointerleave", () => tip(null))
    .on("click", (e: MouseEvent) => {
      const s = near(e);
      if (s) select_(s.id);
    });
  draw = () => {
    vis = sites.filter(matches);
    const on = new Set(vis);
    mk.style("display", (s) => (on.has(s) ? null : "none"));
    g.selectAll<SVGPathElement, MapSite>(".shp").style("display", (s) =>
      on.has(s) ? null : "none",
    );
    place();
  };
  flyTo = (s) => move(toTransform(flyTarget(s.p as Pt, t.k), W, H));
  $("zin").onclick = () => svg.transition().duration(250).call(zoom.scaleBy, 1.8);
  $("zout").onclick = () =>
    svg
      .transition()
      .duration(250)
      .call(zoom.scaleBy, 1 / 1.8);
  $("zfit").onclick = () => move(zoomIdentity);
  $("jump").onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button");
    const j = b && JUMP[Number(b.dataset.j)];
    if (j) frame(j[1], j[2], j[3], j[4]);
  };
  const goState = (k: string) => {
    if (!k) return move(zoomIdentity);
    const st = states.find((d) => ours[String(d.id)] === k) as Feature;
    const b = geoBounds(st);
    frame(b[0][0], b[0][1], b[1][0], b[1][1]);
  };
  $("states").onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button");
    if (b) {
      f.st = f.st === b.dataset.st ? "" : (b.dataset.st ?? "");
      f.sel = "";
      sync();
      goState(f.st);
    }
  };
  $("reset").onclick = () => {
    Object.assign(f, EMPTY_FILTER);
    sync();
    move(zoomIdentity);
  };
  new ResizeObserver(() => {
    size();
    draw();
  }).observe(box);
  size();
}

const siteHash = () => /^#site-(\d+)$/.exec(location.hash);

async function load<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return (await r.json()) as T;
}

async function start() {
  const m = siteHash();
  if (m?.[1]) f.sel = m[1];
  let data: [Site[], Geo];
  try {
    data = await Promise.all([load<Site[]>("sites.json"), load<Geo>("geo.json")]);
  } catch (err) {
    // Only a failed load shows the reload message; a bug in drawing still throws (D-010).
    $("count").textContent = "The site data did not load. Reload the page to try again.";
    console.warn("superfund: data load failed", err);
    return;
  }
  const [raw, geo] = data;
  sites = raw.map(withSearch);
  charts();
  sync();
  map(geo);
  sync();
  const x = sites.find((v) => v.id === f.sel);
  if (x) flyTo(x);
}

addEventListener("hashchange", () => {
  const m = siteHash();
  if (m?.[1] && m[1] !== f.sel) select_(m[1], true);
});
start();
