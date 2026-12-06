/**
 * Films: several graphics on one timeline, rendered as one video. A film is a JSON document — a list of scenes,
 * each a pack item, a moment or your own program with its props, placed one after another or by a time of its
 * own, with a transition into it — plus what they share: the frame's shape, the brand, the sound.
 *
 *   { "volito": 1, "aspect": "16:9", "style": "premiere", "scenes": [
 *       { "id": "hook",  "item": "moments/question-typed", "props": { "question": "…" } },
 *       { "id": "turn",  "item": "moments/product-reveal", "transition": "zoom" },
 *       { "id": "name",  "item": "essentials/lower-third", "start": "turn.start + 1.2", "props": { … } },
 *       { "id": "close", "item": "moments/cta-button", "transition": { "kind": "push", "duration": 0.5 } } ] }
 *
 * Scenes that fill the frame follow one another; overlays ride on top. A start can be seconds, or a place on
 * another scene ("hook" = when hook ends, "hook - 0.4", "turn.start + 1.2"). This module is pure — the format,
 * the timeline, how two scenes mix and how frames are layered — so Node renders it today and a browser can
 * play it with the same code.
 */
import { z } from "zod";
import { MOODS } from "./kit.js";
import { SpecColorsSchema, SpecWordSchema, type SpecIssue } from "./spec.js";

export const FILM_SCHEMA_URL = "https://volito.dev/schema/film.v1.json";
export const FILM_FORMATS = ["mp4", "mov", "hevc", "webm", "gif", "png"] as const;

/** How one scene gives way to the next, drawn by the film itself (a transitions-pack item can be named instead). */
export const MIX_KINDS = ["cut", "fade", "flash", "wipe", "push", "slide", "iris", "zoom"] as const;
export type MixKind = (typeof MIX_KINDS)[number];
export const MIX_NOTES: Record<MixKind, string> = {
  cut: "the next scene replaces this one on a frame",
  fade: "the next scene fades in over this one",
  flash: "a flash of colour between the two (white, or the film's accent)",
  wipe: "the next scene is uncovered from one side",
  push: "the next scene pushes this one out of the frame",
  slide: "the next scene slides in over this one",
  iris: "the next scene opens from a point as a growing circle",
  zoom: "a cross zoom: this scene rushes toward the camera and the next settles back from close up",
};
export const MIX_DIRECTIONS = ["left", "right", "up", "down"] as const;

const slug = z.string().regex(/^[a-z0-9](?:[a-z0-9_-]{0,38}[a-z0-9])?$/i, "letters, digits, hyphens and underscores");

export const FilmTransitionSchema = z.union([
  z.enum(MIX_KINDS),
  z
    .object({
      kind: z.enum(MIX_KINDS).optional().describe("One of the film's own mixes"),
      item: z.string().optional().describe('Or a transitions-pack item laid over the cut: "transitions/ink"'),
      duration: z.number().positive().max(4).optional().describe("Seconds (0.5; an item's own length)"),
      direction: z.enum(MIX_DIRECTIONS).optional().describe("wipe, push and slide: the way the new scene travels"),
      color: z.string().optional().describe('flash: "#FFFFFF", or "accent"'),
      at: z.tuple([z.number(), z.number()]).optional().describe("iris: where it opens, in % of the frame"),
      props: z.record(z.string(), z.unknown()).optional().describe("An item's props"),
    })
    .strict()
    .refine((t) => !(t.kind && t.item), "give kind or item, not both"),
]);
export type FilmTransition = z.infer<typeof FilmTransitionSchema>;

