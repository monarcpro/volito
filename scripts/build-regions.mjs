/**
 * libs/regions.js: the regions inside a country, for maps of one country. Three sets so far:
 *
 *   us     the 50 states and the District of Columbia, in the Albers USA view (Alaska and Hawaii set
 *          below the south-west), from the U.S. Census Bureau's cartographic boundary files (public
 *          domain) by way of the us-atlas package (ISC).
 *   spain  the 17 autonomous communities with Ceuta and Melilla, the Canary Islands set in a box off
 *          the south-west, from the Instituto Geográfico Nacional (CC BY 4.0) by way of the es-atlas
 *          package (MIT). Maps drawn from this set must credit "© Instituto Geográfico Nacional".
 *   india  the 28 states and 8 union territories as they stand since 2020, with India's official
 *          boundaries (all of Jammu and Kashmir and Ladakh, Arunachal Pradesh), from the DataMeet India
 *          community (CC BY 2.5 IN) by way of geoBoundaries (gbOpen IND ADM1, the simplified GeoJSON).
 *          Maps drawn from this set must credit "© DataMeet India community".
 *
 * Borders are simplified arc by arc, so neighbours keep sharing the same line, then rounded and packed
 * as polylines. Run when the data or the library code changes; the output is committed:
 *
 *   npm pack us-atlas@3.0.1 es-atlas@0.6.0        (then unpack both)
 *   the India file: the simplifiedGeometryGeoJSON link at https://www.geoboundaries.org/api/current/gbOpen/IND/ADM1/
 *   node scripts/build-regions.mjs <us-atlas>/states-albers-10m.json <es-atlas>/es/autonomous_regions.json <geoBoundaries-IND-ADM1_simplified.geojson>
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [usFile, esFile, inFile] = process.argv.slice(2);
if (!usFile || !esFile || !inFile) {
  console.error("usage: node scripts/build-regions.mjs <states-albers-10m.json> <autonomous_regions.json> <geoBoundaries-IND-ADM1_simplified.geojson>");
  process.exit(1);
}

/** Douglas–Peucker on an open line: the two ends always stay. */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let best = -1, dmax = 0;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) {
      const d = len < 1e-9 ? Math.hypot(pts[i][0] - ax, pts[i][1] - ay) : Math.abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / len;
      if (d > dmax) (dmax = d), (best = i);
    }
    if (dmax > tol && best > 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Google polyline encoding of integer pairs. */
function encode(points) {
  let out = "", px = 0, py = 0;
  const enc = (v) => {
    v = v < 0 ? ~(v << 1) : v << 1;
    let s = "";
    while (v >= 0x20) {
      s += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
      v >>= 5;
    }
    return s + String.fromCharCode(v + 63);
  };
  for (const [x, y] of points) {
    out += enc(x - px) + enc(y - py);
    px = x;
    py = y;
  }
  return out;
}

const ringArea = (r) => {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
};

/** The area-weighted centre of a ring. */
function centroid(r) {
  let cx = 0, cy = 0, A = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    const c = p[0] * q[1] - q[0] * p[1];
    A += c;
    cx += (p[0] + q[0]) * c;
    cy += (p[1] + q[1]) * c;
  }
  return [cx / (3 * A), cy / (3 * A)];
}

/**
 * A topology's regions: [{id, props, rings}] with every arc simplified once (tol, in the file's
 * units), so the border two regions share is the same line in both.
 */
function regionsOf(topo, objectName, tol, minArea) {
  const tf = topo.transform;
  const arcs = topo.arcs.map((arc) => {
    let x = 0, y = 0;
    const pts = arc.map(([a, b]) => {
      if (tf) {
        x += a;
        y += b;
        return [x * tf.scale[0] + tf.translate[0], y * tf.scale[1] + tf.translate[1]];
      }
      return [a, b];
    });
    return simplify(pts, tol);
  });
  const ringOf = (ids) => {
    const out = [];
    for (const i of ids) {
      const a = i >= 0 ? arcs[i] : arcs[~i].slice().reverse();
      for (let j = out.length ? 1 : 0; j < a.length; j++) out.push(a[j]);
    }
    // A ring ends where it began: drop the repeat.
    if (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
    return out;
  };
  return topo.objects[objectName].geometries.map((g) => {
    const polys = g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : [];
    const rings = [];
    for (const poly of polys) {
      // Only the outer ring: holes here are other regions' enclaves, drawn by those regions.
      const r = ringOf(poly[0]);
      if (r.length >= 3 && Math.abs(ringArea(r)) >= minArea) rings.push(r);
    }
    rings.sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)));
    return { id: g.id, props: g.properties || {}, rings };
  });
}

