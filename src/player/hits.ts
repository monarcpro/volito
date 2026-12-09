/**
 * An inert copy of a frame's markup, for finding what is drawn where. The program's markup is never put in the
 * page as it is (the canvas draws it as an image, where nothing in it runs): this copy keeps only shapes, text,
 * groups, clips and the paint they refer to, with their geometry, and drops everything that could run, load or
 * reach outside the frame (scripts, handlers, styles, links, images, foreign objects, filters).
 */
const SVG_NS = "http://www.w3.org/2000/svg";

/** Elements kept (some under another name: a picture is hit as its box). */
const KEEP: Record<string, string> = {
  g: "g", defs: "defs", symbol: "symbol", use: "use", rect: "rect", circle: "circle", ellipse: "ellipse", line: "line",
  polyline: "polyline", polygon: "polygon", path: "path", text: "text", tspan: "tspan", textPath: "textPath",
  clipPath: "clipPath", linearGradient: "linearGradient", radialGradient: "radialGradient", stop: "stop", pattern: "pattern",
  a: "g", switch: "g", image: "rect", svg: "svg",
};

/** The elements whose link is kept (to something inside the frame only). */
const LINKS = new Set(["use", "textPath", "linearGradient", "radialGradient", "pattern"]);

/** The properties kept from a style attribute: those that change where a shape is or whether it is painted. */
const STYLE_PROPS = new Set(["font-family", "font-size", "font-weight", "font-style", "font-variant", "letter-spacing", "word-spacing", "text-anchor", "dominant-baseline", "opacity", "visibility", "display", "fill", "stroke", "stroke-width", "transform", "transform-origin", "transform-box", "clip-path"]);

/** Attributes kept: geometry, what makes a shape painted or not, and the part names. */
const ATTRS = new Set([
  "x", "y", "width", "height", "rx", "ry", "cx", "cy", "r", "x1", "y1", "x2", "y2", "points", "d", "transform",
  "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "fill-rule", "clip-rule",
  "opacity", "visibility", "display", "clip-path", "clipPathUnits", "viewBox", "preserveAspectRatio", "id",
  "font-family", "font-size", "font-weight", "font-style", "font-variant", "letter-spacing", "word-spacing", "text-anchor",
  "dominant-baseline", "alignment-baseline", "baseline-shift", "dx", "dy", "rotate", "textLength", "lengthAdjust",
  "startOffset", "method", "spacing", "side", "xml:space", "gradientUnits", "gradientTransform", "spreadMethod", "offset",
  "stop-color", "stop-opacity", "fx", "fy", "fr", "patternUnits", "patternContentUnits", "patternTransform",
  "data-part", "href", "xlink:href", "style",
]);

const LOCAL_REF = /^#[^\s"'()]*$/;

/** A presentation value that names a paint or clip must stay inside the frame: url(#id), never a file or a site. */
function safeValue(name: string, value: string): string | null {
  if (name === "href" || name === "xlink:href") return LOCAL_REF.test(value.trim()) ? value.trim() : null;
  if (/url\s*\(/i.test(value)) {
    const refs = value.match(/url\s*\(([^)]*)\)/gi) ?? [];
    for (const r of refs) if (!/^url\s*\(\s*["']?#[^"'()\s]*["']?\s*\)$/i.test(r)) return null;
  }
  return value;
}