export const FilmSceneSchema = z
  .object({
    id: slug.optional().describe("A name other scenes place themselves by; s1, s2 … when omitted"),
    item: z.string().optional().describe('A pack item or a moment: "moments/stat-punch"'),
    program: z.string().optional().describe("A path to your own frame(t, $) program, relative to the film file"),
    code: z.string().optional().describe("Your own frame(t, $) program, inline"),
    placement: z.enum(["overlay", "full"]).optional().describe("For a program: overlay (transparent) or full (draws its own ground)"),
    props: z.record(z.string(), z.unknown()).optional(),
    style: z.string().optional().describe("This scene's style, when it is not the film's"),
    colors: SpecColorsSchema.optional(),
    duration: z.number().positive().max(600).optional().describe("Seconds on the timeline; the item's own length when omitted"),
    start: z.union([z.number().min(0), z.string()]).optional().describe('Seconds, or a place on another scene: "hook" (when it ends), "hook - 0.4", "turn.start + 1.2"'),
    track: z.number().int().min(0).max(16).optional().describe("0 is the picture; higher tracks draw over lower. Full-frame scenes default to 0, overlays to 1"),
    from: z.number().min(0).optional().describe("Start this far into the scene's own time"),
    rate: z.number().positive().max(10).optional().describe("Play the scene's own time faster (2) or slower (0.5)"),
    transition: FilmTransitionSchema.optional().describe("How it comes in over the scene before it on its track"),
    hold: z.boolean().optional().describe("Keep the scene on screen to its cut instead of playing its exit (default: true for full-frame scenes)"),
    opacity: z.number().min(0).max(1).optional(),
    words: z.union([z.array(SpecWordSchema), z.string()]).optional(),
    offset: z.number().optional(),
    beats: z.record(z.string(), z.number()).optional(),
    motion: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
    mood: z.enum(MOODS).optional(),
    seed: z.number().optional(),
    speed: z.number().positive().max(10).optional(),
    sound: z.boolean().optional().describe("false leaves this scene out of the film's sound"),
  })
  .strict()
  .superRefine((s, ctx) => {
    const n = [s.item, s.program, s.code].filter((x) => x !== undefined && x !== "").length;
    if (n === 0) ctx.addIssue({ code: "custom", path: ["item"], message: "give item, program or code" });
    if (n > 1) ctx.addIssue({ code: "custom", path: ["item"], message: "give only one of item, program and code" });
  });
export type FilmScene = z.infer<typeof FilmSceneSchema>;

export const FilmSpecSchema = z
  .object({
    $schema: z.string().optional(),
    volito: z.literal(1),
    name: z.string().optional(),
    aspect: z.string().optional().describe('"16:9", "9:16", "1:1", "4:5" or "WIDTHxHEIGHT"; 16:9 when omitted'),
    fps: z.number().int().min(1).max(120).optional(),
    width: z.number().int().min(16).max(8192).optional().describe("Output width in px; the height follows"),
    background: z.string().optional().describe("The colour under everything (#000000)"),
    style: z.string().optional().describe("Every scene's style unless it names its own: a built-in name or a DESIGN.md path"),
    colors: SpecColorsSchema.optional(),
    transition: FilmTransitionSchema.optional().describe("The transition between scenes that name none (cut)"),
    scenes: z.array(FilmSceneSchema).min(1).max(200),
    sound: z
      .union([z.boolean(), z.object({ bed: z.string().optional(), level: z.number().min(0).max(2).optional() }).strict()])
      .optional()
      .describe("true, or { bed: \"Dm\", level: 1 }: every scene's own sound on one track, with a pad under the whole film"),
    motionBlur: z.union([z.boolean(), z.object({ shutter: z.number().min(1).max(720).optional(), samples: z.number().int().min(2).max(32).optional() }).strict()]).optional(),
    render: z.object({ format: z.enum(FILM_FORMATS).optional(), out: z.string().optional() }).strict().optional(),
  })
  .strict();
export type FilmSpec = z.infer<typeof FilmSpecSchema>;

/** A document that is a film (and not a Graphic spec): it has scenes. */
export function isFilmDoc(doc: unknown): boolean {
  return !!doc && typeof doc === "object" && !Array.isArray(doc) && Array.isArray((doc as { scenes?: unknown }).scenes);
}

/** Parse and check a film's shape (not the items it names). */
export function parseFilm(input: unknown): { film: FilmSpec | null; errors: SpecIssue[] } {
  if (!isFilmDoc(input)) return { film: null, errors: [{ path: "scenes", message: "a film is a JSON object with a list of scenes" }] };
  const v = (input as { volito?: unknown }).volito;
  if (v !== 1) return { film: null, errors: [{ path: "volito", message: v === undefined ? 'missing "volito": 1 — the format\'s version' : `this Volito reads version 1; got ${JSON.stringify(v)}` }] };
  const r = FilmSpecSchema.safeParse(input);
  if (r.success) return { film: r.data, errors: [] };
  return {
    film: null,
    errors: r.error.issues.map((i) => {
      const keys = (i as { keys?: string[] }).keys;
      const path = i.path.map(String).join(".");
      return i.code === "unrecognized_keys" && keys?.length ? { path, message: `unknown field${keys.length > 1 ? "s" : ""} ${keys.map((k) => `"${k}"`).join(", ")}` } : { path, message: i.message };
    }),
  };
}

