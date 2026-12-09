/**
 * The layout audit: what a careful eye checks on a settled frame, measured instead of judged.
 *
 * A frame is read as what it draws — shapes, icons and every line of text with the box its ink really fills
 * (from the font files, not from a guess) — and then asked the questions a designer asks:
 *
 *   text_off_centre   a label that sits high or low in its pill, button, badge or highlight box
 *   text_off_line     an icon or a dot that is not level with the text beside it
 *   uneven_padding    a pill hugging its content with more room on one side than the other
 *   text_past_edge    text running past the edge of the card or pill it sits on
 *   text_clipped      text cut off by the clip it is drawn in
 *   text_overlap      two pieces of text drawn over each other
 *   text_off_frame    text running off the canvas (transforms followed)
 *   low_contrast      text that does not stand out from what is behind it (WCAG ratio, measured on pixels)
 *   text_small        text under the size a phone screen can read
 *   text_covered      text partly hidden by a shape drawn after it (a sticker on a headline)
 *   bare_on_video     text of an overlay set straight on the video in a colour some footage swallows
 *
 * It looks at frames where the picture holds still (a part in mid-flight is not a mistake), so it finds what
 * stays on screen. Everything is measured on the frame's own SVG, so it works for pack items and anyone's code.
 */
import { Resvg } from "@resvg/resvg-js";
import type { TitleProgram } from "../engine.js";
import { FACE_METRICS } from "../metrics.js";
import { allFaces, fontFilesForDocument, inkExtent } from "./fonts.js";
import { type Matrix, type Node, IDENTITY, attrsOf, multiply, num, ownTransform, parse, parseTransform, prop } from "./offcanvas.js";
import type { ProgramFrame } from "./sandbox.js";

export const LAYOUT_CODES = ["text_off_centre", "text_off_line", "uneven_padding", "text_past_edge", "text_clipped", "text_overlap", "text_covered", "text_off_frame", "low_contrast", "bare_on_video", "text_small"] as const;
export type LayoutCode = (typeof LAYOUT_CODES)[number];

export interface LayoutFinding {
  code: LayoutCode;
  /** warning: a viewer would see it · note: worth a look. */
  level: "warning" | "note";
  /** Clip seconds of the frame it was seen on. */
  at: number;
  message: string;
  /** Where on the canvas, px: x, y, w, h. */
  box: { x: number; y: number; w: number; h: number };
  /** The text involved. */
  text?: string;
  /** What was measured: px off centre or past an edge, or the contrast ratio. */
  amount?: number;
}

type Box = [number, number, number, number];

interface Paint {
  /** none: nothing painted · solid: one colour · other: a gradient, a pattern or a picture. */
  kind: "none" | "solid" | "other";
  rgb: [number, number, number];
  a: number;
}

interface Shape {
  kind: "rect" | "circle" | "ellipse" | "path" | "line" | "poly" | "image" | "icon";
  box: Box;
  fill: Paint;
  stroke: Paint;
  /** Opacity of every group it is in, times its own. */
  opacity: number;
  order: number;
  /** Corner radius, canvas px (a circle: its radius). */
  round: number;
  /** False when a rotation or skew is in its transform: its box is only a bound. */
  straight: boolean;
}

interface TextLine {
  text: string;
  /** Where the ink is. */
  ink: Box;
  /** The capitals' box: baseline − cap height to the baseline. */
  cap: Box;
  /** x-height centre, canvas px. */
  xMid: number;
  size: number;
  family: string;
  fill: Paint;
  opacity: number;
  order: number;
  straight: boolean;
  /** The <text> element it belongs to. */
  el: number;
  /** The clip it is drawn in, when a plain rectangle clips it. */
  clip: Box | null;
  /** True when a mask or a clip that could not be read may hide it. */
  hidden: boolean;
  /** Drawn as an outline only (no fill): decoration more than reading text. */
  outline: boolean;
  /** Filled and outlined in another colour: the outline holds it against any picture. */
  stroked: boolean;
  /** A filter (a shadow, a glow) is on it or on a group it is in. */
  shadow: boolean;
}

/**
 * The box round what a viewer reads in a frame: its words and its furniture (cards, windows, pictures, icons),
 * without the ground under them — shapes as big as the frame, and the faint lines and rings a lit ground is made
 * of. Null when the frame holds nothing but ground. Canvas px: x, y, w, h.
 */
export function contentBox(svg: string, defs: string, W: number, H: number): { x: number; y: number; w: number; h: number } | null {
  const lay = readFrame(svg, defs);
  if (!lay) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = (b: Box) => {
    const c: Box = [Math.max(0, b[0]), Math.max(0, b[1]), Math.min(W, b[2]), Math.min(H, b[3])];
    if (c[2] - c[0] < 1 || c[3] - c[1] < 1) return;
    x0 = Math.min(x0, c[0]); y0 = Math.min(y0, c[1]); x1 = Math.max(x1, c[2]); y1 = Math.max(y1, c[3]);
  };
  for (const t of lay.texts) if (!t.hidden && t.opacity * t.fill.a > 0.3) take(t.clip ? [Math.max(t.ink[0], t.clip[0]), Math.max(t.ink[1], t.clip[1]), Math.min(t.ink[2], t.clip[2]), Math.min(t.ink[3], t.clip[3])] : t.ink);
  for (const s of lay.shapes) {
    const w = s.box[2] - s.box[0], h = s.box[3] - s.box[1];
    // Ground: as wide and as tall as the frame, or nearly.
    if (w >= W * 0.9 && h >= H * 0.9) continue;
    // What a lit ground is drawn with — washes of light (gradients), faint outlines, hairlines — is not content:
    // a picture, an icon, a solid shape or a firm outline is.
    const solid = (s.fill.kind === "solid" ? s.fill.a : 0) * s.opacity, line = (s.stroke.kind === "solid" ? s.stroke.a : 0) * s.opacity;
    if (s.kind === "image" || s.kind === "icon" || solid >= 0.34 || (s.kind !== "line" && line >= 0.6)) take(s.box);
  }
  return Number.isFinite(x0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

const NOT_DRAWN = new Set(["defs", "clipPath", "mask", "pattern", "linearGradient", "radialGradient", "filter", "marker", "symbol", "style", "script", "title", "desc", "metadata"]);
const NAMED: Record<string, [number, number, number]> = { white: [255, 255, 255], black: [0, 0, 0], red: [255, 0, 0], green: [0, 128, 0], blue: [0, 0, 255], gray: [128, 128, 128], grey: [128, 128, 128], yellow: [255, 255, 0], orange: [255, 165, 0] };
const NONE: Paint = { kind: "none", rgb: [0, 0, 0], a: 0 };

/** A fill or stroke value as a paint. */
export function parsePaint(v: string | undefined, opacity = 1): Paint {
  if (v === undefined) return NONE;
  const s = v.trim().toLowerCase();
  if (!s || s === "none" || s === "transparent") return NONE;
  if (s.startsWith("url(")) return { kind: "other", rgb: [128, 128, 128], a: opacity };
  let m = /^#([0-9a-f]{3,8})$/.exec(s);
  if (m) {
    let h = m[1]!;
    if (h.length === 3 || h.length === 4) h = h.split("").map((c) => c + c).join("");
    if (h.length !== 6 && h.length !== 8) return NONE;
    const a = h.length === 8 ? Number.parseInt(h.slice(6, 8), 16) / 255 : 1;
    return { kind: a * opacity > 0.004 ? "solid" : "none", rgb: [Number.parseInt(h.slice(0, 2), 16), Number.parseInt(h.slice(2, 4), 16), Number.parseInt(h.slice(4, 6), 16)], a: a * opacity };
  }
  m = /^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*(?:[,/]\s*([\d.]+%?))?\s*\)$/.exec(s);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? Number.parseFloat(m[4]) / 100 : Number(m[4]);
    return { kind: a * opacity > 0.004 ? "solid" : "none", rgb: [Number(m[1]), Number(m[2]), Number(m[3])], a: a * opacity };
  }
  if (NAMED[s]) return { kind: "solid", rgb: NAMED[s]!, a: opacity };
  return { kind: "other", rgb: [128, 128, 128], a: opacity };
}

