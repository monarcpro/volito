/**
 * Packs and items: the library format. A pack is a folder of items that share a look and a
 * helper file; an item is one motion graphic — `item.json` (what it is, the props it takes,
 * how long it runs, the aspects it fits) and `frame.js` (a `function frame(t, $)` program that
 * reads its props as `$.data`). Nothing here touches the filesystem or the DOM, so the CLI,
 * the MCP server and the browser player all build programs the same way.
 */
import {
  type BrandStyle,
  type GraphicWord,
  type ProgramStyle,
  type TitleProgram,
  ALL_STYLES,
  BUILTIN_STYLES,
  DEFAULT_STYLE,
  PROGRAM_LIMITS,
  findStyle,
  normalizeProgram,
  normalizeProgramCode,
  normalizeProgramStyle,
  parseDesignMd,
  programProblems,
  programStyleOf,
  stylePalette,
} from "./engine.js";
import { type GlyphTable, GLYPH_CHARS, glyphLibrary, glyphsFor } from "./glyphs.js";
import { type MotionInput, MOTION_KIT_CODE, normalizeMotion } from "./kit.js";
import { type StateDef, parseStates, parseTriggers, resolveState } from "./player/states.js";
import { MOTION_3D_CODE } from "./three.js";
import { type MediaInfo, MEDIA_LIMIT, mediaData } from "./media.js";

export const MOTION_FORMAT = 1;

export const CATEGORIES = ["lower-third", "title", "cta", "stat", "list", "quote", "end-card", "callout", "social", "chart", "logo", "transition", "banner", "timer", "text", "captions", "scene"] as const;
export type Category = (typeof CATEGORIES)[number];

/** overlay: transparent, sits over footage · full: draws its own ground (a card, a scene). */
export type Placement = "overlay" | "full";

export const ASPECTS = { "16:9": [1920, 1080], "9:16": [1080, 1920], "1:1": [1080, 1080], "4:5": [1080, 1350] } as const;
export type Aspect = keyof typeof ASPECTS;
export const ASPECT_NAMES = Object.keys(ASPECTS) as Aspect[];

export type PropType = "text" | "longtext" | "number" | "boolean" | "choice" | "color" | "list" | "image" | "icon";

/** One field of a list prop's rows ({ label: "text", value: "number" }). */
export type ListField = "text" | "number";

export interface PropSpec {
  type: PropType;
  label?: string;
  description?: string;
  default?: unknown;
  /** choice: the values allowed. */
  options?: string[];
  /** number: bounds and step. */
  min?: number;
  max?: number;
  step?: number;
  /** text / longtext: the most characters that still fit the design. */
  maxLength?: number;
  /** list: rows are text (the default) or objects with these fields. */
  of?: ListField | Record<string, ListField>;
  minItems?: number;
  maxItems?: number;
  /** Shown only when another prop has a value ({ prop: "side", is: ["left"] }). */
  when?: { prop: string; is: unknown[] };
}

export interface ItemManifest {
  /** Unique in its pack: lowercase words joined by hyphens ("lower-third"). */
  id: string;
  name: string;
  description: string;
  category: Category;
  tags?: string[];
  placement: Placement;
  /** Seconds. */
  duration: { default: number; min?: number; max?: number };
  /** The aspects the design is laid out for; all four when omitted. */
  aspects?: Aspect[];
  props: Record<string, PropSpec>;
  /** Named moments the code reads with $.beat(name): seconds from the start, or from the end when negative. */
  beats?: Record<string, number>;
  /** Faces the code names besides the brand style's (Family:weight, "i" for italic). */
  fonts?: string[];
  /** The style it is shown in when none is asked for. */
  style?: string;
  /** The picture stops changing after this many seconds before the end (renders hold the last frame). */
  holdFromEnd?: number;
  /**
   * An editor can use it as the look of a caption track: it draws the words it is given one cue at a time (the
   * `cues` build option), fits any cue, and draws a frame within the caption speed budget (CAPTION_FRAME_MS).
   */
  captionLook?: boolean;
  /** The parts a creator can animate on their own (name → what it is): the names motion overrides use. */
  parts?: Record<string, string>;
  /** Libraries the code uses besides the motion kit: "3d" (scene3d), "world" (country shapes), "regions" (the states and regions of the United States, Spain and India). */
  libs?: LibraryName[];
  /** Faces whose glyphs 3D text is built from: brand roles ("display") or specs ("Anton:400"). Default: display. */
  faces3d?: string[];
  /**
   * Interactive states for <volito-player>: named stretches of the timeline (beat names or seconds), each
   * played once, looped or held — { "idle": { "from": "idle", "to": "hover", "play": "loop" }, … }.
   */
  states?: Record<string, StateDef>;
  /** The page events that switch states by default: "pointerenter(idle): hover; click: press". */
  on?: string;
  /**
   * What the layout audit should not report for this item, because it is the design: a ticker that runs text off
   * the frame allows "text_off_frame", a stack of words that overlap allows "text_overlap" (codes in layout.ts).
   */
  audit?: { allow?: string[] };
}

