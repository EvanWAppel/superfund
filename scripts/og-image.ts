// Renders public/og.png, the 1200×630 social preview: the five states with every site's
// marker, drawn from the page's own data with the page's projection and colours.
// Run after the data changes: node scripts/og-image.ts
// Text uses system fonts (resvg can't read Fontsource's woff2), so output can differ by
// machine; look at the PNG before committing.
import { readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { geoConicConformal, geoPath } from "d3";
import type { FeatureCollection } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection } from "topojson-specification";
import type { Geo, Site } from "../src/data/types.ts";

// Same shapes as markerPath in src/model.ts (Node can't import it: src omits .ts extensions).
const markerPath = (s: string, r: number) =>
  s === "P"
    ? `M0 ${-r * 1.25}L${r * 1.25} 0L0 ${r * 1.25}L${-r * 1.25} 0Z`
    : `M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

const W = 1200;
const H = 630;
const read = (p: string) =>
  JSON.parse(readFileSync(new URL(`../public/${p}`, import.meta.url), "utf8"));
const sites: Site[] = read("sites.json");
const geo: Geo = read("geo.json");
const ours = new Set(["06", "16", "32", "41", "53"]);
const states = (
  feature(geo.topo, geo.topo.objects.states as GeometryCollection) as FeatureCollection
).features;
const five: FeatureCollection = {
  type: "FeatureCollection",
  features: states.filter((d) => ours.has(String(d.id))),
};

// Map on the right half, headline on the left.
const proj = geoConicConformal()
  .parallels([34, 47])
  .rotate([118.5, 0])
  .fitExtent(
    [
      [640, 40],
      [1160, 590],
    ],
    five,
  );
const path = geoPath(proj);
const paint = {
  F: 'fill="#d93a0b" stroke="#fff" stroke-width="1.3"',
  P: 'fill="#f0b400" stroke="#221a00" stroke-width="1.3"',
  D: 'fill="#fbfcf8" stroke="#4c8a83" stroke-width="2.6"',
};
const order = [...sites].sort((a, b) => "DFP".indexOf(a.s) - "DFP".indexOf(b.s));
const marks = order
  .map((s) => {
    const p = proj([s.lon, s.lat]);
    return p
      ? `<path transform="translate(${p[0].toFixed(1)},${p[1].toFixed(1)})" d="${markerPath(s.s, 5.5)}" ${paint[s.s]}/>`
      : "";
  })
  .join("");
const font = "Helvetica Neue, Helvetica, Arial, sans-serif";
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#154f4d"/>
  ${states.map((d) => `<path d="${path(d)}" fill="${ours.has(String(d.id)) ? "#fbfcf8" : "#c9d8d0"}" stroke="#a9bcb3"/>`).join("")}
  ${marks}
  <text x="64" y="210" font-family="${font}" font-weight="800" font-size="64" fill="#f3faf6">The West’s</text>
  <text x="64" y="290" font-family="${font}" font-weight="800" font-size="64" fill="#f3faf6">${sites.length} Superfund</text>
  <text x="64" y="370" font-family="${font}" font-weight="800" font-size="64" fill="#f3faf6">sites</text>
  <text x="64" y="440" font-family="${font}" font-weight="600" font-size="26" fill="#f3faf6">and what went wrong at each</text>
</svg>`;

const png = new Resvg(svg, {
  fitTo: { mode: "width", value: W },
  font: { loadSystemFonts: true, defaultFontFamily: "Helvetica" },
})
  .render()
  .asPng();
writeFileSync(new URL("../public/og.png", import.meta.url), png);
console.debug(`og.png: ${png.length} bytes`);
