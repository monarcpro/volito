/**
 * resvg 2.6.2 — and the 2.7 alphas — abort the whole process ("failed to initiate panic", an unwrap in
 * resvg/src/geom.rs) when an element that needs a layer of its own (opacity below 1, a clip-path, a mask, a
 * filter, a blend mode, isolation) lies wholly outside the canvas. A graphic whose fading part flies off the frame
 * — confetti, a slide leaving, a particle — would kill the render. Such an element draws nothing, so it is cut out
 * before rasterising: this pass finds the layer-making elements, bounds each one generously (transforms, path
 * curves and arcs, stroke, text by its size and length, and a filter's own region — a filter draws nothing beyond
 * it, so a shadow thrown onto the canvas keeps its element) and removes those whose bounds miss the canvas.
 * Anything it cannot bound (use, a nested svg, foreignObject, a CSS transform) is left as it is.
 *
 * The same abort has a second door. A layer inside a layer is placed against the outer layer's own extent, and
 * when that extent runs far past the canvas (resvg caps a layer at the canvas and two more each way) the inner
 * one lands outside it: a scene whose camera has travelled, so most of its world is thousands of pixels off the
 * frame, fading out through a transition while one line of text in it is still fading in. So inside anything
 * that makes a layer, every element that lies wholly outside the canvas is cut too, layer or not — it draws
 * nothing, and without it the outer layer is no bigger than what can be seen.
 */

export type Matrix = [number, number, number, number, number, number];
type Box = [number, number, number, number];
type Bounds = Box | "empty" | "unknown";

export interface Node {
  name: string;
  attrs: string;
  start: number;
  end: number;
  children: Node[];
  /** Characters of text inside it (its own and its children's). */
  chars: number;
  parsed?: Map<string, string>;
}

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
const NOT_DRAWN = new Set(["defs", "clipPath", "mask", "pattern", "linearGradient", "radialGradient", "filter", "marker", "symbol", "style", "script", "title", "desc", "metadata"]);
const CONTAINERS = new Set(["g", "a", "switch"]);
/** Elements with coordinates of their own (or none we can read): never looked inside. */
const OPAQUE = new Set(["svg", "use", "foreignObject", "image", "text"]);
const LAYER_HINT = /opacity|clip-path|mask|filter|mix-blend|isolation/;