export interface PackManifest {
  format: number;
  /** Lowercase words joined by hyphens ("essentials"). */
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  license: string;
  homepage?: string;
  /** The default brand style of the pack's items. */
  style?: string;
  /** Item ids, in the order a gallery shows them. */
  items: string[];
  /** A file of helpers prepended to every item's code. */
  shared?: string;
}

/** An item ready to build: its manifest, the pack it belongs to and its own code. */
export interface MotionItem extends ItemManifest {
  pack: string;
  /** "essentials/lower-third". */
  ref: string;
  /** The pack's helpers and the item's frame.js. The kit and libraries are added when it is built. */
  code: string;
  libs: LibraryName[];
}

export interface MotionPack extends PackManifest {
  entries: MotionItem[];
}

export class MotionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MotionError";
  }
}

const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

/** Problems with an item manifest (empty when it is usable). */
export function manifestProblems(m: Partial<ItemManifest>): string[] {
  const out: string[] = [];
  if (!m.id || !SLUG.test(m.id)) out.push(`id "${m.id ?? ""}" must be lowercase words joined by hyphens`);
  if (!m.name?.trim()) out.push("name is missing");
  if (!m.description?.trim()) out.push("description is missing");
  if (!m.category || !(CATEGORIES as readonly string[]).includes(m.category)) out.push(`category must be one of ${CATEGORIES.join(", ")}`);
  if (m.placement !== "overlay" && m.placement !== "full") out.push('placement must be "overlay" or "full"');
  const d = m.duration;
  if (!d || !(d.default > 0)) out.push("duration.default must be a positive number of seconds");
  else if ((d.min !== undefined && d.min > d.default) || (d.max !== undefined && d.max < d.default)) out.push("duration.default must sit between duration.min and duration.max");
  for (const a of m.aspects ?? []) if (!(a in ASPECTS)) out.push(`aspect "${a}" is not one of ${ASPECT_NAMES.join(", ")}`);
  for (const l of m.libs ?? []) if (!(LIBRARY_NAMES as readonly string[]).includes(l)) out.push(`library "${l}" is not one of ${LIBRARY_NAMES.join(", ")}`);
  for (const [name, p] of Object.entries(m.props ?? {})) {
    if (!/^[a-zA-Z][a-zA-Z0-9]{0,31}$/.test(name)) out.push(`prop "${name}" must be a camelCase name`);
    if (!["text", "longtext", "number", "boolean", "choice", "color", "list", "image", "icon"].includes(p?.type)) out.push(`prop "${name}" has an unknown type`);
    if (p?.type === "choice" && !p.options?.length) out.push(`prop "${name}" is a choice with no options`);
    if (p?.when && !(p.when.prop in (m.props ?? {}))) out.push(`prop "${name}" depends on an unknown prop "${p.when.prop}"`);
  }
  if (m.states !== undefined || m.on !== undefined) {
    try {
      const states = parseStates(m.states, "states");
      if (!states) out.push("on needs states");
      else {
        parseTriggers(m.on, states);
        const dur = m.duration?.default ?? 0;
        for (const name of Object.keys(states)) resolveState(name, states, dur, m.beats ?? {});
      }
    } catch (e) {
      out.push((e as Error).message);
    }
  }
  return out;
}

/** How long a program may be, in characters: room for a piece of many scenes written as one program. */
export const PROGRAM_CODE_LIMIT = 400_000;