const lin = (c: number) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
/** WCAG relative luminance of an sRGB colour. */
export const luminance = (rgb: readonly number[]): number => 0.2126 * lin(rgb[0]!) + 0.7152 * lin(rgb[1]!) + 0.0722 * lin(rgb[2]!);
/** WCAG contrast ratio of two colours, 1–21. */
export function contrastRatio(a: readonly number[], b: readonly number[]): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// ---------------------------------------------------------------------------------------------
// Tight bounds of path data: curves and arcs followed, not hulled
// ---------------------------------------------------------------------------------------------

/** The box a path's outline really fills (curves and arcs sampled along their length); null if unreadable. */
export function pathBox(d: string): Box | null {
  const b: Box = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (x: number, y: number) => {
    if (x < b[0]) b[0] = x;
    if (y < b[1]) b[1] = y;
    if (x > b[2]) b[2] = x;
    if (y > b[3]) b[3] = y;
  };
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return null;
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0;
  const next = (): number => Number(tokens[i++]);
  const more = () => i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]!);
  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i]!)) cmd = tokens[i++]!;
    else if (!cmd) return null;
    const C = cmd.toUpperCase(), rel = cmd !== C;
    if (C === "Z") {
      x = sx;
      y = sy;
      px = x;
      py = y;
      continue;
    }
    if (!more()) return null;
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === "M" || C === "L" || C === "T") {
      x = next() + ox;
      y = next() + oy;
      grow(x, y);
      if (C === "M") {
        sx = x;
        sy = y;
        cmd = rel ? "l" : "L";
      }
      px = x;
      py = y;
    } else if (C === "H") {
      x = next() + ox;
      grow(x, y);
      px = x;
      py = y;
    } else if (C === "V") {
      y = next() + oy;
      grow(x, y);
      px = x;
      py = y;
    } else if (C === "C" || C === "S" || C === "Q") {
      let x1: number, y1: number, x2: number, y2: number;
      if (C === "C") {
        x1 = next() + ox;
        y1 = next() + oy;
        x2 = next() + ox;
        y2 = next() + oy;
      } else if (C === "S") {
        x1 = 2 * x - px;
        y1 = 2 * y - py;
        x2 = next() + ox;
        y2 = next() + oy;
      } else {
        // A quadratic as the cubic it equals.
        const qx = next() + ox, qy = next() + oy;
        x1 = x + (2 / 3) * (qx - x);
        y1 = y + (2 / 3) * (qy - y);
        x2 = qx;
        y2 = qy;
      }
      const ex = next() + ox, ey = next() + oy;
      if (C === "Q") {
        const qx = x2, qy = y2;
        x2 = ex + (2 / 3) * (qx - ex);
        y2 = ey + (2 / 3) * (qy - ey);
      }
      for (let k = 1; k <= 10; k++) {
        const u = k / 10, v = 1 - u;
        grow(v * v * v * x + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * ex, v * v * v * y + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * ey);
      }
      px = x2;
      py = y2;
      x = ex;
      y = ey;
    } else if (C === "A") {
      let rx = Math.abs(next()), ry = Math.abs(next());
      const phi = (next() * Math.PI) / 180, large = next(), sweep = next();
      const ex = next() + ox, ey = next() + oy;
      if (!Number.isFinite(ex + ey + rx + ry)) return null;
      if (rx < 1e-9 || ry < 1e-9) grow(ex, ey);
      else {
        // Endpoint to centre form (SVG implementation notes, F.6.5), then sampled along the sweep.
        const c = Math.cos(phi), s = Math.sin(phi);
        const dx = (x - ex) / 2, dy = (y - ey) / 2;
        const xp = c * dx + s * dy, yp = -s * dx + c * dy;
        const lam = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
        if (lam > 1) {
          rx *= Math.sqrt(lam);
          ry *= Math.sqrt(lam);
        }
        const den = rx * rx * yp * yp + ry * ry * xp * xp;
        const f = den === 0 ? 0 : (large !== sweep ? 1 : -1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / den));
        const cxp = (f * rx * yp) / ry, cyp = (-f * ry * xp) / rx;
        const cx = c * cxp - s * cyp + (x + ex) / 2, cy = s * cxp + c * cyp + (y + ey) / 2;
        const ang = (ux: number, uy: number) => Math.atan2(uy, ux);
        const a0 = ang((xp - cxp) / rx, (yp - cyp) / ry);
        let da = ang((-xp - cxp) / rx, (-yp - cyp) / ry) - a0;
        if (sweep && da < 0) da += 2 * Math.PI;
        else if (!sweep && da > 0) da -= 2 * Math.PI;
        const steps = Math.max(4, Math.ceil(Math.abs(da) / (Math.PI / 12)));
        for (let k = 1; k <= steps; k++) {
          const a = a0 + (da * k) / steps;
          grow(cx + rx * Math.cos(a) * c - ry * Math.sin(a) * s, cy + rx * Math.cos(a) * s + ry * Math.sin(a) * c);
        }
      }
      x = ex;
      y = ey;
      px = x;
      py = y;
    } else return null;
  }
  return b.every(Number.isFinite) ? b : null;
}

// ---------------------------------------------------------------------------------------------
// Reading a frame: what it draws, in canvas px
// ---------------------------------------------------------------------------------------------

interface Ctx {
  ctm: Matrix;
  opacity: number;
  fill: string | undefined;
  stroke: string | undefined;
  strokeWidth: number;
  clip: Box | null;
  hidden: boolean;
  filtered: boolean;
}

export interface FrameLayout {
  shapes: Shape[];
  texts: TextLine[];
  /** Spans of the markup holding text, for drawing the frame without it. */
  textSpans: Array<[number, number]>;
}

const straightOf = (m: Matrix) => Math.abs(m[1]) < 1e-4 && Math.abs(m[2]) < 1e-4 && m[0] > 0 && m[3] > 0;

function place(m: Matrix, b: Box): Box {
  const out: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]] as Array<[number, number]>) {
    const X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5];
    if (X < out[0]) out[0] = X;
    if (Y < out[1]) out[1] = Y;
    if (X > out[2]) out[2] = X;
    if (Y > out[3]) out[3] = Y;
  }
  return out;
}