export function filmJsonSchema(): Record<string, unknown> {
  const schema = z.toJSONSchema(FilmSpecSchema, { target: "draft-2020-12", unrepresentable: "any" }) as Record<string, unknown>;
  return { $id: FILM_SCHEMA_URL, title: "Volito Film", description: "Several graphics on one timeline: scenes, their order and transitions, the shared brand and sound.", ...schema };
}

// ---------------------------------------------------------------------------------------------
// The timeline
// ---------------------------------------------------------------------------------------------

export interface SceneFacts {
  id?: string;
  /** How long the scene's graphic runs by itself, s. */
  natural: number;
  placement: "overlay" | "full";
  start?: number | string;
  duration?: number;
  track?: number;
  from?: number;
  rate?: number;
  transition?: FilmTransition;
  hold?: boolean;
}

export interface PlacedTransition {
  kind: MixKind | "item";
  item?: string;
  duration: number;
  direction: (typeof MIX_DIRECTIONS)[number];
  color?: string;
  at?: [number, number];
  props?: Record<string, unknown>;
}

export interface PlacedScene {
  index: number;
  id: string;
  /** Seconds on the film's timeline. */
  start: number;
  end: number;
  track: number;
  placement: "overlay" | "full";
  /** The scene's own time at its first frame, and how fast its time runs. */
  from: number;
  rate: number;
  /** How long its program must be able to run, s. */
  programDuration: number;
  hold: boolean;
  /** How it comes in; null for a plain cut. */
  transition: PlacedTransition | null;
  /** The scene on its track it comes in over, by index. */
  over: number | null;
}

export interface Timeline {
  scenes: PlacedScene[];
  duration: number;
  errors: SpecIssue[];
  warnings: SpecIssue[];
}

const TIME = /^\s*([a-z0-9][a-z0-9_-]*)(\.(start|end))?\s*(?:([+-])\s*(\d+(?:\.\d+)?))?\s*$/i;

/** A transition as placed: its kind, length and direction, from what the scene (or the film) asks. */
export function placeTransition(t: FilmTransition | undefined): PlacedTransition | null {
  if (!t) return null;
  if (typeof t === "string") return t === "cut" ? null : { kind: t, duration: t === "flash" ? 0.4 : 0.5, direction: "left" };
  if (t.item) return { kind: "item", item: t.item, duration: t.duration ?? 0.9, direction: t.direction ?? "left", ...(t.props ? { props: t.props } : {}) };
  const kind = t.kind ?? "fade";
  if (kind === "cut") return null;
  return { kind, duration: t.duration ?? (kind === "flash" ? 0.4 : 0.5), direction: t.direction ?? "left", ...(t.color ? { color: t.color } : {}), ...(t.at ? { at: t.at } : {}) };
}

/**
 * Where every scene sits. Full-frame scenes with no start follow the full-frame scene before them; an overlay with
 * none starts with the scene listed before it. A start naming another scene is resolved after that scene (any
 * order in the file works; a circle is an error). A mixed transition plays over the first moments of the incoming
 * scene while the outgoing one holds its last frame, so every scene keeps its whole length.
 */