interface FilterRegion {
  user: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Filter regions by id, from every <filter> in the markup (the frame's defs and its body). */
function filterRegions(src: string): Map<string, FilterRegion | null> {
  const out = new Map<string, FilterRegion | null>();
  for (const m of src.matchAll(/<filter\b([^>]*)>/g)) {
    const a = attrsOf({ name: "filter", attrs: m[1]!, start: 0, end: 0, children: [], chars: 0 });
    const id = a.get("id");
    if (!id) continue;
    const user = a.get("filterUnits") === "userSpaceOnUse";
    const read = (k: string, d: number) => {
      const v = a.get(k);
      if (v === undefined) return user ? null : d;
      if (user && v.trim().endsWith("%")) return null;
      return num(v);
    };
    const x = read("x", -0.1), y = read("y", -0.1), w = read("width", 1.2), h = read("height", 1.2);
    out.set(id, x === null || y === null || w === null || h === null ? null : { user, x, y, w, h });
  }
  return out;
}

/** Remove elements that would get a layer of their own and lie wholly outside a width × height canvas. */
export function cullOffCanvasLayers(body: string, width: number, height: number, defs = ""): string {
  if (!LAYER_HINT.test(body)) return body;
  const roots = parse(body);
  if (!roots) return body;
  const cuts: Array<[number, number]> = [];
  const filters = /<filter\b/.test(defs) || /<filter\b/.test(body) ? filterRegions(defs + body) : new Map<string, FilterRegion | null>();
  walk(roots, IDENTITY, 0, 16, "start", width, height, cuts, filters, false);
  if (!cuts.length) return body;
  let out = "", at = 0;
  for (const [s, e] of cuts) {
    out += body.slice(at, s);
    at = e;
  }
  return out + body.slice(at);
}

function walk(nodes: Node[], ctm: Matrix, stroke: number, font: number, anchor: string, W: number, H: number, cuts: Array<[number, number]>, filters: Map<string, FilterRegion | null>, inLayer: boolean): void {
  for (const n of nodes) {
    if (NOT_DRAWN.has(n.name)) continue;
    const layer = makesLayer(n);
    // Inside a layer, anything off the canvas goes (unless something may point at it by id).
    if (layer || (inLayer && !/\bid\s*=/.test(n.attrs))) {
      let b = bounds(n, ctm, stroke, font, anchor);
      const f = prop(n, "filter");
      if (b !== "unknown" && b !== "empty" && f && f !== "none") b = filtered(n, b, f, ctm, filters);
      if (b !== "unknown" && b !== "empty" && (b[2] < 0 || b[3] < 0 || b[0] > W || b[1] > H)) {
        cuts.push([n.start, n.end]);
        continue;
      }
    }
    if (!n.children.length || OPAQUE.has(n.name)) continue;
    const m = ownTransform(n);
    if (!m) continue;
    walk(n.children, multiply(ctm, m), strokeOf(n, stroke), fontOf(n, font), prop(n, "text-anchor") || anchor, W, H, cuts, filters, inLayer || layer);
  }
}

/**
 * Where a filtered element can draw: its filter's region (nothing is drawn beyond it). A region in bounding-box
 * units is taken on the element's bounds; one in user units is placed by the element's transform. A filter that
 * cannot be read (CSS functions, a missing id, percentages of the viewport) is not bounded.
 */
function filtered(n: Node, b: Box, f: string, ctm: Matrix, filters: Map<string, FilterRegion | null>): Bounds {
  const id = /^\s*url\(\s*['"]?#([^'")\s]+)['"]?\s*\)\s*$/.exec(f)?.[1];
  const r = id ? filters.get(id) : undefined;
  if (!r) return "unknown";
  if (!r.user) {
    const w = b[2] - b[0], h = b[3] - b[1];
    return [b[0] + Math.min(0, r.x) * w - 8, b[1] + Math.min(0, r.y) * h - 8, b[0] + Math.max(1, r.x + r.w) * w + 8, b[1] + Math.max(1, r.y + r.h) * h + 8];
  }
  const own = ownTransform(n);
  if (!own) return "unknown";
  const m = multiply(ctm, own), out: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]] as Array<[number, number]>) grow(out, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------------------------

const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<\/([A-Za-z][\w:.-]*)\s*>|<([A-Za-z][\w:.-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;

/** A tree of the markup's elements with their spans; null when it does not nest cleanly. */
export function parse(src: string): Node[] | null {
  const roots: Node[] = [];
  const stack: Node[] = [];
  let last = 0;
  TOKEN.lastIndex = 0;
  let m: RegExpExecArray | null;
  const addText = (to: number) => {
    if (to <= last || !stack.length) return;
    const n = src.slice(last, to).replace(/&[#\w]+;/g, "x").replace(/\s+/g, " ").trim().length;
    for (const s of stack) s.chars += n;
  };
  while ((m = TOKEN.exec(src))) {
    addText(m.index);
    last = TOKEN.lastIndex;
    if (m[1]) {
      // A closing tag: it must close the innermost open element.
      const top = stack.pop();
      if (!top || top.name !== m[1]) return null;
      top.end = TOKEN.lastIndex;
      continue;
    }
    if (!m[2]) continue;
    const node: Node = { name: m[2], attrs: m[3] ?? "", start: m.index, end: TOKEN.lastIndex, children: [], chars: 0 };
    (stack.length ? stack[stack.length - 1]!.children : roots).push(node);
    if (!m[4]) stack.push(node);
  }
  return stack.length ? null : roots;
}

export function attrsOf(n: Node): Map<string, string> {
  if (n.parsed) return n.parsed;
  const map = new Map<string, string>();
  const re = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(n.attrs))) map.set(m[1]!, m[2] ?? m[3] ?? m[4] ?? "");
  const style = map.get("style");
  if (style) for (const part of style.split(";")) {
    const i = part.indexOf(":");
    if (i > 0) map.set(`style:${part.slice(0, i).trim().toLowerCase()}`, part.slice(i + 1).trim());
  }
  n.parsed = map;
  return map;
}

/** A presentation property: the style attribute wins over the attribute of the same name. */
export function prop(n: Node, name: string): string | undefined {
  const a = attrsOf(n);
  return a.get(`style:${name}`) ?? a.get(name);
}

export const num = (s: string | undefined): number | null => {
  if (s === undefined) return null;
  const m = /^\s*([-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?)\s*(%|px)?/.exec(s);
  if (!m) return null;
  const v = Number(m[1]);
  return m[2] === "%" ? v / 100 : v;
};

function makesLayer(n: Node): boolean {
  const op = num(prop(n, "opacity"));
  if (op !== null && op < 0.9999) return true;
  for (const k of ["clip-path", "mask", "filter"]) {
    const v = prop(n, k);
    if (v && v !== "none") return true;
  }
  const blend = prop(n, "mix-blend-mode");
  if (blend && blend !== "normal") return true;
  return prop(n, "isolation") === "isolate";
}

const strokeOf = (n: Node, inherited: number) => num(prop(n, "stroke-width")) ?? inherited;
function fontOf(n: Node, inherited: number): number {
  const size = num(prop(n, "font-size"));
  if (size !== null) return size;
  const font = prop(n, "font");
  const m = font && /([\d.]+)px/.exec(font);
  return m ? Number(m[1]) : inherited;
}

// ---------------------------------------------------------------------------------------------
// Transforms
// ---------------------------------------------------------------------------------------------

export function multiply(a: Matrix, b: Matrix): Matrix {
  return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
}

/** The element's transform attribute as a matrix; null when it cannot be read (or comes from CSS). */
export function ownTransform(n: Node): Matrix | null {
  if (attrsOf(n).has("style:transform")) return null;
  const t = attrsOf(n).get("transform");
  return t === undefined ? IDENTITY : parseTransform(t);
}

export function parseTransform(s: string): Matrix | null {
  let m: Matrix = IDENTITY;
  const re = /\s*,?\s*(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)\s*,?/gy;
  let at = 0, r: RegExpExecArray | null;
  while ((r = re.exec(s))) {
    at = re.lastIndex;
    const v = (r[2]!.match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) ?? []).map(Number);
    let t: Matrix;
    switch (r[1]) {
      case "matrix":
        if (v.length !== 6) return null;
        t = v as Matrix;
        break;
      case "translate":
        t = [1, 0, 0, 1, v[0] ?? 0, v[1] ?? 0];
        break;
      case "scale":
        t = [v[0] ?? 1, 0, 0, v[1] ?? v[0] ?? 1, 0, 0];
        break;
      case "rotate": {
        const a = ((v[0] ?? 0) * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a), cx = v[1] ?? 0, cy = v[2] ?? 0;
        t = multiply(multiply([1, 0, 0, 1, cx, cy], [c, sn, -sn, c, 0, 0]), [1, 0, 0, 1, -cx, -cy]);
        break;
      }
      case "skewX":
        t = [1, 0, Math.tan(((v[0] ?? 0) * Math.PI) / 180), 1, 0, 0];
        break;
      default:
        t = [1, Math.tan(((v[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0];
    }
    m = multiply(m, t);
  }
  return s.slice(at).trim() ? null : m;
}

// ---------------------------------------------------------------------------------------------
// Bounds, in canvas units
// ---------------------------------------------------------------------------------------------

function bounds(n: Node, ctm: Matrix, stroke: number, font: number, anchor: string): Bounds {
  if (NOT_DRAWN.has(n.name) || prop(n, "display") === "none") return "empty";
  const own = ownTransform(n);
  if (!own) return "unknown";
  const m = multiply(ctm, own), sw = strokeOf(n, stroke), fs = fontOf(n, font), an = prop(n, "text-anchor") || anchor;
  const a = attrsOf(n), g = (k: string) => num(a.get(k)) ?? 0;
  const pad = sw * 2 + 1;
  let local: Box | null = null;
  switch (n.name) {
    case "rect":
      if (!a.has("width") || !a.has("height")) return "unknown";
      local = [g("x"), g("y"), g("x") + g("width"), g("y") + g("height")];
      break;
    case "circle":
      local = [g("cx") - g("r"), g("cy") - g("r"), g("cx") + g("r"), g("cy") + g("r")];
      break;
    case "ellipse":
      local = [g("cx") - g("rx"), g("cy") - g("ry"), g("cx") + g("rx"), g("cy") + g("ry")];
      break;
    case "line":
      local = [Math.min(g("x1"), g("x2")), Math.min(g("y1"), g("y2")), Math.max(g("x1"), g("x2")), Math.max(g("y1"), g("y2"))];
      break;
    case "polyline":
    case "polygon": {
      const v = (a.get("points") ?? "").match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g)?.map(Number) ?? [];
      if (v.length < 2) return "empty";
      local = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i + 1 < v.length; i += 2) grow(local, v[i]!, v[i + 1]!);
      break;
    }
    case "path": {
      const d = a.get("d");
      if (!d) return "empty";
      const b = pathBounds(d);
      if (!b) return "unknown";
      local = b;
      break;
    }
    case "image":
      if (!a.has("width") || !a.has("height")) return "unknown";
      local = [g("x"), g("y"), g("x") + g("width"), g("y") + g("height")];
      break;
    case "text": {
      // Laid out by the renderer: bound it by its size and length, generously. The runtime sets a line per tspan
      // (its own x, and a dy from the second line on): those are bounded line by line — left unbounded, a faded
      // group that holds any text was never cut, however far off the frame it went. Pieces placed any other way
      // (y, dx, a transform, a path, nested tspans) are left alone.
      const x = num(a.get("x")) ?? 0, y = num(a.get("y")) ?? 0, ls = Math.max(0, num(prop(n, "letter-spacing")) ?? 0);
      const span = (chars: number, at: number): [number, number] => {
        const w = chars * (fs * 1.1 + ls) + fs;
        const left = an === "middle" ? at - w / 2 : an === "end" ? at - w : at - fs;
        return [left, left + w + fs];
      };
      const kids = n.children.filter((k) => /^(tspan|textPath|a)$/.test(k.name));
      if (!kids.length) {
        const [l, r] = span(n.chars, x);
        local = [l, y - 1.6 * fs, r, y + 1.6 * fs];
        break;
      }
      let l = Infinity, r = -Infinity, top = y, bottom = y, line = y, inLines = 0;
      for (const k of kids) {
        const ka = attrsOf(k);
        if (k.name !== "tspan" || k.children.length || ["y", "dx", "rotate", "transform", "href", "xlink:href", "font-size", "style"].some((p) => ka.has(p))) return "unknown";
        const dy = ka.get("dy");
        if (dy !== undefined && !/^\s*[-+]?(?:\d*\.\d+|\d+\.?)(?:px)?\s*$/.test(dy)) return "unknown";
        line += dy === undefined ? 0 : Number.parseFloat(dy);
        const [a0, a1] = span(k.chars, num(ka.get("x")) ?? x);
        l = Math.min(l, a0);
        r = Math.max(r, a1);
        top = Math.min(top, line);
        bottom = Math.max(bottom, line);
        inLines += k.chars;
      }
      // Characters outside the tspans follow on from the text's own x.
      if (n.chars > inLines) {
        const [a0, a1] = span(n.chars, x);
        l = Math.min(l, a0);
        r = Math.max(r, a1);
      }
      local = [l, top - 1.6 * fs, r, bottom + 1.6 * fs];
      break;
    }
    default:
      if (!CONTAINERS.has(n.name)) return "unknown";
      return union(n.children.map((c) => bounds(c, m, sw, fs, an)));
  }
  const corners: Array<[number, number]> = [[local[0] - pad, local[1] - pad], [local[2] + pad, local[1] - pad], [local[0] - pad, local[3] + pad], [local[2] + pad, local[3] + pad]];
  const out: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of corners) grow(out, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]);
  return out.every(Number.isFinite) ? out : "unknown";
}

function grow(b: Box, x: number, y: number): void {
  if (x < b[0]) b[0] = x;
  if (y < b[1]) b[1] = y;
  if (x > b[2]) b[2] = x;
  if (y > b[3]) b[3] = y;
}

function union(list: Bounds[]): Bounds {
  let out: Box | null = null;
  for (const b of list) {
    if (b === "unknown") return "unknown";
    if (b === "empty") continue;
    out = out ? [Math.min(out[0], b[0]), Math.min(out[1], b[1]), Math.max(out[2], b[2]), Math.max(out[3], b[3])] : [...b];
  }
  return out ?? "empty";
}

/** Bounds of path data, every control point included (curves stay inside their control hull); null if unreadable. */
export function pathBounds(d: string): Box | null {
  const b: Box = [Infinity, Infinity, -Infinity, -Infinity];
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0, qx = 0, qy = 0, cx = 0, cy = 0;
  const ws = /[\s,]*/y, numRe = /[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/y, flagRe = /[01]/y;
  const skip = () => { ws.lastIndex = i; ws.exec(d); i = ws.lastIndex; };
  const read = (): number | null => { skip(); numRe.lastIndex = i; const m = numRe.exec(d); if (!m) return null; i = numRe.lastIndex; return Number(m[0]); };
  const flag = (): number | null => { skip(); flagRe.lastIndex = i; const m = flagRe.exec(d); if (!m) return null; i = flagRe.lastIndex; return Number(m[0]); };
  while (true) {
    skip();
    if (i >= d.length) break;
    if (/[a-zA-Z]/.test(d[i]!)) cmd = d[i++]!;
    else if (!cmd) return null;
    const rel = cmd === cmd.toLowerCase() && cmd !== "z" ? true : false;
    const C = cmd.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    const pt = (): [number, number] | null => { const px = read(), py = read(); return px === null || py === null ? null : [px + ox, py + oy]; };
    if (C === "Z") { x = sx; y = sy; cx = qx = x; cy = qy = y; if (cmd === "z" || cmd === "Z") { cmd = ""; } continue; }
    if (C === "M" || C === "L" || C === "T") {
      const p = pt();
      if (!p) return null;
      if (C === "T") { const tx = 2 * x - qx, ty = 2 * y - qy; grow(b, tx, ty); qx = tx; qy = ty; } else { qx = p[0]; qy = p[1]; }
      [x, y] = p;
      grow(b, x, y);
      cx = x; cy = y;
      if (C === "M") { sx = x; sy = y; cmd = rel ? "l" : "L"; }
      continue;
    }
    if (C === "H" || C === "V") {
      const v = read();
      if (v === null) return null;
      if (C === "H") x = v + (rel ? x : 0); else y = v + (rel ? y : 0);
      grow(b, x, y);
      cx = qx = x; cy = qy = y;
      continue;
    }
    if (C === "C" || C === "S" || C === "Q") {
      const n = C === "C" ? 3 : 2, pts: Array<[number, number]> = [];
      for (let k = 0; k < n; k++) { const p = pt(); if (!p) return null; pts.push(p); }
      if (C === "S") { const rx = 2 * x - cx, ry = 2 * y - cy; grow(b, rx, ry); }
      for (const p of pts) grow(b, p[0], p[1]);
      const ctrl = pts[pts.length - 2]!;
      if (C === "Q") { qx = ctrl[0]; qy = ctrl[1]; cx = x = pts[1]![0]; cy = y = pts[1]![1]; } else { cx = ctrl[0]; cy = ctrl[1]; [x, y] = pts[pts.length - 1]!; qx = x; qy = y; }
      continue;
    }
    if (C === "A") {
      const rx = read(), ry = read(), rot = read(), large = flag(), sweep = flag(), p = pt();
      if (rx === null || ry === null || rot === null || large === null || sweep === null || !p) return null;
      // The arc stays within twice its larger radius (or half its chord, if the radii get scaled up) of its ends.
      const R = 2 * Math.max(Math.abs(rx), Math.abs(ry), Math.hypot(p[0] - x, p[1] - y) / 2);
      for (const [ex, ey] of [[x, y], p] as Array<[number, number]>) { grow(b, ex - R, ey - R); grow(b, ex + R, ey + R); }
      [x, y] = p;
      cx = qx = x; cy = qy = y;
      continue;
    }
    return null;
  }
  return b.every(Number.isFinite) ? b : null;
}