/** Rings as packed text and a label point, in integer steps of 1 / div. */
function pack(rings, div) {
  const out = [];
  for (const r of rings) {
    const q = r.map(([x, y]) => [Math.round(x * div), Math.round(y * div)]);
    const d = q.filter((p, i) => i === 0 || p[0] !== q[i - 1][0] || p[1] !== q[i - 1][1]);
    if (d.length >= 3) out.push(encode(d));
  }
  return out.join(" ");
}

// ---------------------------------------------------------------------------------------------
// United States
// ---------------------------------------------------------------------------------------------

const POSTAL = {
  Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO", Connecticut: "CT", Delaware: "DE",
  "District of Columbia": "DC", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA",
  Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD", Massachusetts: "MA", Michigan: "MI", Minnesota: "MN",
  Mississippi: "MS", Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ",
  "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", Oregon: "OR",
  Pennsylvania: "PA", "Rhode Island": "RI", "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT",
  Vermont: "VT", Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY",
};

const usTopo = JSON.parse(readFileSync(usFile, "utf8"));
const US_DIV = 2; // half a unit of the 975 × 610 view
let points = 0;
const us = regionsOf(usTopo, "states", 0.55, 3)
  .filter((r) => POSTAL[r.props.name])
  .map((r) => {
    // The far Aleutians run off the west of the view: without them the map sits square in its frame.
    r.rings = r.rings.filter((g) => Math.max(...g.map((p) => p[0])) > 30);
    const c = centroid(r.rings[0]);
    r.rings.forEach((g) => (points += g.length));
    return [r.props.name, POSTAL[r.props.name], Number(r.id) || 0, Math.round(c[0] * 10) / 10, Math.round(c[1] * 10) / 10, pack(r.rings, US_DIV)];
  })
  .sort((a, b) => a[0].localeCompare(b[0]));
const usPoints = points;

// ---------------------------------------------------------------------------------------------
// Spain
// ---------------------------------------------------------------------------------------------

// The names people type in English, to the atlas's own name.
const ES_NAMES = {
  "Andalucía": ["AN", "Andalusia"], "Aragón": ["AR", "Aragon"], "Principado de Asturias": ["AS", "Asturias"],
  "Illes Balears": ["IB", "Balearic Islands"], "Canarias": ["CN", "Canary Islands"], "Cantabria": ["CB", "Cantabria"],
  "Castilla y León": ["CL", "Castile and León"], "Castilla-La Mancha": ["CM", "Castilla-La Mancha"], "Cataluña/Catalunya": ["CT", "Catalonia"],
  "Comunitat Valenciana": ["VC", "Valencia"], "Extremadura": ["EX", "Extremadura"], "Galicia": ["GA", "Galicia"],
  "Comunidad de Madrid": ["MD", "Madrid"], "Región de Murcia": ["MC", "Murcia"], "Comunidad Foral de Navarra": ["NC", "Navarre"],
  "País Vasco/Euskadi": ["PV", "Basque Country"], "La Rioja": ["RI", "La Rioja"], "Ciudad Autónoma de Ceuta": ["CE", "Ceuta"],
  "Ciudad Autónoma de Melilla": ["ML", "Melilla"],
};

const esTopo = JSON.parse(readFileSync(esFile, "utf8"));
const ES_DIV = 100; // a hundredth of a degree
points = 0;
const unknown = [];
const spain = regionsOf(esTopo, "autonomous_regions", 0.012, 0.0004)
  .map((r) => {
    const known = ES_NAMES[r.props.name];
    if (!known) {
      unknown.push(r.props.name);
      return null;
    }
    if (!r.rings.length) return null;
    const c = centroid(r.rings[0]);
    r.rings.forEach((g) => (points += g.length));
    return [known[1], known[0], Number(r.id) || 0, Math.round(c[0] * 100) / 100, Math.round(c[1] * 100) / 100, pack(r.rings, ES_DIV), r.props.name];
  })
  .filter(Boolean)
  .sort((a, b) => a[0].localeCompare(b[0]));