const decode = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(Number.parseInt(n, 16))).replace(/&amp;/g, "&");
const inner = (src: string, n: Node) => src.slice(n.start, n.end).replace(/^<[^>]*>/, "").replace(/<\/[^>]*>\s*$/, "");
const families = new Set<string>();
const familyOf = (v: string | undefined): string => {
  if (!families.size) for (const f of allFaces()) families.add(f.family);
  const first = (v ?? "").split(",")[0]!.trim().replace(/^['"]|['"]$/g, "");
  return families.has(first) ? first : "Inter";
};

/** Plain rectangular clips by id: what $.clip writes. */
function rectClips(src: string): Map<string, { box: Box } | null> {
  const out = new Map<string, { box: Box } | null>();
  for (const m of src.matchAll(/<clipPath\b([^>]*)>([\s\S]*?)<\/clipPath>/g)) {
    const id = /\bid="([^"]+)"/.exec(m[1]!)?.[1];
    if (!id) continue;
    const r = /^\s*<rect\b([^>]*)\/>\s*$/.exec(m[2]!);
    if (!r || /transform=/.test(r[1]!) || /clipPathUnits="objectBoundingBox"/.test(m[1]!)) {
      out.set(id, null);
      continue;
    }
    const g = (k: string) => Number(new RegExp(`\\b${k}="([^"]+)"`).exec(r[1]!)?.[1] ?? 0);
    out.set(id, { box: [g("x"), g("y"), g("x") + g("width"), g("y") + g("height")] });
  }
  return out;
}