/** An item from its manifest and code, checked; `shared` is the pack's helper file. */
export function makeItem(pack: string, manifest: ItemManifest, frameCode: string, shared = ""): MotionItem {
  const problems = manifestProblems(manifest);
  if (problems.length) throw new MotionError(`${pack}/${manifest.id ?? "?"}: ${problems.join("; ")}`);
  const code = `${shared.trim() ? `${shared.trim()}\n\n` : ""}${frameCode.trim()}\n`;
  // The limit is on what the item's author wrote (the kit and libraries ship with the package). The engine's own is
  // sized for one graphic; a long piece is one program of many scenes, so Volito's is wider.
  const codeProblems = programProblems(code).filter((p) => !/^The program is \d+ characters/.test(p));
  if (code.length > PROGRAM_CODE_LIMIT) codeProblems.unshift(`The program is ${code.length} characters — keep it under ${PROGRAM_CODE_LIMIT}.`);
  if (codeProblems.length) throw new MotionError(`${pack}/${manifest.id}: ${codeProblems.join("; ")}`);
  return { ...manifest, pack, ref: `${pack}/${manifest.id}`, code, libs: manifest.libs ?? librariesUsed(code) };
}

// ---------------------------------------------------------------------------------------------
// Libraries: code that ships with the package and is added to a program when it is built
// ---------------------------------------------------------------------------------------------

export const LIBRARY_NAMES = ["3d", "world", "regions", "three", "direct"] as const;
export type LibraryName = (typeof LIBRARY_NAMES)[number];