export function resolveTimeline(list: SceneFacts[], defaultTransition?: FilmTransition): Timeline {
  const errors: SpecIssue[] = [], warnings: SpecIssue[] = [];
  const n = list.length;
  const ids = list.map((s, i) => s.id ?? `s${i + 1}`);
  const seen = new Map<string, number>();
  ids.forEach((id, i) => {
    if (seen.has(id.toLowerCase())) errors.push({ path: `scenes.${i}.id`, message: `two scenes are named "${id}"` });
    seen.set(id.toLowerCase(), i);
  });
  const rate = list.map((s) => (s.rate && s.rate > 0 ? s.rate : 1));
  const from = list.map((s) => Math.max(0, s.from ?? 0));
  const length = list.map((s, i) => (s.duration && s.duration > 0 ? s.duration : Math.max(0.1, (s.natural - from[i]!) / rate[i]!)));
  const track = list.map((s) => s.track ?? (s.placement === "full" ? 0 : 1));
  const start: Array<number | null> = new Array<number | null>(n).fill(null);
  const state = new Array<number>(n).fill(0);
  const place = (i: number): number => {
    if (start[i] !== null) return start[i]!;
    if (state[i] === 1) {
      errors.push({ path: `scenes.${i}.start`, message: `"${ids[i]}" is placed by a scene that is placed by it` });
      return (start[i] = 0);
    }
    state[i] = 1;
    const s = list[i]!;
    let at = 0;
    if (typeof s.start === "number") at = s.start;
    else if (typeof s.start === "string") {
      const m = TIME.exec(s.start);
      const num = Number(s.start);
      if (Number.isFinite(num) && s.start.trim() !== "") at = Math.max(0, num);
      else if (!m) errors.push({ path: `scenes.${i}.start`, message: `"${s.start}" is not a time — use seconds, or a scene: "hook", "hook - 0.4", "hook.start + 1"` });
      else {
        const j = m[1]!.toLowerCase() === "prev" ? i - 1 : (seen.get(m[1]!.toLowerCase()) ?? -1);
        if (j < 0 || j >= n) errors.push({ path: `scenes.${i}.start`, message: `no scene named "${m[1]}" (scenes: ${ids.join(", ")})` });
        else if (j === i) errors.push({ path: `scenes.${i}.start`, message: `"${ids[i]}" cannot be placed by itself` });
        else {
          const base = place(j) + (m[3] === "start" ? 0 : length[j]!);
          at = Math.max(0, base + (m[4] === "-" ? -1 : 1) * (m[5] ? Number(m[5]) : 0));
        }
      }
    } else {
      // No start: after the full-frame scene before it on its track, or with the scene listed before it.
      let prev = -1;
      for (let j = i - 1; j >= 0; j--) if (track[j] === track[i]) {
        prev = j;
        break;
      }
      if (s.placement === "full" || track[i] === 0) at = prev >= 0 ? place(prev) + length[prev]! : 0;
      else at = i > 0 ? place(i - 1) : 0;
    }
    state[i] = 2;
    return (start[i] = Math.round(at * 1000) / 1000);
  };
  for (let i = 0; i < n; i++) place(i);
  const scenes: PlacedScene[] = list.map((s, i) => ({
    index: i,
    id: ids[i]!,
    start: start[i]!,
    end: Math.round((start[i]! + length[i]!) * 1000) / 1000,
    track: track[i]!,
    placement: s.placement,
    from: from[i]!,
    rate: rate[i]!,
    programDuration: Math.round((from[i]! + length[i]! * rate[i]!) * 1000) / 1000,
    hold: s.hold ?? s.placement === "full",
    transition: null,
    over: null,
  }));
  // What each scene comes in over: the latest earlier scene on its track still on screen (or just ended) when it starts.
  for (const sc of scenes) {
    let best: PlacedScene | null = null;
    for (const o of scenes) {
      if (o === sc || o.track !== sc.track || o.start >= sc.start) continue;
      if (o.end >= sc.start - 0.02 && (!best || o.start > best.start)) best = o;
    }
    const asked = list[sc.index]!.transition ?? (sc.placement === "full" ? defaultTransition : undefined);
    const tr = placeTransition(asked);
    if (!best) {
      if (tr && list[sc.index]!.transition) warnings.push({ path: `scenes.${sc.index}.transition`, message: `"${sc.id}" has no scene before it on its track to come in over — it starts on a cut` });
      continue;
    }
    sc.over = best.index;
    if (tr) {
      tr.duration = Math.min(tr.duration, Math.max(0.1, sc.end - sc.start));
      sc.transition = tr;
    }
  }
  const duration = scenes.reduce((m, s) => Math.max(m, s.end), 0);
  if (!(duration > 0)) errors.push({ path: "scenes", message: "the film has no length" });
  return { scenes, duration: Math.round(duration * 1000) / 1000, errors, warnings };
}

/** The scene's own time at film time T. */
export function sceneTime(sc: PlacedScene, T: number): number {
  return Math.max(0, Math.min(sc.programDuration, sc.from + (T - sc.start) * sc.rate));
}

/** Film time of a moment in the scene's own time (for placing its sounds); null when the scene never shows it. */
export function filmTime(sc: PlacedScene, t: number): number | null {
  const T = sc.start + (t - sc.from) / sc.rate;
  return T < sc.start - 1e-6 || T > sc.end + 1e-6 ? null : T;
}