/** A style attribute cut down to the properties in STYLE_PROPS, each with a safe value; null when none is left. */
function safeStyle(style: string): string | null {
  if (/[\\@]|expression\s*\(/i.test(style)) return null;
  const kept: string[] = [];
  for (const decl of style.split(";")) {
    const i = decl.indexOf(":");
    if (i < 0) continue;
    const prop = decl.slice(0, i).trim().toLowerCase();
    const value = decl.slice(i + 1).trim();
    if (!STYLE_PROPS.has(prop) || !value || /image-set|image\(/i.test(value)) continue;
    const v = safeValue(prop, value);
    if (v !== null) kept.push(`${prop}:${v}`);
  }
  return kept.length ? kept.join(";") : null;
}

/** A family stack with the private name of each family the frame brought put first ("'__volito_Inter', Inter, sans-serif"). */
function aliasStack(value: string, alias: ((family: string) => string | null) | undefined): string {
  if (!alias) return value;
  const out: string[] = [];
  for (const part of value.split(",").map((x) => x.trim()).filter(Boolean)) {
    const a = alias(part.replace(/^["']|["']$/g, ""));
    if (a) out.push(`'${a}'`);
    out.push(part);
  }
  return out.join(", ");
}

function copy(from: Element, doc: Document, alias?: (family: string) => string | null): Element | null {
  const tag = KEEP[from.localName];
  if (!tag) return null;
  const el = doc.createElementNS(SVG_NS, tag);
  for (const a of Array.from(from.attributes)) {
    const name = a.name;
    if (!ATTRS.has(name)) continue;
    // A picture's link goes (it is hit as the box it fills); a use or a gradient may point inside the frame only.
    if ((name === "href" || name === "xlink:href") && !LINKS.has(from.localName)) continue;
    let v = name === "style" ? safeStyle(a.value) : safeValue(name, a.value);
    if (v === null) continue;
    if (name === "font-family") v = aliasStack(v, alias);
    else if (name === "style" && alias) v = v.replace(/font-family:([^;]*)/g, (_, stack: string) => `font-family:${aliasStack(stack, alias)}`);
    if (name === "xlink:href") el.setAttribute("href", v);
    else el.setAttribute(name, v);
  }
  if (from.localName === "image") {
    el.setAttribute("fill", "#000");
    el.removeAttribute("style");
  }
  for (const child of Array.from(from.childNodes)) {
    if (child.nodeType === 3) {
      if (tag === "text" || tag === "tspan" || tag === "textPath") el.appendChild(doc.createTextNode(child.nodeValue ?? ""));
      continue;
    }
    if (child.nodeType !== 1) continue;
    const c = copy(child as Element, doc, alias);
    if (c) el.appendChild(c);
  }
  return el;
}

/**
 * The frame as an inert <svg> for hit-testing (width × height is the graphic's own size), or null when the markup
 * does not parse. Built in `doc` (the page's document) from a parse that never runs anything.
 */
export function inertFrame(svg: string, defs: string, width: number, height: number, doc: Document, alias?: (family: string) => string | null): SVGSVGElement | null {
  if (typeof DOMParser === "undefined") return null;
  const parsed = new DOMParser().parseFromString(`<svg xmlns="${SVG_NS}" xmlns:xlink="http://www.w3.org/1999/xlink"><defs>${defs}</defs>${svg}</svg>`, "image/svg+xml");
  const root = parsed.documentElement;
  if (!root || root.localName !== "svg" || parsed.getElementsByTagName("parsererror").length) return null;
  const out = doc.createElementNS(SVG_NS, "svg") as SVGSVGElement;
  out.setAttribute("viewBox", `0 0 ${width} ${height}`);
  out.setAttribute("preserveAspectRatio", "none");
  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType !== 1) continue;
    const c = copy(child as Element, doc, alias);
    if (c) out.appendChild(c);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// The frame's faces, for the copy's text
// ---------------------------------------------------------------------------------------------

/** One face a frame's text is set in (the player's font payload). */
export interface HitFont {
  family: string;
  weight: number | string;
  italic?: boolean;
  range?: string;
  url: string;
}

/** The private name a face is registered under: a page's own fonts never share it. */
export const hitFontName = (family: string) => `__volito_${family.replace(/[^A-Za-z0-9 _-]/g, "")}`;

const registered = new Map<string, FontFace>();

/**
 * Make the frame's faces available to the copy's text under private names, so a word is found where it is drawn.
 * (A shadow root ignores @font-face; faces added to document.fonts reach it.) Resolves true once faces it had not
 * loaded before are ready, false when there were none or the browser cannot.
 */
export function hitFonts(fonts: readonly HitFont[], doc: Document): Promise<boolean> {
  const set = (doc as Document & { fonts?: FontFaceSet }).fonts;
  if (!set || typeof FontFace === "undefined") return Promise.resolve(false);
  const waits: Array<Promise<unknown>> = [];
  for (const f of fonts) {
    const key = `${f.family}|${f.weight}|${f.italic ? 1 : 0}|${f.range ?? ""}`;
    const had = registered.get(key);
    if (had) {
      if (had.status === "loading" || had.status === "unloaded") waits.push(had.loaded.catch(() => null));
      continue;
    }
    let face: FontFace;
    try {
      face = new FontFace(hitFontName(f.family), `url(${f.url})`, { weight: String(f.weight), style: f.italic ? "italic" : "normal", ...(f.range ? { unicodeRange: f.range } : {}) });
    } catch {
      continue;
    }
    registered.set(key, face);
    set.add(face);
    waits.push(face.load().catch(() => null));
  }
  return waits.length ? Promise.all(waits).then(() => true) : Promise.resolve(false);
}

/** Whether an element of the copy is drawn invisibly (opacity 0, hidden, not displayed), up to `root`. */
export function hiddenIn(el: Element, root: Element): boolean {
  for (let e: Element | null = el; e && e !== root; e = e.parentElement) {
    const op = e.getAttribute("opacity");
    if (op !== null && Number(op) <= 0.002) return true;
    if (e.getAttribute("visibility") === "hidden" || e.getAttribute("display") === "none") return true;
  }
  return false;
}