/** What code calls when it needs a library — so a program someone writes gets it without asking. */
const LIBRARY_USE: Record<LibraryName, RegExp> = {
  "3d": /\bscene3d\s*\(/,
  world: /\b(worldMap|worldShapes|MM_WORLD)\b/,
  regions: /\b(regionMap|regionShapes|regionFind|regionTiles|MM_REGIONS)\b/,
  three: /\b(THREE\s*\.|renderThree\s*\(|threeText\s*\(|threeImage\s*\(|threeToScreen\s*\()/,
  // The director's kit: one global, asked for with the frame's own `$`.
  direct: /\bdirect\s*\(\s*\$\s*,/,
};

export function librariesUsed(code: string): LibraryName[] {
  return LIBRARY_NAMES.filter((n) => LIBRARY_USE[n].test(code));
}

const libraries = new Map<string, () => string>([["3d", () => MOTION_3D_CODE]]);
const loaded = new Map<string, string>();

/** Make a library's code available (Node reads it from disk, the browser from the registry). */
export function registerLibrary(name: string, code: string | (() => string)): void {
  libraries.set(name, typeof code === "string" ? () => code : code);
  loaded.delete(name);
}

export function libraryCode(name: string): string | undefined {
  if (!loaded.has(name)) {
    const get = libraries.get(name);
    if (!get) return undefined;
    loaded.set(name, get());
  }
  return loaded.get(name);
}

/** The faces an item's 3D text is built from, under a style: "Inter:900", … */
export function glyphFaces(item: Pick<MotionItem, "libs" | "faces3d">, style: ProgramStyle): string[] {
  if (!item.libs.includes("3d") && !item.libs.includes("three")) return [];
  // three.js text (threeText) is often set in the text face too, so a three program gets both.
  const roles = item.faces3d?.length ? item.faces3d : item.libs.includes("three") ? ["display", "text"] : ["display"];
  const fonts: Record<string, string | undefined> = { ...style.fonts };
  return [...new Set(roles.map((r) => fonts[r] ?? r))];
}

/** Digits and signs 3D text may compute (counters, prices) on top of the characters in its props. */
const GLYPH_EXTRAS = "0123456789 .,:;%+-–×$€£#&!?'\"()/";

// ---------------------------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------------------------

export interface PropsResult {
  props: Record<string, unknown>;
  warnings: string[];
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

function coerceRow(row: unknown, of: ListField | Record<string, ListField>): unknown {
  if (typeof of === "string") return of === "number" ? Number(row) : String(row ?? "");
  // "Label: 42" or "Label=42" from a command line becomes { label, value } for a two-field row.
  if (typeof row === "string") {
    // Only the first separators split: the last field keeps the rest ("Sam: see you at 10:30").
    const keys = Object.keys(of);
    const parts: string[] = [];
    let rest = row;
    for (let i = 0; i < keys.length - 1; i++) {
      const m = /\s*[:=|]\s*/.exec(rest);
      if (!m) break;
      parts.push(rest.slice(0, m.index));
      rest = rest.slice(m.index + m[0].length);
    }
    parts.push(rest);
    row = Object.fromEntries(keys.map((k, i) => [k, parts[i] ?? ""]));
  }
  const o = (row && typeof row === "object" ? row : {}) as Record<string, unknown>;
  return Object.fromEntries(Object.entries(of).map(([k, t]) => [k, t === "number" ? Number(o[k]) || 0 : String(o[k] ?? "")]));
}

/**
 * The props an item draws with: its defaults, overridden by `input` (strings from a command line
 * are read as the prop's type), clamped to the spec. Unknown names and values that do not fit are
 * reported, never thrown, so a render always has something to draw.
 */
export function resolveProps(item: Pick<ItemManifest, "props">, input: Record<string, unknown> = {}): PropsResult {
  const warnings: string[] = [];
  const props: Record<string, unknown> = {};
  for (const name of Object.keys(input)) if (!(name in item.props)) warnings.push(`unknown prop "${name}" (props: ${Object.keys(item.props).join(", ") || "none"})`);
  for (const [name, spec] of Object.entries(item.props)) {
    const given = name in input && input[name] !== undefined && input[name] !== null;
    let v: unknown = given ? input[name] : spec.default;
    switch (spec.type) {
      case "text":
      case "longtext": {
        let s = v == null ? "" : String(v);
        if (spec.type === "text") s = s.replace(/\s*\n\s*/g, " ");
        if (spec.maxLength && s.length > spec.maxLength) {
          warnings.push(`${name} is ${s.length} characters; the design fits ${spec.maxLength} — cut to fit`);
          s = s.slice(0, spec.maxLength).trimEnd();
        }
        v = s;
        break;
      }
      case "number": {
        let n = typeof v === "number" ? v : Number.parseFloat(String(v).replace(/,/g, ""));
        if (!Number.isFinite(n)) {
          if (given) warnings.push(`${name} "${String(v)}" is not a number`);
          n = Number(spec.default) || 0;
        }
        if (spec.min !== undefined && n < spec.min) n = spec.min;
        if (spec.max !== undefined && n > spec.max) n = spec.max;
        v = n;
        break;
      }
      case "boolean":
        v = typeof v === "boolean" ? v : /^(1|true|yes|on)$/i.test(String(v));
        break;
      case "choice": {
        const s = String(v ?? "");
        if (!spec.options!.includes(s)) {
          if (given) warnings.push(`${name} "${s}" is not one of ${spec.options!.join(", ")}`);
          v = spec.options!.includes(String(spec.default)) ? spec.default : spec.options![0];
        } else v = s;
        break;
      }
      case "color": {
        const s = String(v ?? "").trim();
        if (s && !HEX.test(s)) {
          warnings.push(`${name} "${s}" is not a hex colour (#RRGGBB)`);
          v = typeof spec.default === "string" && HEX.test(spec.default) ? spec.default : "";
        } else v = s;
        break;
      }
      case "list": {
        let rows: unknown[] = Array.isArray(v) ? v : typeof v === "string" ? (v.trim().startsWith("[") ? safeJson(v, []) : v.split(/\s*;\s*|\n/).filter(Boolean)) : [];
        const of = spec.of ?? "text";
        rows = rows.map((r) => coerceRow(r, of));
        if (spec.maxItems && rows.length > spec.maxItems) {
          warnings.push(`${name} has ${rows.length} rows; the design fits ${spec.maxItems}`);
          rows = rows.slice(0, spec.maxItems);
        }
        if (spec.minItems && rows.length < spec.minItems) {
          warnings.push(`${name} needs at least ${spec.minItems} rows — the defaults fill in`);
          const fill = (Array.isArray(spec.default) ? spec.default : []).map((r) => coerceRow(r, of));
          rows = [...rows, ...fill.slice(rows.length)];
        }
        v = rows;
        break;
      }
      case "image":
        // A picture is passed to the program as media (see buildProgram); the prop says whether there is one.
        v = typeof v === "string" && v.trim() ? v.trim() : "";
        break;
      case "icon":
        v = String(v ?? spec.default ?? "");
        break;
    }
    props[name] = v;
  }
  return { props, warnings };
}

function safeJson<T>(s: string, fallback: T): T {
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

// ---------------------------------------------------------------------------------------------
// Brand styles
// ---------------------------------------------------------------------------------------------

/** What a caller may pass as a style: a built-in name, DESIGN.md text, a BrandStyle or program tokens. */
export type StyleInput = string | BrandStyle | ProgramStyle | null | undefined;

export interface StyleOverrides {
  accent?: string;
  accent2?: string;
  ink?: string;
  paper?: string;
  surface?: string;
  mode?: "dark" | "light";
  display?: string;
  text?: string;
  mono?: string;
}

/** The style tokens a program carries, from a name, DESIGN.md text or tokens, with overrides on top. */
export function resolveStyle(input: StyleInput, overrides: StyleOverrides = {}, fallback = DEFAULT_STYLE): ProgramStyle {
  let base: ProgramStyle | null = null;
  if (typeof input === "string" && input.trim()) {
    const s = input.trim();
    const named = /^[a-z0-9-]{1,64}$/i.test(s) ? findStyle(s.toLowerCase(), ALL_STYLES) : null;
    if (named) base = programStyleOf(named);
    else if (/\n/.test(s) || /^---/.test(s) || /^#/.test(s)) base = programStyleOf(parseDesignMd(s, { fallbackName: "custom" }));
    else throw new MotionError(`unknown style "${s}" — built-in styles: ${BUILTIN_STYLES.map((b) => b.name).join(", ")}, or pass a DESIGN.md`);
  } else if (input && typeof input === "object") {
    base = normalizeProgramStyle(input);
    if (!base) throw new MotionError("the style object needs colors.accent, colors.ink and colors.paper as hex colours");
  }
  base ??= programStyleOf(findStyle(fallback, ALL_STYLES) ?? BUILTIN_STYLES[0]!);
  const o = overrides;
  const merged = {
    ...base,
    ...(o.mode ? { mode: o.mode } : {}),
    colors: {
      ...base.colors,
      ...(o.accent ? { accent: o.accent } : {}),
      ...(o.accent2 ? { accent2: o.accent2 } : {}),
      ...(o.ink ? { ink: o.ink } : {}),
      ...(o.paper ? { paper: o.paper } : {}),
      ...(o.surface ? { surface: o.surface } : {}),
    },
    fonts: { ...base.fonts, ...(o.display ? { display: o.display } : {}), ...(o.text ? { text: o.text } : {}), ...(o.mono ? { mono: o.mono } : {}) },
  };
  const out = normalizeProgramStyle(merged);
  if (!out) throw new MotionError("a colour override is not a hex colour (#RRGGBB)");
  return out;
}

// ---------------------------------------------------------------------------------------------
// Programs
// ---------------------------------------------------------------------------------------------

export interface BuildOptions {
  props?: Record<string, unknown>;
  style?: StyleInput;
  colors?: StyleOverrides;
  /** An aspect name, or a canvas size in px. */
  aspect?: Aspect | { width: number; height: number };
  /** Seconds; the item's default when omitted. */
  duration?: number;
  /** Words spoken over the graphic (clip seconds) — items land their text on them. */
  words?: GraphicWord[];
  /**
   * An editor's caption cues over those words (clip seconds, in order): a caption look shows one cue at a time,
   * on screen exactly while the cue is, and never puts words of two cues together. Words said in no cue are not
   * captioned. Items that are not caption looks ignore them.
   */
  cues?: CaptionCue[];
  /** Named moments, overriding the item's. */
  beats?: Record<string, number>;
  /**
   * The graphic's media by name: pictures as data: URLs (image props by their prop name). In Node a render also takes
   * footage, audio and .cube LUTs here, as files or URLs (see RenderOptions.media); the host reads and measures them.
   */
  media?: Record<string, string>;
  /**
   * What each piece of media is (kind, size, length, frame rate, sound, alpha), as the host measured it. With it a
   * program's $.image draws through the host and $.video / $.audio / $.mediaInfo know the media; without it,
   * pictures are drawn inline from `media` as before.
   */
  mediaInfo?: Record<string, MediaInfo>;
  /** How each part moves: { "*": {…every part}, name: { in: "pop", ease: "bouncy", … } } (see MOVES). */
  motion?: MotionInput;
  /** A choreography mood (energetic, elegant, playful, cinematic, glitchy, minimal, retro, kinetic). */
  mood?: string;
  /** A seed for a new choreography: every seed moves differently, the same seed the same way. */
  seed?: number;
  /** Plays every move faster (2) or slower (0.5). */
  speed?: number;
  /**
   * How three.js scenes (renderThree) are drawn: "svg" (the default — in the sandbox, as SVG, no GPU),
   * "webgl" (three.js's WebGLRenderer in headless Chrome, in software: identical everywhere) or "gpu"
   * (the same on the machine's graphics card). The host draws the WebGL ones; see src/node/three-gl.ts.
   */
  three?: "svg" | "webgl" | "gpu";
  /** Leave out the graphic's own ground (programs built on the director's stage, or a pack's stage), so it can be laid over something else. */
  bare?: boolean;
}

/** One caption cue: when it comes on and goes, clip seconds. */
export interface CaptionCue {
  s: number;
  e: number;
}

/**
 * The caption speed budget: a caption look draws a 1080 × 1920 frame (its program and resvg) in at most this many
 * ms on one core. An editor runs it on every frame of a caption track, so a slow look slows every export.
 */
export const CAPTION_FRAME_MS = 25;

/** At most this many cues ride with a graphic (with the words, its data stays well inside the program's limit). */
export const MAX_CUES = 400;

/** Cues as the pack's helpers read them ($.data.__cues): [[start, end], …], valid, in order, at most MAX_CUES. */
export function cueData(cues: readonly CaptionCue[] | undefined, warnings: string[] = []): Array<[number, number]> | undefined {
  if (!cues?.length) return undefined;
  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  const ok = cues.filter((c) => Number.isFinite(c?.s) && Number.isFinite(c?.e) && c.e > c.s).map((c) => [r3(Math.max(0, c.s)), r3(c.e)] as [number, number]);
  ok.sort((a, b) => a[0] - b[0]);
  if (ok.length < cues.length) warnings.push(`${cues.length - ok.length} cue${cues.length - ok.length === 1 ? "" : "s"} without a start before its end left out`);
  if (ok.length > MAX_CUES) warnings.push(`only the first ${MAX_CUES} of ${ok.length} cues are used — split a long transcript over several graphics`);
  return ok.length ? ok.slice(0, MAX_CUES) : undefined;
}

export interface BuiltProgram {
  program: TitleProgram;
  /** Lines of kit and libraries before the item's own code (errors are reported in the author's lines). */
  codeOffset: number;
  duration: number;
  props: Record<string, unknown>;
  style: ProgramStyle;
  /** Image props the program shows, prop name → data URL. */
  media: Record<string, string>;
  warnings: string[];
}

export function canvasFor(aspect: BuildOptions["aspect"]): { width: number; height: number } {
  if (!aspect) return { width: 1920, height: 1080 };
  if (typeof aspect === "string") {
    const a = ASPECTS[aspect as Aspect];
    if (!a) throw new MotionError(`unknown aspect "${aspect}" — use ${ASPECT_NAMES.join(", ")} or WIDTHxHEIGHT`);
    return { width: a[0], height: a[1] };
  }
  const width = Math.round(aspect.width), height = Math.round(aspect.height);
  if (!(width >= 16 && height >= 16 && width <= 8192 && height <= 8192)) throw new MotionError("the canvas must be 16–8192 px each way");
  return { width, height };
}

/** "16:9" / "1920x1080" / "9:16" → an aspect or canvas. */
export function parseAspect(s: string): Aspect | { width: number; height: number } {
  const t = s.trim().toLowerCase();
  if (t in ASPECTS) return t as Aspect;
  const m = /^(\d{2,4})\s*[x×]\s*(\d{2,4})$/.exec(t);
  if (m) return { width: Number(m[1]), height: Number(m[2]) };
  const r = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(t);
  if (r) {
    const w = Number(r[1]), h = Number(r[2]);
    return w >= h ? { width: Math.round((1080 * w) / h / 2) * 2, height: 1080 } : { width: 1080, height: Math.round((1080 * h) / w / 2) * 2 };
  }
  throw new MotionError(`unknown aspect "${s}" — use ${ASPECT_NAMES.join(", ")} or WIDTHxHEIGHT`);
}

/** The program for one item with these options: props resolved, style applied, timed and sized. */
export function buildProgram(item: MotionItem, opts: BuildOptions = {}): BuiltProgram {
  const { width, height } = canvasFor(opts.aspect);
  const warnings: string[] = [];
  const d = item.duration;
  let duration = opts.duration ?? d.default;
  if (!(duration > 0)) duration = d.default;
  if (d.min !== undefined && duration < d.min) {
    warnings.push(`${item.ref} needs at least ${d.min} s — rendering ${d.min} s`);
    duration = d.min;
  }
  if (d.max !== undefined && duration > d.max) {
    warnings.push(`${item.ref} runs at most ${d.max} s — rendering ${d.max} s`);
    duration = d.max;
  }
  const ratio = width / height;
  if (item.aspects?.length && !item.aspects.some((a) => Math.abs(ASPECTS[a][0] / ASPECTS[a][1] - ratio) < 0.02)) warnings.push(`${item.ref} is laid out for ${item.aspects.join(", ")}; ${width}×${height} may crowd`);
  const { props, warnings: pw } = resolveProps(item, opts.props);
  warnings.push(...pw);
  const mo = normalizeMotion({ parts: opts.motion, mood: opts.mood, seed: opts.seed, speed: opts.speed }, Object.keys(item.parts ?? {}));
  warnings.push(...mo.warnings);
  const style = resolveStyle(opts.style ?? item.style, opts.colors);
  const cues = cueData(opts.cues, warnings);
  const beats: Record<string, number> = {};
  for (const [k, v] of Object.entries({ ...(item.beats ?? {}), ...(opts.beats ?? {}) })) if (Number.isFinite(v)) beats[k] = Math.max(0, Math.min(duration, v < 0 ? duration + v : v));
  const media: Record<string, string> = {};
  for (const [name, spec] of Object.entries(item.props)) {
    if (spec.type !== "image" || !props[name]) continue;
    const url = opts.media?.[name];
    if (url) media[name] = url;
    else warnings.push(`${name}: no picture loaded for "${String(props[name])}"`);
  }
  // Pictures given by name that are not props (a program someone wrote has none) pass through as they are.
  for (const [name, url] of Object.entries(opts.media ?? {})) if (!(name in item.props) && url) media[name] = url;
  if (Object.keys(media).length > MEDIA_LIMIT) warnings.push(`${Object.keys(media).length} pieces of media: a graphic takes ${MEDIA_LIMIT}`);
  // A program written for 0.9 and before may still design its sound; nothing calls it now.
  if (/\bfunction\s+sound\s*\(/.test(item.code)) warnings.push("function sound($) is no longer called: Volito stopped synthesising sound in 0.10 — play real audio with $.audio(name) or give the graphic a soundtrack");
  const info = opts.mediaInfo && Object.keys(opts.mediaInfo).length ? mediaData(opts.mediaInfo) : undefined;
  const program = normalizeProgram(
    {
      code: item.code,
      width,
      height,
      fonts: item.fonts ?? [],
      style,
      palette: stylePalette(style),
      data: { ...props, ...(Object.keys(mo.motion).length ? { __motion: mo.motion } : {}), ...(cues ? { __cues: cues } : {}), ...(opts.bare ? { __bare: true } : {}), ...(info ? { __media: info } : {}) },
      ...(opts.words?.length ? { words: opts.words } : {}),
      ...(Object.keys(beats).length ? { beats } : {}),
      ...(Object.keys(media).length ? { media: Object.keys(media).slice(0, PROGRAM_LIMITS.media) } : {}),
      ...(item.holdFromEnd !== undefined ? { holdAfter: Math.max(0, duration - item.holdFromEnd) } : {}),
      brief: item.description,
      author: `Volito · ${item.ref}`,
      layout: item.placement === "full" ? "full" : "overlay",
    },
    { width, height },
  );
  if (!program) throw new MotionError(`${item.ref} has no code`);
  // The kit, then each library (3D text brings the glyphs of its faces), then the item's own code.
  const prefix: string[] = [MOTION_KIT_CODE];
  let glyphsAdded = false;
  for (const lib of item.libs) {
    if ((lib === "3d" || lib === "three") && !glyphsAdded) {
      glyphsAdded = true;
      const chars = Object.keys(item.props).length ? charsOf(props, item.code) : GLYPH_CHARS;
      const tables: GlyphTable[] = [];
      for (const face of glyphFaces(item, style)) {
        const t = glyphsFor(face);
        if (t) tables.push(subsetGlyphs(t, chars));
        else warnings.push(`3D text: no glyphs for ${face} here — it draws nothing`);
      }
      prefix.push(glyphLibrary(tables));
    }
    // The GPU route: renderThree hands its scenes to the host instead of drawing them.
    if (lib === "three" && opts.three && opts.three !== "svg") prefix.push('var VOLITO_THREE_MODE = "gl";');
    const code = libraryCode(lib);
    if (code) prefix.push(code);
    else warnings.push(`library "${lib}" is not available here`);
  }
  const head = `${prefix.join("\n\n")}\n\n`;
  // The item's own code whole: the engine cuts a program at the length of one graphic (PROGRAM_LIMITS.code), and a
  // piece of many scenes is longer than that (makeItem holds it to PROGRAM_CODE_LIMIT).
  program.code = head + normalizeProgramCode(item.code);
  return { program, codeOffset: head.split("\n").length - 1, duration, props, style, media, warnings };
}

/**
 * The characters a program can put on screen as 3D text: all of printable ASCII (words written in the code
 * itself, not only in props, must keep every letter), the props in both cases, common signs, and any
 * character beyond ASCII the code names.
 */
function charsOf(props: Record<string, unknown>, code = ""): string {
  const s = JSON.stringify(props) + GLYPH_EXTRAS;
  const beyond = Array.from(code).filter((ch) => (ch.codePointAt(0) ?? 0) > 126).join("");
  return [...new Set(Array.from(GLYPH_CHARS.slice(0, 95) + s + s.toUpperCase() + s.toLowerCase() + beyond))].join("");
}

function subsetGlyphs(t: GlyphTable, chars: string): GlyphTable {
  const g: GlyphTable["g"] = {};
  for (const ch of chars) {
    const k = String(ch.codePointAt(0));
    if (t.g[k]) g[k] = t.g[k];
  }
  return { ...t, g };
}

/** A one-off item from a program someone wrote (an agent, a developer): no props, data passed through. */
export function customItem(code: string, opts: { id?: string; placement?: Placement; duration?: number; description?: string } = {}): MotionItem {
  const manifest: ItemManifest = {
    id: opts.id && SLUG.test(opts.id) ? opts.id : "custom",
    name: "Custom program",
    description: opts.description?.trim() || "A program written against the Volito API",
    category: "scene",
    placement: opts.placement ?? "overlay",
    duration: { default: opts.duration && opts.duration > 0 ? opts.duration : 4, min: 0.1, max: 600 },
    props: {},
  };
  return makeItem("local", manifest, code);
}

/** A compact description of an item for an agent or a terminal: what it is and every prop it takes. */
export function describeItem(item: MotionItem): string {
  const props = Object.entries(item.props).map(([k, p]) => {
    const dflt = p.default === undefined ? "" : ` = ${JSON.stringify(p.default)}`;
    const extra = p.type === "choice" ? ` (${p.options!.join(" | ")})` : p.type === "list" ? ` (rows: ${typeof p.of === "object" ? Object.entries(p.of).map(([f, t]) => `${f}:${t}`).join(", ") : (p.of ?? "text")}${p.maxItems ? `, ≤${p.maxItems}` : ""})` : p.maxLength ? ` (≤${p.maxLength} chars)` : p.type === "number" && (p.min !== undefined || p.max !== undefined) ? ` (${p.min ?? "…"}–${p.max ?? "…"})` : "";
    return `  ${k}: ${p.type}${extra}${dflt}${p.description ? ` — ${p.description}` : p.label ? ` — ${p.label}` : ""}`;
  });
  const d = item.duration;
  const parts = Object.entries(item.parts ?? {}).map(([k, v]) => `  ${k} — ${v}`);
  return [
    `${item.ref} — ${item.name} (${item.category}, ${item.placement === "overlay" ? "transparent overlay" : "full frame"})`,
    item.description,
    `duration ${d.default} s${d.min !== undefined || d.max !== undefined ? ` (${d.min ?? "…"}–${d.max ?? "…"} s)` : ""} · aspects ${(item.aspects ?? ASPECT_NAMES).join(", ")}`,
    props.length ? `props:\n${props.join("\n")}` : "props: none",
    parts.length ? `parts (animate each with motion — see moves):\n${parts.join("\n")}` : "",
    item.captionLook ? "caption look: an editor can draw a caption track with it — build it with words and cues, and it shows one cue at a time" : "",
  ].filter(Boolean).join("\n");
}