export interface ActiveLayer {
  scene: PlacedScene;
  /** The scene's own time to draw. */
  t: number;
  /** When it is mixing in: how far (0–1) and how, over which scene. */
  mix?: { p: number; transition: PlacedTransition; over: PlacedScene };
  /** True for the outgoing scene of a mix, held past its end. */
  held?: boolean;
}

/** The scenes to draw at film time T, bottom first. */
export function layersAt(tl: Timeline, T: number): ActiveLayer[] {
  const out: ActiveLayer[] = [];
  const order = [...tl.scenes].sort((a, b) => a.track - b.track || a.start - b.start || a.index - b.index);
  for (const sc of order) {
    const tr = sc.transition && sc.transition.kind !== "item" ? sc.transition : null;
    const on = T >= sc.start - 1e-9 && T < sc.end - 1e-9;
    // The last frame of the film belongs to the scene that ends there.
    const closing = Math.abs(T - tl.duration) < 1e-6 && Math.abs(sc.end - tl.duration) < 1e-6;
    if (on || closing) {
      const layer: ActiveLayer = { scene: sc, t: sceneTime(sc, T) };
      if (tr && sc.over !== null && T < sc.start + tr.duration) layer.mix = { p: Math.max(0, Math.min(1, (T - sc.start) / tr.duration)), transition: tr, over: tl.scenes[sc.over]! };
      out.push(layer);
      continue;
    }
    // Ended, but the scene coming in over it is still mixing: hold its last frame under the mix.
    const incoming = tl.scenes.find((o) => o.over === sc.index && o.transition && o.transition.kind !== "item" && T >= o.start - 1e-9 && T < o.start + o.transition.duration);
    if (incoming && T >= sc.end - 1e-9) out.push({ scene: sc, t: sceneTime(sc, sc.end), held: true });
  }
  // A held scene draws under the scene mixing in over it.
  return out.sort((a, b) => a.scene.track - b.scene.track || Number(!a.held) - Number(!b.held) || a.scene.start - b.scene.start);
}

// ---------------------------------------------------------------------------------------------
// Layering frames
// ---------------------------------------------------------------------------------------------

export interface LayerFrame {
  svg: string;
  defs: string;
  /** Group opacity, 0–1. */
  opacity?: number;
}

/**
 * A frame's ids made its own: two scenes drawn in one document would otherwise share the runtime's counters
 * (gradient 1 of one scene filling the other's shapes). Ids the frame defines are prefixed, with every reference
 * to them; ids it only uses (the runtime's standard shadows) are left alone.
 */