const esPoints = points;


// ---------------------------------------------------------------------------------------------
// India
// ---------------------------------------------------------------------------------------------

// The file's name for each state or territory → [code (ISO 3166-2:IN), the name shown].
const IN_NAMES = {
  "Andaman & Nicobar": ["AN", "Andaman and Nicobar Islands"], "Andhra Pradesh": ["AP", "Andhra Pradesh"], "Arunachal Pradesh": ["AR", "Arunachal Pradesh"],
  Assam: ["AS", "Assam"], Bihar: ["BR", "Bihar"], Chandigarh: ["CH", "Chandigarh"], Chhattisgarh: ["CG", "Chhattisgarh"],
  "Dadra and Nagar Haveli and Daman and Diu": ["DH", "Dadra and Nagar Haveli and Daman and Diu"], Delhi: ["DL", "Delhi"], Goa: ["GA", "Goa"],
  Gujarat: ["GJ", "Gujarat"], Haryana: ["HR", "Haryana"], "Himachal Pradesh": ["HP", "Himachal Pradesh"], "Jammu & Kashmir": ["JK", "Jammu and Kashmir"],
  Jharkhand: ["JH", "Jharkhand"], Karnataka: ["KA", "Karnataka"], Kerala: ["KL", "Kerala"], Ladakh: ["LA", "Ladakh"], Lakshadweep: ["LD", "Lakshadweep"],
  "Madhya Pradesh": ["MP", "Madhya Pradesh"], Maharashtra: ["MH", "Maharashtra"], Manipur: ["MN", "Manipur"], Meghalaya: ["ML", "Meghalaya"],
  Mizoram: ["MZ", "Mizoram"], Nagaland: ["NL", "Nagaland"], Odisha: ["OD", "Odisha"], Puducherry: ["PY", "Puducherry"], Punjab: ["PB", "Punjab"],
  Rajasthan: ["RJ", "Rajasthan"], Sikkim: ["SK", "Sikkim"], "Tamil Nadu": ["TN", "Tamil Nadu"], Telangana: ["TS", "Telangana"], Tripura: ["TR", "Tripura"],
  "Uttar Pradesh": ["UP", "Uttar Pradesh"], Uttarakhand: ["UK", "Uttarakhand"], "West Bengal": ["WB", "West Bengal"],
};
// Other names and older codes people type, to the name shown.
const IN_ALIASES = {
  orissa: "Odisha", uttaranchal: "Uttarakhand", pondicherry: "Puducherry", "j&k": "Jammu and Kashmir", "jammu & kashmir": "Jammu and Kashmir",
  "jammu kashmir": "Jammu and Kashmir", "new delhi": "Delhi", "nct of delhi": "Delhi", "daman and diu": "Dadra and Nagar Haveli and Daman and Diu",
  "dadra and nagar haveli": "Dadra and Nagar Haveli and Daman and Diu", "andaman & nicobar": "Andaman and Nicobar Islands", andaman: "Andaman and Nicobar Islands",
  tg: "Telangana", ct: "Chhattisgarh", or: "Odisha", ut: "Uttarakhand", dd: "Dadra and Nagar Haveli and Daman and Diu", dn: "Dadra and Nagar Haveli and Daman and Diu",
};

/**
 * GeoJSON has no shared arcs, so they are found: a point where the lines meeting it number other than two is a
 * junction, each ring is cut at its junctions, and every piece is simplified in one fixed direction — the border
 * two states share comes out the same line in both.
 */