const intersect = (a: Box | null, b: Box): Box => (a ? [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])] : b);
const W_ = (b: Box) => b[2] - b[0];
const H_ = (b: Box) => b[3] - b[1];
const cx_ = (b: Box) => (b[0] + b[2]) / 2;
const cy_ = (b: Box) => (b[1] + b[3]) / 2;
const area = (b: Box) => Math.max(0, W_(b)) * Math.max(0, H_(b));
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/** Everything a frame draws that a layout question can be asked of. */
export function readFrame(svg: string, defs = ""): FrameLayout | null {
  const roots = parse(svg);
  if (!roots) return null;
  const shapes: Shape[] = [];
  const texts: TextLine[] = [];
  const textSpans: Array<[number, number]> = [];
  const clips = /<clipPath\b/.test(svg + defs) ? rectClips(defs + svg) : new Map<string, { box: Box } | null>();
  let order = 0, el = 0;

  const walk = (nodes: Node[], ctx: Ctx): void => {
    for (const n of nodes) {
      if (NOT_DRAWN.has(n.name)) continue;
      if (prop(n, "display") === "none" || prop(n, "visibility") === "hidden") continue;
      order++;
      const a = attrsOf(n);
      const own = n.name === "svg" ? nested(a) : ownTransform(n);
      if (!own) continue;
      const ctm = multiply(ctx.ctm, own);
      const opacity = ctx.opacity * Math.max(0, Math.min(1, num(prop(n, "opacity")) ?? 1));
      if (opacity < 0.05) continue;
      let clip = ctx.clip, hidden = ctx.hidden;
      const cp = prop(n, "clip-path");
      if (cp && cp !== "none") {
        const id = /url\(\s*['"]?#([^'")\s]+)/.exec(cp)?.[1];
        const c = id ? clips.get(id) : undefined;
        // $.clip puts the clip on a group with no transform of its own, so the clip's box is in that group's space.
        if (c && straightOf(ctx.ctm)) clip = intersect(clip, place(ctx.ctm, c.box));
        else hidden = true;
      }
      const mask = prop(n, "mask");
      if (mask && mask !== "none") hidden = true;
      const fill = prop(n, "fill") ?? ctx.fill, stroke = prop(n, "stroke") ?? ctx.stroke;
      const sw = num(prop(n, "stroke-width")) ?? ctx.strokeWidth;
      const fl = prop(n, "filter");
      const filtered = ctx.filtered || (!!fl && fl !== "none");
      const next: Ctx = { ctm, opacity, fill, stroke, strokeWidth: sw, clip, hidden, filtered };
      const straight = straightOf(ctm);
      const scale = Math.sqrt(Math.abs(ctm[0] * ctm[3] - ctm[1] * ctm[2]));
      const paint = (v: string | undefined, key: string) => parsePaint(v, (num(prop(n, key)) ?? 1) * opacity);
      const g = (k: string) => num(a.get(k)) ?? 0;
      const add = (kind: Shape["kind"], local: Box, round = 0, f = paint(fill ?? (kind === "line" ? "none" : "#000000"), "fill-opacity")) => {
        const st = paint(stroke, "stroke-opacity");
        if (f.kind === "none" && st.kind === "none") return;
        let box = place(ctm, local), level = straight;
        // A circle turned or scaled evenly is still that circle: its true box, not the box of its turned square.
        if (kind === "circle" && !straight && Math.abs(ctm[0] - ctm[3]) < 1e-3 * scale && Math.abs(ctm[1] + ctm[2]) < 1e-3 * scale) {
          const mx = (local[0] + local[2]) / 2, my = (local[1] + local[3]) / 2, r = ((local[2] - local[0]) / 2) * scale;
          const X = ctm[0] * mx + ctm[2] * my + ctm[4], Y = ctm[1] * mx + ctm[3] * my + ctm[5];
          box = [X - r, Y - r, X + r, Y + r];
          level = true;
        }
        if (!box.every(Number.isFinite)) return;
        if (clip) {
          const c = intersect(clip, box);
          if (c[2] <= c[0] || c[3] <= c[1]) return;
          box[0] = c[0];
          box[1] = c[1];
          box[2] = c[2];
          box[3] = c[3];
        }
        if (shapes.length < 6000) shapes.push({ kind, box, fill: f, stroke: st, opacity, order, round: round * scale, straight: level });
      };
      switch (n.name) {
        case "g":
        case "a":
        case "svg": {
          // An icon as the runtime writes one: translate(x y) scale(size / 24) over a 24-unit drawing.
          const t = a.get("transform");
          const ic = t && n.children.length && n.children.length <= 14 && n.children.every((c) => /^(path|circle|rect|line|polyline|polygon|ellipse)$/.test(c.name)) ? /^translate\(\s*([-\d.]+)[ ,]+([-\d.]+)\s*\)\s*scale\(\s*([\d.]+)\s*\)$/.exec(t.trim()) : null;
          if (ic && n.name === "g" && (a.get("stroke-linecap") === "round" || a.get("fill") !== undefined) && Number(ic[3]) > 0.3) {
            const k = Number(ic[3]), base = multiply(ctx.ctm, [1, 0, 0, 1, Number(ic[1]), Number(ic[2])]);
            const col = paint(a.get("stroke") && a.get("stroke") !== "none" ? a.get("stroke") : a.get("fill"), "fill-opacity");
            const box = place(base, [0, 0, 24 * k, 24 * k]);
            if (col.kind !== "none" && (!clip || (intersect(clip, box)[2] > intersect(clip, box)[0] && intersect(clip, box)[3] > intersect(clip, box)[1]))) shapes.push({ kind: "icon", box, fill: col, stroke: NONE, opacity, order, round: 0, straight: straightOf(base) });
            break;
          }
          walk(n.children, next);
          break;
        }
        case "rect":
          if (a.has("width") && a.has("height")) add("rect", [g("x"), g("y"), g("x") + g("width"), g("y") + g("height")], Math.min(num(a.get("rx")) ?? num(a.get("ry")) ?? 0, g("width") / 2, g("height") / 2));
          break;
        case "circle":
          add("circle", [g("cx") - g("r"), g("cy") - g("r"), g("cx") + g("r"), g("cy") + g("r")], g("r"));
          break;
        case "ellipse":
          add("ellipse", [g("cx") - g("rx"), g("cy") - g("ry"), g("cx") + g("rx"), g("cy") + g("ry")], Math.min(g("rx"), g("ry")));
          break;
        case "line":
          add("line", [Math.min(g("x1"), g("x2")), Math.min(g("y1"), g("y2")), Math.max(g("x1"), g("x2")), Math.max(g("y1"), g("y2"))]);
          break;
        case "polyline":
        case "polygon": {
          const v = (a.get("points") ?? "").match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g)?.map(Number) ?? [];
          if (v.length >= 4) {
            const b: Box = [Infinity, Infinity, -Infinity, -Infinity];
            for (let i = 0; i + 1 < v.length; i += 2) {
              b[0] = Math.min(b[0], v[i]!);
              b[1] = Math.min(b[1], v[i + 1]!);
              b[2] = Math.max(b[2], v[i]!);
              b[3] = Math.max(b[3], v[i + 1]!);
            }
            add("poly", b);
          }
          break;
        }
        case "path": {
          const d = a.get("d");
          const b = d && d.length < 6000 ? pathBox(d) : null;
          if (b) add("path", b);
          break;
        }
        case "image":
          if (a.has("width") && a.has("height")) add("image", [g("x"), g("y"), g("x") + g("width"), g("y") + g("height")], 0, { kind: "other", rgb: [128, 128, 128], a: opacity });
          break;
        case "text": {
          textSpans.push([n.start, n.end]);
          el++;
          const size = num(prop(n, "font-size")) ?? 16;
          const family = familyOf(prop(n, "font-family"));
          const weight = num(prop(n, "font-weight")) ?? 400;
          const italic = prop(n, "font-style") === "italic";
          const ls = num(prop(n, "letter-spacing")) ?? 0;
          const anchor = prop(n, "text-anchor") ?? "start";
          const tf = paint(fill ?? "#000000", "fill-opacity");
          const ts = paint(stroke, "stroke-opacity");
          if (tf.kind === "none" && ts.kind === "none") break;
          // An outline in a colour that stands off the fill, thick enough to see, drawn around the letters.
          const stroked = tf.kind === "solid" && ts.kind === "solid" && ts.a >= 0.6 && sw >= size * 0.035 && contrastRatio(tf.rgb, ts.rgb) >= 2.5;
          // Lines: each tspan with an x starts one (the runtime writes one tspan a line), dy moving the baseline.
          const src = svg;
          let x = g("x"), y = g("y");
          const spans = n.children.filter((c) => c.name === "tspan");
          const rows: Array<{ x: number; y: number; text: string }> = [];
          if (!spans.length) rows.push({ x, y, text: decode(inner(src, n).replace(/<[^>]*>/g, "")) });
          else
            for (const sp of spans) {
              const sa = attrsOf(sp);
              if (sa.has("x")) x = num(sa.get("x")) ?? x;
              if (sa.has("y")) y = num(sa.get("y")) ?? y;
              y += num(sa.get("dy")) ?? 0;
              rows.push({ x, y, text: decode(inner(src, sp).replace(/<[^>]*>/g, "")) });
            }
          for (const row of rows) {
            if (!row.text.trim()) continue;
            const ext = inkExtent(family, weight, italic, size, row.text, ls);
            if (!(ext.width > 0)) continue;
            const x0 = anchor === "middle" ? row.x - ext.width / 2 : anchor === "end" ? row.x - ext.width : row.x;
            const xh = (FACE_METRICS[family]?.[1] ?? 0.546) * size;
            const ink = place(ctm, [x0, row.y - Math.max(ext.above, ext.cap * 0.6), x0 + ext.width, row.y + ext.below]);
            const cap = place(ctm, [x0, row.y - ext.cap, x0 + ext.width, row.y]);
            const mid = place(ctm, [x0, row.y - xh / 2, x0 + ext.width, row.y - xh / 2]);
            // Wholly outside its clip: not on screen (a reel of words behind a window, a line waiting below a mask).
            if (clip && overlap(ink, clip) < area(ink) * 0.06) continue;
            if (texts.length < 1500) texts.push({ text: row.text.trim(), ink, cap, xMid: (mid[1] + mid[3]) / 2, size: size * scale, family, fill: tf.kind === "none" ? ts : tf, opacity, order, straight, el, clip, hidden, outline: tf.kind === "none", stroked, shadow: filtered });
          }
          break;
        }
        default:
          break;
      }
    }
  };
  walk(roots, { ctm: IDENTITY, opacity: 1, fill: undefined, stroke: undefined, strokeWidth: 1, clip: null, hidden: false, filtered: false });
  return { shapes, texts, textSpans };
}

/** A nested <svg x y width height viewBox>: its content scaled into its box (xMidYMid meet). */
function nested(a: Map<string, string>): Matrix | null {
  const x = num(a.get("x")) ?? 0, y = num(a.get("y")) ?? 0;
  const vb = (a.get("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
  const w = num(a.get("width")), h = num(a.get("height"));
  if (vb.length !== 4 || !vb.every(Number.isFinite) || w === null || h === null || !(vb[2]! > 0) || !(vb[3]! > 0)) return a.has("viewBox") ? null : [1, 0, 0, 1, x, y];
  const k = Math.min(w / vb[2]!, h / vb[3]!);
  const extra = a.get("transform") ? parseTransform(a.get("transform")!) : IDENTITY;
  if (!extra) return null;
  return multiply(extra, [k, 0, 0, k, x + (w - vb[2]! * k) / 2 - vb[0]! * k, y + (h - vb[3]! * k) / 2 - vb[1]! * k]);
}

// ---------------------------------------------------------------------------------------------
// The questions
// ---------------------------------------------------------------------------------------------

const holds = (outer: Box, x: number, y: number) => x >= outer[0] && x <= outer[2] && y >= outer[1] && y <= outer[3];
const visible = (p: Paint) => (p.kind === "none" ? 0 : p.a);
const quote = (s: string) => `"${s.length > 34 ? `${s.slice(0, 32)}…` : s}"`;
const px = (n: number) => `${Math.abs(n) < 10 ? Math.round(Math.abs(n) * 10) / 10 : Math.round(Math.abs(n))} px`;
const boxOf = (b: Box) => ({ x: Math.round(b[0]), y: Math.round(b[1]), w: Math.round(W_(b)), h: Math.round(H_(b)) });

export interface AuditOptions {
  /** Canvas size, px. */
  width: number;
  height: number;
  /** Clip seconds of the frame (reported with each finding). */
  at?: number;
  /** The picture behind the text, as drawn without it: RGBA pixels (premultiplied or not, opaque grounds only). */
  ground?: { data: Uint8Array; width: number; height: number };
  /** For a graphic drawn over video: the same picture laid on stand-in footage (a bright one, a dark one). */
  video?: Array<{ name: string; ground: { data: Uint8Array; width: number; height: number } }>;
  /** False when the frame was caught in motion: only what motion cannot explain is reported. */
  still?: boolean;
  /** Codes not to report (an item that runs text off the frame on purpose says so). */
  allow?: readonly string[];
}

/** Ask a read frame every question; findings in the order a viewer would notice them. */
export function auditLayout(lay: FrameLayout, o: AuditOptions): LayoutFinding[] {
  const out: LayoutFinding[] = [];
  const at = o.at ?? 0, still = o.still !== false, short = Math.min(o.width, o.height);
  const allow = new Set(o.allow ?? []);
  const push = (code: LayoutCode, level: LayoutFinding["level"], message: string, box: Box, text?: string, amount?: number) => {
    if (!allow.has(code)) out.push({ code, level, at, message, box: boxOf(box), ...(text ? { text } : {}), ...(amount !== undefined ? { amount: Math.round(amount * 100) / 100 } : {}) });
  };
  // What a later, solid shape lies over is not on screen (a line under a flood of colour, a label under a cover).
  const covers = lay.shapes.filter((s) => s.straight && s.fill.kind !== "none" && visible(s.fill) >= 0.95 && (s.kind === "rect" || s.kind === "circle" || s.kind === "ellipse" || s.kind === "image") && area(s.box) > 900);
  const under = (b: Box, order: number) =>
    covers.some((s) => {
      if (s.order <= order) return false;
      if (s.kind === "circle" || s.kind === "ellipse") {
        const rx = W_(s.box) / 2, ry = H_(s.box) / 2, mx = cx_(s.box), my = cy_(s.box);
        return [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].every(([x, y]) => ((x! - mx) / rx) ** 2 + ((y! - my) / ry) ** 2 <= 1);
      }
      return overlap(s.box, b) >= area(b) * 0.9;
    });
  const texts = lay.texts.filter((t) => t.straight && !t.hidden && t.opacity * visible(t.fill) >= 0.3 && !under(t.cap, t.order));
  // Shapes that can be a ground for text: painted, straight, at least faintly there.
  const grounds = lay.shapes.filter((s) => s.straight && s.kind !== "icon" && s.kind !== "line" && (visible(s.fill) >= 0.05 || visible(s.stroke) >= 0.25) && W_(s.box) > 4 && H_(s.box) > 4);

  // Lines of one <text> stack as a block: a pill with two lines centres the pair.
  const blocks = new Map<number, TextLine[]>();
  for (const t of texts) (blocks.get(t.el) ?? blocks.set(t.el, []).get(t.el)!).push(t);

  for (const lines of blocks.values()) {
    const first = lines[0]!, last = lines[lines.length - 1]!;
    const capH = H_(first.cap);
    const block: Box = [Math.min(...lines.map((l) => l.cap[0])), first.cap[1], Math.max(...lines.map((l) => l.cap[2])), last.cap[3]];
    const mx = cx_(block), my = cy_(block);
    // The tight shape it sits in: the smallest one painted before it that holds it and is not much taller than it.
    let tight: Shape | null = null;
    let card: Shape | null = null;
    for (const s of grounds) {
      // A box, a pill or a disc holds text; a free shape (a country on a map, a ribbon) does not.
      if (s.kind !== "rect" && s.kind !== "circle" && s.kind !== "ellipse") continue;
      if (s.order >= first.order || !holds(s.box, mx, my)) continue;
      const h = H_(s.box), w = W_(s.box);
      // The smallest such shape; of two the same size (a box over its own offset shadow) the one on top.
      if (h >= H_(block) * 1.12 && h <= H_(block) + capH * 4.2 && w >= W_(block) * 0.9 && (!tight || area(s.box) <= area(tight.box) * 1.02)) tight = s;
      if (visible(s.fill) >= 0.5 && s.fill.kind === "solid" && w < o.width * 0.97 && area(s.box) <= area(block) * 40 && (!card || area(s.box) < area(card.box))) card = s;
    }
    if (tight && still) {
      // Something else in the shape under or over the text (a second label, a sub-line of another element) changes what "centred" means.
      const others = texts.filter((t) => t.el !== first.el && holds(tight!.box, cx_(t.cap), cy_(t.cap)));
      const inside = contentOf(tight, lay, texts);
      // Content stacked over or under the text (a picture, a chart) means the text is not meant to sit in the middle.
      const stacked = !!inside && (block[1] - inside[1] > capH * 0.95 || inside[3] - block[3] > capH * 0.95);
      // What is left of the shape where the text is: a bar laid over its top or bottom takes that part away.
      const band: [number, number] = [tight.box[1], tight.box[3]];
      for (const c of grounds) {
        if (c.order <= tight.order || c === tight || visible(c.fill) < 0.6) continue;
        if (Math.min(c.box[2], block[2]) - Math.max(c.box[0], block[0]) < W_(block) * 0.8) continue;
        if (c.box[3] <= block[1] + 1 && c.box[3] > band[0]) band[0] = c.box[3];
        else if (c.box[1] >= block[3] - 1 && c.box[1] < band[1]) band[1] = c.box[1];
      }
      const bandH = band[1] - band[0];
      if (!others.length && !stacked && bandH >= H_(block) * 1.12) {
        const off = my - (band[0] + band[1]) / 2, h = bandH;
        const limit = Math.max(1.5, h * 0.05);
        if (Math.abs(off) > limit) push("text_off_centre", Math.abs(off) > Math.max(3, h * 0.085) ? "warning" : "note", `${quote(first.text)} sits ${px(off)} ${off < 0 ? "high" : "low"} in its ${Math.round(h)} px ${shapeWord(tight)} — centre its capitals with midY($, font, cy) or textMid`, tight.box, first.text, off);
        // A pill that hugs its content: the same room on both sides.
        // A bar filling part of a track (a poll result, a progress fill) is not a pill round its label.
        const fillOf = grounds.some((g) => g !== tight && g.order < tight!.order && Math.abs(g.box[1] - tight!.box[1]) < 2 && Math.abs(g.box[3] - tight!.box[3]) < 2 && W_(g.box) > W_(tight!.box) * 1.15);
        if (inside && !fillOf && W_(tight.box) <= W_(inside) + h * 2.6 && tight.round >= h * 0.25) {
          const left = inside[0] - tight.box[0], right = tight.box[2] - inside[2];
          // (A row whose words start at the left with room to spare on the right is a menu row, not a pill.)
          if (left > 0 && right > 0 && Math.max(left, right) <= h * 1.1 && Math.abs(left - right) > Math.max(3, Math.max(left, right) * 0.3)) push("uneven_padding", "note", `the ${shapeWord(tight)} round ${quote(first.text)} has ${px(left)} on the left and ${px(right)} on the right`, tight.box, first.text, left - right);
        }
      }
    }
    // Text running past the edge of the card it sits on.
    if (card && still) {
      for (const l of lines) {
        const over = Math.max(card.box[0] - l.ink[0], l.ink[2] - card.box[2]);
        if (over > Math.max(2, W_(l.ink) * 0.01) && over < W_(l.ink) * 0.45 && H_(card.box) <= H_(l.cap) * 14 && W_(card.box) > W_(l.ink) * 0.5) {
          push("text_past_edge", "warning", `${quote(l.text)} runs ${px(over)} past the edge of its ${Math.round(W_(card.box))} px ${shapeWord(card)} — make it smaller, wrap it (maxW) or widen the ${shapeWord(card)}`, l.ink, l.text, over);
          break;
        }
      }
    }
  }

  // An icon or a dot beside a line of text: level with it.
  if (still) {
    // A field of same-size dots is a texture, not a row of bullets.
    const sizes = new Map<number, number>();
    for (const s of lay.shapes) if (s.kind === "circle") sizes.set(Math.round(W_(s.box)), (sizes.get(Math.round(W_(s.box))) ?? 0) + 1);
    const marks = lay.shapes.filter((s) => s.straight && s.opacity >= 0.3 && !under(s.box, s.order) && (s.kind === "icon" || (s.kind === "circle" && visible(s.fill) >= 0.5 && (sizes.get(Math.round(W_(s.box))) ?? 0) <= 8)));
    for (const m of marks) {
      const mh = H_(m.box), mcy = cy_(m.box);
      let best: TextLine | null = null, gap = Infinity;
      for (const t of texts) {
        const capH = H_(t.cap);
        if (m.kind === "icon" ? mh < capH * 0.7 || mh > capH * 2.6 : mh < capH * 0.18 || mh > capH * 0.95) continue;
        // Beside it: on its row, and close.
        if (mcy < t.ink[1] - capH * 0.2 || mcy > t.ink[3] + capH * 0.2) continue;
        const d = m.box[2] <= t.cap[0] + 1 ? t.cap[0] - m.box[2] : m.box[0] >= t.cap[2] - 1 ? m.box[0] - t.cap[2] : Infinity;
        if (d < gap && d <= Math.max(t.size * 1.5, mh * 1.2)) {
          gap = d;
          best = t;
        }
      }
      if (!best) continue;
      const capH = H_(best.cap);
      // An icon beside a name with a line under it belongs to the pair: level with the middle of both.
      const side = m.box[2] <= best.cap[0] + 1;
      // Lines that belong with it: ones beside the icon too (a name and its sub-line), and the rest of its paragraph.
      const aligned = (t: TextLine) => Math.abs(t.cap[0] - best!.cap[0]) < best!.size * 0.7 || Math.abs(t.cap[2] - best!.cap[2]) < best!.size * 0.7;
      const mates = m.kind === "icon" ? texts.filter((t) => t !== best && aligned(t) && cy_(t.cap) > m.box[1] - mh * 0.35 && cy_(t.cap) < m.box[3] + mh * 0.35 && Math.abs(cy_(t.cap) - cy_(best!.cap)) < best!.size * 2.6) : [];
      if (m.kind === "icon") {
        let grew = true;
        while (grew) {
          grew = false;
          for (const t of texts) {
            if (t === best || mates.includes(t) || !aligned(t) || Math.abs(t.size - best.size) > best.size * 0.12) continue;
            if ([best, ...mates].some((u) => Math.abs(cy_(t.cap) - cy_(u.cap)) < best!.size * 1.7 && Math.abs(cy_(t.cap) - cy_(u.cap)) > best!.size * 0.5)) {
              mates.push(t);
              grew = true;
            }
          }
        }
      }
      const group = [best, ...mates];
      const top = Math.min(...group.map((t) => t.cap[1])), bottom = Math.max(...group.map((t) => t.cap[3]));
      const capMid = (top + bottom) / 2;
      // A dot may sit on the middle of the capitals or of the lowercase: anywhere between is level.
      const lo = Math.min(capMid, best.xMid), hi = Math.max(capMid, best.xMid);
      const off = m.kind === "icon" ? mcy - capMid : mcy < lo ? mcy - lo : mcy > hi ? mcy - hi : 0;
      const limit = Math.max(2, (bottom - top) * (mates.length ? 0.07 : 0.14));
      if (Math.abs(off) > limit) push("text_off_line", Math.abs(off) > Math.max(3.5, (bottom - top) * (mates.length ? 0.12 : 0.24)) ? "warning" : "note", `the ${m.kind === "icon" ? "icon" : "dot"} beside ${quote(best.text)} sits ${px(off)} ${off < 0 ? "higher" : "lower"} than the text's middle — centre both on one line (midY)`, [Math.min(m.box[0], best.cap[0]), Math.min(m.box[1], best.cap[1]), Math.max(m.box[2], best.cap[2]), Math.max(m.box[3], best.cap[3])], best.text, off);
    }
  }

  // Text drawn over text.
  if (still) {
    const solid = texts.filter((t) => t.opacity * visible(t.fill) >= 0.55);
    const seen = new Set<string>();
    for (let i = 0; i < solid.length; i++) {
      for (let j = i + 1; j < solid.length; j++) {
        const a = solid[i]!, b = solid[j]!;
        if (a.el === b.el) continue;
        // The same words twice a few px apart are a shadow or an outline, not a collision.
        if (a.text === b.text && Math.abs(a.ink[0] - b.ink[0]) < a.size * 0.25 && Math.abs(a.ink[1] - b.ink[1]) < a.size * 0.25) continue;
        const shrink = (t: TextLine): Box => [t.cap[0] + W_(t.cap) * 0.04, t.cap[1] + H_(t.cap) * 0.12, t.cap[2] - W_(t.cap) * 0.04, t.cap[3] - H_(t.cap) * 0.05];
        const ov = overlap(shrink(a), shrink(b));
        if (ov <= Math.min(area(a.cap), area(b.cap)) * 0.12) continue;
        // Type much larger than the other is a backdrop word, drawn behind on purpose.
        if (a.size > b.size * 3 || b.size > a.size * 3) continue;
        // One of them is behind something solid there (a ticker running under its label): nothing collides on screen.
        const lower = Math.min(a.order, b.order), upper = Math.max(a.order, b.order);
        const zone: Box = [Math.max(a.cap[0], b.cap[0]), Math.max(a.cap[1], b.cap[1]), Math.min(a.cap[2], b.cap[2]), Math.min(a.cap[3], b.cap[3])];
        if (lay.shapes.some((sh) => sh.order > lower && sh.order < upper && visible(sh.fill) >= 0.85 && overlap(sh.box, zone) >= area(zone) * 0.6)) continue;
        if ((a.clip && overlap(a.clip, zone) < area(zone) * 0.5) || (b.clip && overlap(b.clip, zone) < area(zone) * 0.5)) continue;
        const key = [a.el, b.el].join("|");
        if (seen.has(key)) continue;
        seen.add(key);
        push("text_overlap", "warning", `${quote(a.text)} and ${quote(b.text)} are drawn over each other`, [Math.min(a.ink[0], b.ink[0]), Math.min(a.ink[1], b.ink[1]), Math.max(a.ink[2], b.ink[2]), Math.max(a.ink[3], b.ink[3])], a.text, 0);
      }
    }
  }

  let small = 0, smallest: TextLine | null = null;
  const bare: Array<{ t: TextLine; ratio: number; on: string[]; held: boolean }> = [];
  for (const t of texts) {
    // Off the canvas, or cut by its clip: only when most of it is meant to be seen.
    const frame: Box = [0, 0, o.width, o.height];
    const inside = overlap(t.ink, frame) / Math.max(1, area(t.ink));
    const over = Math.max(-t.ink[0], t.ink[2] - o.width, -t.ink[1], t.ink[3] - o.height);
    if (still && over > o.width * 0.01 && inside > 0.45 && !t.clip) push("text_off_frame", "warning", `${quote(t.text)} runs ${px(over)} off the frame — make it smaller, wrap it with maxW, or move it in`, t.ink, t.text, over);
    if (still && t.clip) {
      const cut = Math.max(t.clip[0] - t.ink[0], t.ink[2] - t.clip[2], t.clip[1] - t.cap[1], t.cap[3] - t.clip[3]);
      const kept = overlap(t.ink, t.clip) / Math.max(1, area(t.ink));
      // The same words drawn again in the same place carry the part this clip leaves out (two-tone type).
      const twin = lay.texts.some((u) => u !== t && u.text === t.text && Math.abs(u.ink[0] - t.ink[0]) < 2 && Math.abs(u.ink[1] - t.ink[1]) < 2);
      if (cut > Math.max(2, t.size * 0.06) && kept > 0.5 && !twin) push("text_clipped", "warning", `${quote(t.text)} is cut off by ${px(cut)} where its clip ends`, t.ink, t.text, cut);
    }
    // Something solid drawn after it over part of it (a sticker on a headline): letters are missing.
    if (still && !t.outline) {
      const later = covers.filter((s) => s.order > t.order && overlap(s.box, t.cap) > 0);
      if (later.length) {
        const w = W_(t.cap), h = H_(t.cap);
        const nx = Math.max(8, Math.min(160, Math.ceil(w / Math.max(2, t.size * 0.05)))), rows = [0.07, 0.21, 0.36, 0.5, 0.64, 0.79, 0.93];
        let hit = 0, widest = 0;
        const run = new Array<number>(rows.length).fill(0);
        for (let i = 0; i < nx; i++) {
          const x = t.cap[0] + ((i + 0.5) / nx) * w;
          rows.forEach((fy, r) => {
            const y = t.cap[1] + fy * h;
            if (later.some((s) => (s.kind === "circle" || s.kind === "ellipse" ? ((x - cx_(s.box)) / (W_(s.box) / 2)) ** 2 + ((y - cy_(s.box)) / (H_(s.box) / 2)) ** 2 <= 1 : x >= s.box[0] && x <= s.box[2] && y >= s.box[1] && y <= s.box[3]))) {
              hit++;
              run[r] = run[r]! + w / nx;
              widest = Math.max(widest, run[r]!);
            }
          });
        }
        const share = hit / (nx * rows.length);
        // More than a corner of one letter (a sticker may kiss the last one), and not the whole line (that is text put away).
        if (share * w * h >= t.size * h * 0.07 && widest >= t.size * 0.2 && share < 0.9) push("text_covered", "warning", `${quote(t.text)} is partly hidden: a shape drawn after it covers ${px(widest)} of it — move the shape off the letters, or draw the text after it`, t.ink, t.text, widest);
      }
    }
    if (t.size < short * 0.0222) {
      small++;
      if (!smallest || t.size < smallest.size) smallest = t;
    }
    // Over video with nothing of its own behind it: the footage decides whether it reads.
    // Measured where the text shows: the part its clip lets through.
    const seen: Box = t.clip ? intersect(t.clip, t.cap) : t.cap;
    // The same words drawn again on top, a few px away, make this an under-layer (the side of an extrusion, a
    // stacked shadow): the copy on top is what is read.
    const layer = lay.texts.some((u) => u !== t && u.order > t.order && u.text === t.text && Math.abs(u.ink[0] - t.ink[0]) < t.size * 0.3 && Math.abs(u.ink[1] - t.ink[1]) < t.size * 0.3);
    if (o.video && o.ground && t.fill.kind === "solid" && !t.outline && !t.stroked && !layer && still && !groundUnder(o.ground, seen, o.width, o.height)) {
      const large = t.size >= short * 0.037, need = large ? 2 : 2.8;
      const lost = o.video
        .map((v) => {
          const bg = groundUnder(v.ground, seen, o.width, o.height);
          if (!bg) return null;
          const alpha = Math.min(1, t.fill.a * t.opacity);
          const fg: [number, number, number] = [0, 1, 2].map((k) => t.fill.rgb[k]! * alpha + bg[k]! * (1 - alpha)) as [number, number, number];
          return { name: v.name, ratio: contrastRatio(fg, bg) };
        })
        .filter((v): v is { name: string; ratio: number } => !!v && v.ratio < need);
      if (lost.length) {
        const worst = lost.reduce((a, b) => (a.ratio < b.ratio ? a : b));
        // Type that reads on dark footage and has a shadow under it (its own, or a blurred copy of the words drawn
        // behind) keeps an edge on bright footage; dark type has nothing to lean on.
        const copy = lay.texts.some((u) => u !== t && u.shadow && u.order < t.order && u.text === t.text && Math.abs(u.ink[0] - t.ink[0]) < t.size * 0.3 && Math.abs(u.ink[1] - t.ink[1]) < t.size * 0.3);
        const held = (t.shadow || copy) && lost.every((v) => v.name === "bright footage");
        bare.push({ t, ratio: worst.ratio, on: lost.map((v) => v.name), held });
      }
    }
    // Contrast against what is really behind it.
    if (o.ground && t.fill.kind === "solid" && !t.outline && still) {
      const bg = groundUnder(o.ground, seen, o.width, o.height);
      if (bg) {
        const alpha = Math.min(1, t.fill.a);
        const fg: [number, number, number] = [0, 1, 2].map((k) => t.fill.rgb[k]! * alpha + bg[k]! * (1 - alpha)) as [number, number, number];
        const ratio = contrastRatio(fg, bg);
        const large = t.size >= short * 0.037;
        if (ratio < 2 || (!large && ratio < 2.8)) push("low_contrast", "warning", `${quote(t.text)} is hard to read: contrast ${ratio.toFixed(1)}:1 against what is behind it (${large ? "3" : "4.5"}:1 reads) — use $.c.fg, $.on(fill) or a darker ground`, t.ink, t.text, ratio);
        else if (ratio < (large ? 3 : 4.5)) push("low_contrast", "note", `${quote(t.text)} has contrast ${ratio.toFixed(1)}:1 against what is behind it (${large ? "3" : "4.5"}:1 reads easily)`, t.ink, t.text, ratio);
      }
    }
  }
  // One finding for the words nothing holds, one for those only a shadow holds: a caption is many words.
  for (const held of [false, true]) {
    const list = bare.filter((b) => b.held === held);
    if (!list.length) continue;
    const worst = list.reduce((a, b) => (a.ratio < b.ratio ? a : b));
    const on = [...new Set(list.flatMap((b) => b.on))].join(" and ");
    const what = list.length > 1 ? `${list.length} pieces of text sit straight on the video and are lost on ${on} (the weakest, ${quote(worst.t.text)}, is ${worst.ratio.toFixed(1)}:1)` : `${quote(worst.t.text)} sits straight on the video and is lost on ${on} (${worst.ratio.toFixed(1)}:1)`;
    push("bare_on_video", held ? "note" : "warning", held ? `${what}: only a shadow holds ${list.length > 1 ? "them" : "it"} there — a plate or an outline reads on any footage` : `${what} — give ${list.length > 1 ? "them" : "it"} a plate, an outline or a shadow; on dark footage use videoColors($) for the colours`, worst.t.ink, worst.t.text, worst.ratio);
  }
  if (small && smallest) push("text_small", "note", `${small} line${small > 1 ? "s" : ""} of text ${small > 1 ? "are" : "is"} under ${Math.round(short * 0.0222)} px (the smallest, ${quote(smallest.text)}, is ${Math.round(smallest.size)} px): too small to read on a phone`, smallest.ink, smallest.text);
  const rank: Record<LayoutCode, number> = { text_off_frame: 0, text_clipped: 1, text_overlap: 2, text_covered: 3, text_past_edge: 4, text_off_centre: 5, text_off_line: 6, low_contrast: 7, bare_on_video: 8, uneven_padding: 9, text_small: 10 };
  return out.sort((a, b) => Number(a.level === "note") - Number(b.level === "note") || rank[a.code] - rank[b.code]);
}

const shapeWord = (s: Shape) => (s.kind === "circle" || s.kind === "ellipse" ? "circle" : s.round >= H_(s.box) * 0.42 ? "pill" : H_(s.box) <= 140 && W_(s.box) <= 900 ? "box" : "card");

/** The box of everything drawn on a shape after it: its texts, icons and small marks. Null when nothing is. */
function contentOf(s: Shape, lay: FrameLayout, texts: TextLine[]): Box | null {
  let b: Box | null = null;
  const add = (o: Box) => {
    b = b ? [Math.min(b[0], o[0]), Math.min(b[1], o[1]), Math.max(b[2], o[2]), Math.max(b[3], o[3])] : [...o];
  };
  for (const t of texts) if (t.order > s.order && holds(s.box, cx_(t.cap), cy_(t.cap))) add(t.ink);
  for (const o of lay.shapes) {
    if (o.order <= s.order || o === s || !holds(s.box, cx_(o.box), cy_(o.box))) continue;
    // A sheen or a pressed shade laid over the whole shape is not content.
    if (W_(o.box) > W_(s.box) * 0.8 || H_(o.box) > H_(s.box) * 0.98) continue;
    if (o.kind === "icon" || visible(o.fill) >= 0.4 || visible(o.stroke) >= 0.4) add(o.box);
  }
  return b;
}

/** The middle colour of the picture under a box (the median of each channel), null when it is see-through there. */
function groundUnder(g: { data: Uint8Array; width: number; height: number }, b: Box, W: number, H: number): [number, number, number] | null {
  const kx = g.width / W, ky = g.height / H;
  const x0 = Math.max(0, Math.floor(b[0] * kx)), x1 = Math.min(g.width, Math.ceil(b[2] * kx)), y0 = Math.max(0, Math.floor(b[1] * ky)), y1 = Math.min(g.height, Math.ceil(b[3] * ky));
  if (x1 <= x0 || y1 <= y0) return null;
  const r: number[] = [], gr: number[] = [], bl: number[] = [];
  let clear = 0, n = 0;
  const step = Math.max(1, Math.floor(((x1 - x0) * (y1 - y0)) / 900) ** 0.5 | 0) || 1;
  for (let y = y0; y < y1; y += step)
    for (let x = x0; x < x1; x += step) {
      const i = (y * g.width + x) * 4, a = g.data[i + 3]!;
      n++;
      if (a < 200) {
        clear++;
        continue;
      }
      r.push(g.data[i]!);
      gr.push(g.data[i + 1]!);
      bl.push(g.data[i + 2]!);
    }
  if (!r.length || clear > n * 0.4) return null;
  const mid = (v: number[]) => v.sort((p, q) => p - q)[Math.floor(v.length / 2)]!;
  return [mid(r), mid(gr), mid(bl)];
}

// ---------------------------------------------------------------------------------------------
// Auditing a program's frames
// ---------------------------------------------------------------------------------------------

/** A frame's markup with its text cut out: the picture the text sits on. */
export function withoutText(svg: string, spans: Array<[number, number]>): string {
  if (!spans.length) return svg;
  let out = "", at = 0;
  for (const [s, e] of [...spans].sort((a, b) => a[0] - b[0])) {
    if (s < at) continue;
    out += svg.slice(at, s);
    at = e;
  }
  return out + svg.slice(at);
}

export interface FrameSource {
  program: TitleProgram;
  duration: number;
  /** The program's frame at t. */
  frame: (t: number) => ProgramFrame;
  /** A frame as an SVG document at a width (the caller's frameDocument). */
  document: (frame: Pick<ProgramFrame, "svg" | "defs">, width: number, height: number) => string;
}

/**
 * Audit a program at a few moments across its time. A finding counts when the picture was holding still there
 * (the frame a moment later is the same), or when it shows again, by the same amount, at another moment — a
 * label that is 4 px high in a pill that floats is still 4 px high; a part caught in mid-flight is not a mistake
 * and is seen only once. Contrast is measured on the frame drawn without its text.
 */
export function auditProgram(src: FrameSource, opts: { frames?: number; allow?: readonly string[]; contrast?: boolean; video?: boolean } = {}): { findings: LayoutFinding[]; times: number[] } {
  const d = src.duration, W = src.program.width, H = src.program.height;
  const want = Math.max(2, opts.frames ?? 3);
  const picked: Array<{ t: number; f: ProgramFrame; still: boolean }> = [];
  const seen = new Set<string>();
  // Footage playing behind still text leaves the frame still: its source time is not what moves on the page.
  const calm = (svg: string) => (svg.includes("data-volito-t") ? svg.replace(/ data-volito-t="[^"]*"/g, "") : svg);
  // Late first: what a viewer is left looking at matters most (just before an exit would start).
  for (const t0 of [d - 0.7, d * 0.72, d * 0.55, d * 0.4, d * 0.28]) {
    if (picked.length >= want) break;
    const t = Math.max(0, Math.min(d - 0.05, t0));
    const f = src.frame(t);
    if (!f.svg.replace(/\s+/g, "") || seen.has(calm(f.svg))) continue;
    seen.add(calm(f.svg));
    picked.push({ t, f, still: calm(src.frame(Math.min(d, t + 0.045)).svg) === calm(f.svg) });
  }
  const per: LayoutFinding[][] = [];
  for (const p of picked) {
    const lay = readFrame(p.f.svg, p.f.defs);
    if (!lay || !lay.texts.length) {
      per.push([]);
      continue;
    }
    let ground: AuditOptions["ground"];
    if (opts.contrast !== false) {
      try {
        const gw = 480, gh = Math.max(2, Math.round((gw * H) / W));
        const doc = src.document({ svg: withoutText(p.f.svg, lay.textSpans), defs: p.f.defs }, gw, gh);
        const img = new Resvg(doc, { font: { fontFiles: fontFilesForDocument(doc), loadSystemFonts: false }, fitTo: { mode: "width", value: gw } }).render();
        ground = { data: img.pixels, width: img.width, height: img.height };
      } catch {
        ground = undefined;
      }
    }
    // An overlay is seen on footage nobody here knows: lay it on a bright frame and a dark one.
    const video = opts.video && ground ? STAND_INS.map((v) => ({ name: v.name, ground: laidOn(ground!, v.rgb) })) : undefined;
    per.push(auditLayout(lay, { width: W, height: H, at: Math.round(p.t * 100) / 100, ground, video, allow: opts.allow }));
  }
  const same = (a: LayoutFinding, b: LayoutFinding) => a.code === b.code && a.text === b.text && Math.abs((a.amount ?? 0) - (b.amount ?? 0)) <= (a.code === "low_contrast" ? 0.4 : 1.2);
  const findings: LayoutFinding[] = [];
  per.forEach((list, i) => {
    for (const f of list) {
      if (findings.some((g) => same(f, g))) continue;
      // Seen while the picture held still, or on the last frame looked at and again on another: something that stays.
      // (Two early frames agreeing is a state the graphic passes through, like a line still being typed.)
      const late = per[0]!.some((g) => same(f, g));
      const again = per.some((other, j) => j !== i && other.some((g) => same(f, g)));
      if (picked[i]!.still || (late && again)) findings.push(f);
    }
  });
  return { findings, times: picked.map((p) => Math.round(p.t * 100) / 100) };
}

/** Footage an overlay must read on: a bright frame (sky, a white wall) and a dark one (night, a studio). */
const STAND_INS: Array<{ name: string; rgb: [number, number, number] }> = [
  { name: "bright footage", rgb: [226, 224, 218] },
  { name: "dark footage", rgb: [30, 32, 38] },
];

/** A picture with see-through parts laid on a colour (pixels premultiplied, as the renderer gives them). */
function laidOn(g: { data: Uint8Array; width: number; height: number }, rgb: [number, number, number]): { data: Uint8Array; width: number; height: number } {
  const out = new Uint8Array(g.data.length);
  for (let i = 0; i < g.data.length; i += 4) {
    const k = 1 - g.data[i + 3]! / 255;
    out[i] = Math.min(255, g.data[i]! + rgb[0] * k);
    out[i + 1] = Math.min(255, g.data[i + 1]! + rgb[1] * k);
    out[i + 2] = Math.min(255, g.data[i + 2]! + rgb[2] * k);
    out[i + 3] = 255;
  }
  return out.length ? { data: out, width: g.width, height: g.height } : g;
}

/** Findings as lines for a terminal or an agent. */
export function describeFindings(list: LayoutFinding[], indent = "    "): string {
  return list.map((f) => `${indent}${f.level === "warning" ? "layout" : "layout note"} [${f.code}] at ${f.at.toFixed(2)} s: ${f.message}`).join("\n");
}