export function namespaceIds(frame: { svg: string; defs: string }, prefix: string): { svg: string; defs: string } {
  const own = new Set<string>();
  for (const m of (frame.defs + frame.svg).matchAll(/\bid="([^"]+)"/g)) own.add(m[1]!);
  if (!own.size) return frame;
  const fix = (s: string) =>
    s
      .replace(/\bid="([^"]+)"/g, (m, id: string) => (own.has(id) ? `id="${prefix}${id}"` : m))
      .replace(/url\(\s*(['"]?)#([^'")\s]+)\1\s*\)/g, (m, q: string, id: string) => (own.has(id) ? `url(${q}#${prefix}${id}${q})` : m))
      .replace(/\b((?:xlink:)?href)="#([^"]+)"/g, (m, attr: string, id: string) => (own.has(id) ? `${attr}="#${prefix}${id}"` : m));
  return { svg: fix(frame.svg), defs: fix(frame.defs) };
}

const n4 = (v: number) => String(Math.round(v * 1e4) / 1e4);
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const easeOut = (p: number) => 1 - (1 - p) ** 3;

/**
 * Two scenes in the middle of a mix: the markup for the outgoing one (a) and the incoming one (b), each already
 * wrapped, plus anything drawn over both. p runs 0–1 over the transition.
 */
export function mixMarkup(tr: PlacedTransition, p: number, a: string, b: string, W: number, H: number, uid: string, accent = "#FFFFFF"): { svg: string; defs: string } {
  const e = easeInOut(Math.max(0, Math.min(1, p)));
  const dir = tr.direction, sx = dir === "left" ? -1 : dir === "right" ? 1 : 0, sy = dir === "up" ? -1 : dir === "down" ? 1 : 0;
  const g = (inner: string, attrs: string) => (inner ? `<g ${attrs}>${inner}</g>` : "");
  switch (tr.kind) {
    case "fade":
      return { svg: a + g(b, `opacity="${n4(p)}"`), defs: "" };
    case "flash": {
      // Up to full colour at the middle, the cut under it, then away.
      const col = tr.color === "accent" ? accent : tr.color && /^#[0-9a-f]{3,8}$/i.test(tr.color) ? tr.color : "#FFFFFF";
      const k = p < 0.5 ? easeOut(p * 2) : 1 - easeInOut((p - 0.5) * 2);
      return { svg: (p < 0.5 ? a : b) + `<rect x="0" y="0" width="${W}" height="${H}" fill="${col}" opacity="${n4(k)}"/>`, defs: "" };
    }
    case "wipe": {
      // The new scene is uncovered from the side it travels from.
      const w = W * e, h = H * e;
      const rect = sx < 0 ? [W - w, 0, w, H] : sx > 0 ? [0, 0, w, H] : sy < 0 ? [0, H - h, W, h] : [0, 0, W, h];
      return { svg: a + g(b, `clip-path="url(#${uid})"`), defs: `<clipPath id="${uid}"><rect x="${n4(rect[0]!)}" y="${n4(rect[1]!)}" width="${n4(rect[2]!)}" height="${n4(rect[3]!)}"/></clipPath>` };
    }
    case "push": {
      const dx = (sx || (sy ? 0 : -1)) * W, dy = sy * H;
      return { svg: g(a, `transform="translate(${n4(dx * e)} ${n4(dy * e)})"`) + g(b, `transform="translate(${n4(dx * e - dx)} ${n4(dy * e - dy)})"`), defs: "" };
    }
    case "slide": {
      const dx = (sx || (sy ? 0 : -1)) * W, dy = sy * H, k = easeOut(p);
      const shade = `<rect x="0" y="0" width="${W}" height="${H}" fill="#000000" opacity="${n4(0.35 * k)}"/>`;
      return { svg: a + shade + g(b, `transform="translate(${n4(dx * k - dx)} ${n4(dy * k - dy)})"`), defs: "" };
    }
    case "iris": {
      const cx = ((tr.at?.[0] ?? 50) / 100) * W, cy = ((tr.at?.[1] ?? 50) / 100) * H;
      const far = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
      return { svg: a + g(b, `clip-path="url(#${uid})"`), defs: `<clipPath id="${uid}"><circle cx="${n4(cx)}" cy="${n4(cy)}" r="${n4(far * e)}"/></clipPath>` };
    }
    case "zoom": {
      // A cross zoom: the old scene rushes at the camera and thins out; the new one starts close and settles back
      // to its size. Both fill the frame all the way through, so the film's ground never shows at the edges.
      const za = 1 + 0.9 * e * e, zb = 1 + 0.22 * (1 - easeOut(p)), c = `${n4(W / 2)} ${n4(H / 2)}`;
      const scale = (z: number) => `transform="translate(${c}) scale(${n4(z)}) translate(${n4(-W / 2)} ${n4(-H / 2)})"`;
      return { svg: g(a, `${scale(za)} opacity="${n4(1 - easeInOut(Math.min(1, p * 1.4)))}"`) + g(b, `${scale(zb)} opacity="${n4(easeOut(Math.min(1, p * 1.6)))}"`), defs: "" };
    }
    default:
      return { svg: b, defs: "" };
  }
}

/** The film's scenes as bars of text: one row a scene, time running left to right. */
export function timelineText(tl: Timeline, width = 56): string {
  const d = tl.duration || 1;
  const lines = [`film ${tl.duration.toFixed(2)} s · ${tl.scenes.length} scene${tl.scenes.length === 1 ? "" : "s"}`];
  const idW = Math.max(...tl.scenes.map((s) => s.id.length), 2);
  for (const s of [...tl.scenes].sort((a, b) => a.track - b.track || a.start - b.start)) {
    const a = Math.round((s.start / d) * width), b = Math.max(a + 1, Math.round((s.end / d) * width));
    const tr = s.transition ? ` ← ${s.transition.kind === "item" ? s.transition.item : s.transition.kind} ${s.transition.duration.toFixed(2)} s` : "";
    lines.push(`  ${String(s.track).padStart(2)} ${s.id.padEnd(idW)} |${" ".repeat(a)}${"█".repeat(b - a)}${" ".repeat(Math.max(0, width - b))}| ${s.start.toFixed(2)}–${s.end.toFixed(2)} s${tr}`);
  }
  return lines.join("\n");
}