function simplifyShared(regions, tol) {
  const key = (p) => Math.round(p[0] * 1e5) + "," + Math.round(p[1] * 1e5);
  const nb = new Map();
  const add = (a, b) => {
    let s = nb.get(a);
    if (!s) nb.set(a, (s = new Set()));
    s.add(b);
  };
  for (const g of regions) for (const r of g.rings) for (let i = 0; i < r.length; i++) {
    const a = key(r[i]), b = key(r[(i + 1) % r.length]);
    add(a, b);
    add(b, a);
  }
  const piece = (arc) => {
    const a = key(arc[0]), b = key(arc[arc.length - 1]);
    const rev = a === b ? key(arc[1]) > key(arc[arc.length - 2]) : a > b;
    const out = simplify(rev ? arc.slice().reverse() : arc, tol);
    return rev ? out.reverse() : out;
  };
  for (const g of regions) {
    g.rings = g.rings.map((r) => {
      const js = [];
      for (let i = 0; i < r.length; i++) if (nb.get(key(r[i])).size !== 2) js.push(i);
      if (!js.length) {
        const s = simplify(r.concat([r[0]]), tol);
        s.pop();
        return s;
      }
      const out = [];
      for (let j = 0; j < js.length; j++) {
        const a = js[j], b = js[(j + 1) % js.length], arc = [];
        for (let i = a; ; i = (i + 1) % r.length) {
          arc.push(r[i]);
          if (i === b && arc.length > 1) break;
        }
        const s = piece(arc);
        for (let i = 0; i < s.length - 1; i++) out.push(s[i]);
      }
      return out;
    });
  }
}

const inGeo = JSON.parse(readFileSync(inFile, "utf8"));
const IN_DIV = 50; // a fiftieth of a degree
const inRegions = inGeo.features.map((f) => {
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  // Outer rings only, without the repeated last point.
  return { file: f.properties.shapeName, rings: polys.map((poly) => poly[0].slice(0, -1).map((p) => [p[0], p[1]])).filter((r) => r.length >= 3) };
});
simplifyShared(inRegions, 0.03);
points = 0;
const inUnknown = [];
const india = inRegions
  .map((g) => {
    const known = IN_NAMES[g.file];
    if (!known) {
      inUnknown.push(g.file);
      return null;
    }
    // The islands too small to see are left out, but every territory keeps its largest few.
    const rings = g.rings.filter((r) => r.length >= 3).sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a))).filter((r, i) => i < 4 || Math.abs(ringArea(r)) >= 0.006);
    const c = centroid(rings[0]);
    rings.forEach((r) => (points += r.length));
    return [known[1], known[0], 0, Math.round(c[0] * 100) / 100, Math.round(c[1] * 100) / 100, pack(rings, IN_DIV)];
  })
  .filter(Boolean)
  .sort((a, b) => a[0].localeCompare(b[0]));
const inPoints = points;

// A tile map of the states: every state one equal tile, placed roughly where it lies (odd rows sit half a step right).
const US_TILES = [
  "AK:0:0 ME:11:0",
  "VT:9:1 NH:10:1",
  "WA:1:2 MT:2:2 ND:3:2 MN:4:2 WI:5:2 MI:7:2 NY:9:2 MA:10:2 RI:11:2",
  "ID:1:3 WY:2:3 SD:3:3 IA:4:3 IL:5:3 IN:6:3 OH:7:3 PA:8:3 NJ:9:3 CT:10:3",
  "OR:1:4 NV:2:4 CO:3:4 NE:4:4 MO:5:4 KY:6:4 WV:7:4 VA:8:4 MD:9:4 DE:10:4",
  "CA:1:5 UT:2:5 NM:3:5 KS:4:5 AR:5:5 TN:6:5 NC:7:5 SC:8:5 DC:9:5",
  "AZ:3:6 OK:4:6 LA:5:6 MS:6:6 AL:7:6 GA:8:6",
  "HI:0:7 TX:3:7 FL:8:7",
].join(" ");

const lib = String.raw`// ———————— Volito regions ————————
// United States: U.S. Census Bureau cartographic boundaries (public domain), via us-atlas.
// Spain: © Instituto Geográfico Nacional (CC BY 4.0), via es-atlas — credit it on maps drawn from this set.
// India: © DataMeet India community (CC BY 2.5 IN), via geoBoundaries — credit it on maps drawn from this set.
var MM_REGIONS = { us: ${JSON.stringify(us)}, spain: ${JSON.stringify(spain)}, india: ${JSON.stringify(india)} };
var MM_REGION_DIV = { us: ${US_DIV}, spain: ${ES_DIV}, india: ${IN_DIV} };
var MM_REGION_CREDIT = { us: "U.S. Census Bureau", spain: "© Instituto Geográfico Nacional", india: "© DataMeet India community" };
var MM_REGION_ALIASES = { india: ${JSON.stringify(IN_ALIASES)} };
var MM_US_TILES = ${JSON.stringify(US_TILES)};
var MM_REGION_CACHE = {};
function mmRegionDecode(s, div) {
  var pts = [], i = 0, x = 0, y = 0;
  while (i < s.length) {
    var v = 0, sh = 0, b;
    do { b = s.charCodeAt(i++) - 63; v |= (b & 31) << sh; sh += 5; } while (b >= 32);
    x += v & 1 ? ~(v >> 1) : v >> 1;
    v = 0; sh = 0;
    do { b = s.charCodeAt(i++) - 63; v |= (b & 31) << sh; sh += 5; } while (b >= 32);
    y += v & 1 ? ~(v >> 1) : v >> 1;
    pts.push([x / div, y / div]);
  }
  return pts;
}
/** An equal-area cone (Albers): parallels p0 and p1, turned so the meridian lon0 runs straight up. */
function mmAlbers(lon, lat, lon0, p0, p1) {
  var R = Math.PI / 180, s0 = Math.sin(p0 * R), n = (s0 + Math.sin(p1 * R)) / 2, c = 1 + s0 * (2 * n - s0);
  var r = Math.sqrt(c - 2 * n * Math.sin(lat * R)) / n, a = (lon - lon0) * R * n;
  return [r * Math.sin(a), Math.sqrt(c) / n - r * Math.cos(a)];
}
/** Albers USA on the library's own 975 × 610 plane: the lower 48, with Alaska (smaller) and Hawaii set below the south-west. */
function mmAlbersUsa(lon, lat) {
  var k = 1300, x = 487.5, y = 305, q, o;
  if (lat > 50 && lon < -128 || lon > 170) {
    if (lon > 0) lon -= 360;
    q = mmAlbers(lon, lat, -154, 55, 65); o = mmAlbers(-156, 58.5, -154, 55, 65);
    return [x - 0.307 * k + (q[0] - o[0]) * k * 0.35, y + 0.201 * k - (q[1] - o[1]) * k * 0.35];
  }
  if (lat < 30 && lon < -150) {
    q = mmAlbers(lon, lat, -157, 8, 18); o = mmAlbers(-160, 19.9, -157, 8, 18);
    return [x - 0.205 * k + (q[0] - o[0]) * k, y + 0.212 * k - (q[1] - o[1]) * k];
  }
  q = mmAlbers(lon, lat, -96, 29.5, 45.5); o = mmAlbers(-96.6, 38.7, -96, 29.5, 45.5);
  return [x + (q[0] - o[0]) * k, y - (q[1] - o[1]) * k];
}
/** Spain on a flat plane (x east, y south, in degrees of latitude): the Canary Islands sit in a box off the south-west. */
function mmSpainPlane(lon, lat) {
  var kx = Math.cos(40 * Math.PI / 180);
  if (lon < -12 && lat < 31) { lon += 7.6; lat += 6; }
  return [lon * kx, -lat];
}
/** India on a flat plane (x east, y south, about a degree a unit): an equal-area cone about the 80°E meridian. */
function mmIndiaPlane(lon, lat) {
  var q = mmAlbers(lon, lat, 80, 12, 32), K = 180 / Math.PI;
  return [q[0] * K, -q[1] * K];
}
/**
 * The regions of a country — "us" (50 states and DC), "spain" (autonomous communities) or "india" (states and union territories):
 * [{name, code ("CA", "MD"), id, c: [x, y] label point, rings}], on the set's own flat plane.
 */
function regionShapes(set) {
  set = MM_REGIONS[set] ? set : "us";
  if (!MM_REGION_CACHE[set]) {
    var div = MM_REGION_DIV[set], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, plane = set === "spain" ? mmSpainPlane : set === "india" ? mmIndiaPlane : null;
    var list = MM_REGIONS[set].map(function (r) {
      var rings = r[5].split(" ").map(function (s) { return mmRegionDecode(s, div); }), c = [r[3], r[4]];
      if (plane) { rings = rings.map(function (g) { return g.map(function (p) { return plane(p[0], p[1]); }); }); c = plane(c[0], c[1]); }
      rings.forEach(function (g) { g.forEach(function (p) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }); });
      return { name: r[0], code: r[1], id: r[2], c: c, rings: rings, local: r[6] || r[0] };
    });
    MM_REGION_CACHE[set] = { list: list, box: [x0, y0, x1, y1] };
  }
  return MM_REGION_CACHE[set].list;
}
/** A region by name ("Texas", "Catalonia", "Cataluña", "Odisha", "Orissa"), code ("TX", "CT", "MH") or id. */
function regionFind(set, q) {
  var all = regionShapes(set), s = String(q == null ? "" : q).trim().toLowerCase(), al = MM_REGION_ALIASES[MM_REGIONS[set] ? set : "us"];
  if (!s) return null;
  if (al && al[s]) s = al[s].toLowerCase();
  for (var i = 0; i < all.length; i++) if (all[i].name.toLowerCase() === s || all[i].code.toLowerCase() === s || String(all[i].id) === s) return all[i];
  for (var j = 0; j < all.length; j++) if (all[j].name.toLowerCase().indexOf(s) === 0 || all[j].local.toLowerCase().indexOf(s) >= 0) return all[j];
  return null;
}
/**
 * A country's regions fitted into a box: regionMap($, "us" | "spain" | "india", {x, y, w, h}). Returns the regions,
 * path(region | name) → SVG path data, center(region | name) → [x, y] label point, project(lon, lat) → [x, y],
 * box (what the map covers), scale (pixels per plane unit), inset (path data of the frame round moved
 * islands, "" when there is none) and credit (who to credit for the borders).
 */
function regionMap($, set, o) {
  o = o || {};
  set = MM_REGIONS[set] ? set : "us";
  var regions = regionShapes(set), b = MM_REGION_CACHE[set].box;
  var bx = o.x || 0, by = o.y || 0, bw = o.w || $.W, bh = o.h || $.H;
  var sc = Math.min(bw / (b[2] - b[0]), bh / (b[3] - b[1]));
  var ox = bx + (bw - (b[2] - b[0]) * sc) / 2 - b[0] * sc, oy = by + (bh - (b[3] - b[1]) * sc) / 2 - b[1] * sc;
  function P(p) { return [ox + p[0] * sc, oy + p[1] * sc]; }
  function find(r) { return typeof r === "string" || typeof r === "number" ? regionFind(set, r) : r; }
  var api = { set: set, regions: regions, scale: sc, credit: MM_REGION_CREDIT[set] };
  api.box = { x: ox + b[0] * sc, y: oy + b[1] * sc, w: (b[2] - b[0]) * sc, h: (b[3] - b[1]) * sc };
  api.path = function (r) {
    r = find(r);
    if (!r) return "";
    return r.rings.map(function (g) { return "M" + g.map(function (p) { var q = P(p); return $.fx(q[0]) + " " + $.fx(q[1]); }).join("L") + "Z"; }).join("");
  };
  api.center = function (r) { r = find(r); return r ? P(r.c) : null; };
  api.project = function (lon, lat) { return P(set === "spain" ? mmSpainPlane(lon, lat) : set === "india" ? mmIndiaPlane(lon, lat) : mmAlbersUsa(lon, lat)); };
  api.inset = "";
  if (set === "spain") {
    var a = P(mmSpainPlane(-18.2, 29.55)), c = P(mmSpainPlane(-13.25, 27.55));
    api.inset = "M" + $.fx(a[0]) + " " + $.fx(a[1]) + "H" + $.fx(c[0]) + "V" + $.fx(c[1]);
  }
  return api;
}
/** The states as an equal-tile map: [{code, name, col, row}] — odd rows sit half a step to the right. */
function regionTiles() {
  return MM_US_TILES.split(" ").map(function (s) { var q = s.split(":"), r = regionFind("us", q[0]); return { code: q[0], name: r ? r.name : q[0], col: Number(q[1]), row: Number(q[2]) }; });
}
`;

mkdirSync(join(root, "libs"), { recursive: true });
writeFileSync(join(root, "libs/regions.js"), lib);
if (unknown.length || inUnknown.length) console.log("left out (no name on the list):", unknown.concat(inUnknown).join(", "));
console.log(`libs/regions.js: ${us.length} states (${usPoints} points), ${spain.length} regions of Spain (${esPoints} points), ${india.length} states and territories of India (${inPoints} points), ${(lib.length / 1024).toFixed(1)} KB`);
