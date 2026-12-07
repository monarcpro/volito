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
export const MIX_KINDS = [
  "cut", "fade", "flash", "wipe", "push", "slide", "iris", "zoom",
  // reveals: the next scene is uncovered through a growing shape
  "diagonal", "clock", "diamond", "blinds", "doors", "grid", "halftone",
  // moves: the scenes travel, turn or change size
  "uncover", "zoom-out", "swap", "spin", "flip", "cube", "fall", "elastic", "whip", "split", "shatter",
  // light and focus
  "through", "blur", "zoom-blur", "light-leak",
  // noise and distortion
  "dissolve", "burn", "glitch", "chromatic", "warp", "ripple", "swirl", "thermal", "lens",
] as const;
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
  diagonal: "the next scene is uncovered by an edge that sweeps corner to corner",
  clock: "the next scene is swept on like a clock hand going round",
  diamond: "the next scene opens from the middle as a growing diamond",
  blinds: "the next scene opens in slats, like a blind",
  doors: "the next scene opens from the middle, like two doors parting",
  grid: "the next scene arrives tile by tile in a diagonal wave",
  halftone: "the next scene comes through dots that grow until they join",
  uncover: "this scene slides away and the next is already under it",
  "zoom-out": "this scene shrinks back into the distance as the next comes up behind it",
  swap: "this scene shrinks away and the next grows out of the same spot",
  spin: "this scene spins off as the next spins in",
  flip: "the frame turns over like a card: this scene on the front, the next on the back",
  cube: "the two scenes are faces of a cube turning a quarter",
  fall: "this scene swings down off its hinge and drops away",
  elastic: "this scene strains against a pull, then snaps off the frame as the next settles",
  whip: "a whip pan: both scenes streak past in one direction and the next is caught sharp",
  split: "this scene parts in two halves and the next grows in the gap",
  shatter: "this scene breaks into strips that fall away",
  through: "this scene fades to black, then the next comes up out of it",
  blur: "this scene goes out of focus as the next comes into it",
  "zoom-blur": "a cross zoom through a blur",
  "light-leak": "warm light floods across the frame and leaves the next scene behind it",
  dissolve: "the next scene comes through fine grain until it is solid",
  burn: "the next scene eats through this one behind a glowing edge",
  glitch: "the picture breaks into bands of the two scenes, then locks on the next",
  chromatic: "the colours pull apart, the scenes change places inside the split, and it closes",
  warp: "the picture bends like liquid, and what settles is the next scene",
  ripple: "waves cross the picture and carry the next scene in",
  swirl: "the picture twists round its middle and untwists as the next scene",
  thermal: "a heat haze rises over the picture and clears on the next scene",
  lens: "this scene is pulled down into a point, and the next opens out of it",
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
      direction: z.enum(MIX_DIRECTIONS).optional().describe("The way the new scene travels (wipe, push, slide, uncover, diagonal, blinds, doors, grid, halftone, cube, whip, elastic, split)"),
      color: z.string().optional().describe('flash, burn and light-leak: "#FFFFFF", or "accent"'),
      at: z.tuple([z.number(), z.number()]).optional().describe("iris, diamond, clock, swirl and lens: where it centres, in % of the frame"),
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
  const g = (inner: string, attrs: string) => (inner ? (attrs ? `<g ${attrs}>${inner}</g>` : inner) : "");
  // A scene scaled about the middle of the frame; black under scenes that leave part of the frame bare.
  const c0 = `${n4(W / 2)} ${n4(H / 2)}`, about = (z: number) => `transform="translate(${c0}) scale(${n4(z)}) translate(${n4(-W / 2)} ${n4(-H / 2)})"`;
  const black = `<rect x="0" y="0" width="${W}" height="${H}" fill="#000000"/>`;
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
      // A cross zoom: the old scene rushes at the camera under the new one, which starts close, fades in over it
      // and settles back to its size. Both fill the frame all the way through, so the film's ground never shows
      // at the edges. The old scene is drawn whole, with no opacity of its own, and goes once the new one covers
      // it: resvg aborts the process on a faded, scaled-up group that holds layers of its own (a faded word, a
      // clip, a filter) when its contents reach far past the canvas, which a scene at 1.5× its size does.
      const za = 1 + 0.9 * e * e, zb = 1 + 0.22 * (1 - easeOut(p)), ob = easeOut(Math.min(1, p * 1.6)), c = `${n4(W / 2)} ${n4(H / 2)}`;
      const scale = (z: number) => `transform="translate(${c}) scale(${n4(z)}) translate(${n4(-W / 2)} ${n4(-H / 2)})"`;
      return { svg: (ob < 1 ? g(a, scale(za)) : "") + g(b, ob < 1 ? `${scale(zb)} opacity="${n4(ob)}"` : scale(zb)), defs: "" };
    }
    // ------------------------------------------------------------------ reveals through a growing shape
    case "diagonal": {
      // A leaning edge travels the width plus the lean, so it starts and ends off the frame.
      const d = e * (W + H * 0.6), lean = H * 0.6, pts = sx > 0 ? `0,0 ${n4(d)},0 ${n4(d - lean)},${H} 0,${H}` : `${W},0 ${n4(W - d)},0 ${n4(W - d + lean)},${H} ${W},${H}`;
      return { svg: a + g(b, `clip-path="url(#${uid})"`), defs: `<clipPath id="${uid}"><polygon points="${pts}"/></clipPath>` };
    }
    case "clock": {
      const cx = ((tr.at?.[0] ?? 50) / 100) * W, cy = ((tr.at?.[1] ?? 50) / 100) * H, R = Math.hypot(W, H);
      let pts = `${n4(cx)},${n4(cy)}`;
      const n = 48, sweep = e * Math.PI * 2;
      for (let i = 0; i <= n; i++) { const an = -Math.PI / 2 + (sweep * i) / n; pts += ` ${n4(cx + Math.cos(an) * R)},${n4(cy + Math.sin(an) * R)}`; }
      return { svg: a + g(b, `clip-path="url(#${uid})"`), defs: `<clipPath id="${uid}"><polygon points="${pts}"/></clipPath>` };
    }
    case "diamond": {
      const cx = ((tr.at?.[0] ?? 50) / 100) * W, cy = ((tr.at?.[1] ?? 50) / 100) * H, r = (W + H) * e;
      return { svg: a + g(b, `clip-path="url(#${uid})"`), defs: `<clipPath id="${uid}"><polygon points="${n4(cx)},${n4(cy - r)} ${n4(cx + r)},${n4(cy)} ${n4(cx)},${n4(cy + r)} ${n4(cx - r)},${n4(cy)}"/></clipPath>` };
    }
    case "blinds": {
      // Slats across (or down, for an up / down direction), each opening a touch after the one before.
      const n = 9, down = sy !== 0;
      let rects = "";
      for (let i = 0; i < n; i++) {
        const k = Math.max(0, Math.min(1, e * 1.35 - (i / n) * 0.35));
        rects += down ? `<rect x="${n4((W / n) * i)}" y="0" width="${n4((W / n) * k + 0.5)}" height="${H}"/>` : `<rect x="0" y="${n4((H / n) * i)}" width="${W}" height="${n4((H / n) * k + 0.5)}"/>`;
      }
      return { svg: a + g(b, `clip-path="url(#${uid})"`), defs: `<clipPath id="${uid}">${rects}</clipPath>` };
    }
    case "doors": {
      const up = sy !== 0, w = W * e, h = H * e;
      const rect = up ? `x="0" y="${n4(H / 2 - h / 2)}" width="${W}" height="${n4(h)}"` : `x="${n4(W / 2 - w / 2)}" y="0" width="${n4(w)}" height="${H}"`;
      return { svg: a + g(b, `clip-path="url(#${uid})"`), defs: `<clipPath id="${uid}"><rect ${rect}/></clipPath>` };
    }
    case "grid":
    case "halftone": {
      // Cells in a diagonal wave from the side the transition travels from: tiles that grow to fill their cell, or
      // dots that grow past it until they join.
      const dots = tr.kind === "halftone", cols = dots ? 22 : 10, cell = W / cols, rows = Math.ceil(H / cell), far = cols + rows;
      let shapes = "";
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const order = (sx > 0 ? c : cols - 1 - c) + (sy > 0 ? r : sy < 0 ? rows - 1 - r : r * 0.6), k = Math.max(0, Math.min(1, (e * 1.5 - (order / far) * 0.5) / 1));
        if (k <= 0) continue;
        const x = c * cell, y = r * cell;
        shapes += dots ? `<circle cx="${n4(x + cell / 2)}" cy="${n4(y + cell / 2)}" r="${n4(cell * 0.75 * k)}"/>` : `<rect x="${n4(x + (cell / 2) * (1 - k))}" y="${n4(y + (cell / 2) * (1 - k))}" width="${n4(cell * k + 0.6)}" height="${n4(cell * k + 0.6)}"/>`;
      }
      return { svg: a + g(b, `clip-path="url(#${uid})"`), defs: `<clipPath id="${uid}">${shapes || '<rect width="0" height="0"/>'}</clipPath>` };
    }
    // ------------------------------------------------------------------ moves
    case "uncover": {
      const dx = (sx || (sy ? 0 : -1)) * W, dy = sy * H;
      return { svg: b + `<rect x="0" y="0" width="${W}" height="${H}" fill="#000000" opacity="${n4(0.3 * (1 - e))}"/>` + g(a, `transform="translate(${n4(dx * e)} ${n4(dy * e)})"`), defs: "" };
    }
    case "zoom-out": {
      // The old scene shrinks back on black as the new one, a little large, comes up over it.
      const ob = easeOut(Math.max(0, Math.min(1, (p - 0.25) / 0.6)));
      return { svg: black + (ob < 1 ? g(a, about(1 - 0.5 * e)) : "") + g(b, `${about(1.12 - 0.12 * easeOut(p))} opacity="${n4(ob)}"`), defs: "" };
    }
    case "swap": {
      // One shrinks to a point in the middle; the other grows out of it. They never overlap.
      const first = p < 0.5, k = first ? 1 - easeInOut(p * 2) : easeOut((p - 0.5) * 2);
      return { svg: black + g(first ? a : b, `${about(0.55 + 0.45 * k)} opacity="${n4(k)}"`), defs: "" };
    }
    case "spin": {
      const first = p < 0.5, k = first ? easeInOut(p * 2) : 1 - easeOut((p - 0.5) * 2), rot = (first ? 1 : -1) * 70 * k;
      return { svg: black + g(first ? a : b, `transform="translate(${c0}) rotate(${n4(rot)}) scale(${n4(1 - 0.6 * k)}) translate(${n4(-W / 2)} ${n4(-H / 2)})" opacity="${n4(1 - k)}"`), defs: "" };
    }
    case "flip": {
      // A card turning about its upright axis: the width closes to an edge, then opens on the other face.
      const first = p < 0.5, k = Math.max(0.004, Math.abs(Math.cos(Math.PI * p))), lean = Math.sin(Math.PI * p) * 6 * (first ? 1 : -1);
      const shade = `<rect x="0" y="0" width="${W}" height="${H}" fill="#000000" opacity="${n4(0.5 * (1 - k))}"/>`;
      return { svg: black + g((first ? a : b) + shade, `transform="translate(${c0}) skewY(${n4(lean)}) scale(${n4(k)} 1) translate(${n4(-W / 2)} ${n4(-H / 2)})"`), defs: "" };
    }
    case "cube": {
      // Two faces of a cube: the old one narrows toward the side it leaves by, the new one widens from the other.
      const left = sx <= 0, wa = Math.max(0.004, 1 - e), wb = Math.max(0.004, e);
      const fa = left ? `transform="scale(${n4(wa)} 1)"` : `transform="translate(${n4(W * (1 - wa))} 0) scale(${n4(wa)} 1)"`;
      const fb = left ? `transform="translate(${n4(W * wa)} 0) scale(${n4(wb)} 1)"` : `transform="scale(${n4(wb)} 1)"`;
      const dim = (k: number) => `<rect x="0" y="0" width="${W}" height="${H}" fill="#000000" opacity="${n4(0.55 * k)}"/>`;
      return { svg: black + g(a + dim(e), fa) + g(b + dim(1 - e), fb), defs: "" };
    }
    case "fall": {
      // It swings on its top-left corner, then gravity has it.
      const k = p * p;
      return { svg: g(b, about(0.94 + 0.06 * easeOut(p))) + g(a, `transform="translate(0 ${n4(H * 1.25 * k)}) rotate(${n4(26 * easeOut(p))})"`), defs: "" };
    }
    case "elastic": {
      // A pull against resistance, a held breath, then it lets go.
      const dx = (sx || (sy ? 0 : -1)) * W, dy = sy * H, strain = p < 0.5 ? 0.12 * easeOut(p / 0.5) : 0.12 + 1.02 * ((p - 0.5) / 0.5) ** 3;
      const settle = p < 0.5 ? 0.93 : 0.93 + 0.07 * easeOut((p - 0.5) / 0.5) + 0.03 * Math.sin(Math.PI * Math.min(1, (p - 0.5) / 0.5));
      return { svg: g(b, about(settle)) + `<rect x="0" y="0" width="${W}" height="${H}" fill="#000000" opacity="${n4(p < 0.5 ? 0.35 : 0.35 * (1 - (p - 0.5) / 0.5))}"/>` + g(a, `transform="translate(${n4(dx * strain)} ${n4(dy * strain)})"`), defs: "" };
    }
    case "whip": {
      // Both scenes on one strip, thrown past with a streak that is longest at the middle of the move.
      const dx = (sx || (sy ? 0 : -1)) * W, dy = sy * H, k = easeInOut(p), streak = Math.sin(Math.PI * p);
      const std = sy ? `0 ${n4(H * 0.07 * streak)}` : `${n4(W * 0.07 * streak)} 0`;
      const pair = g(a, `transform="translate(${n4(dx * k)} ${n4(dy * k)})"`) + g(b, `transform="translate(${n4(dx * k - dx)} ${n4(dy * k - dy)})"`);
      return streak > 0.02 ? { svg: black + `<g filter="url(#${uid})">${pair}</g>`, defs: `<filter id="${uid}" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feGaussianBlur stdDeviation="${std}"/></filter>` } : { svg: pair, defs: "" };
    }
    case "split": {
      // The old scene parts along its middle; the new one grows in the gap.
      const up = sx !== 0 ? false : true, off = (up ? H : W) * 0.5 * e;
      const halfA = up ? `<clipPath id="${uid}a"><rect x="0" y="0" width="${W}" height="${n4(H / 2)}"/></clipPath><clipPath id="${uid}b"><rect x="0" y="${n4(H / 2)}" width="${W}" height="${n4(H / 2)}"/></clipPath>` : `<clipPath id="${uid}a"><rect x="0" y="0" width="${n4(W / 2)}" height="${H}"/></clipPath><clipPath id="${uid}b"><rect x="${n4(W / 2)}" y="0" width="${n4(W / 2)}" height="${H}"/></clipPath>`;
      const mv = (sign: number) => (up ? `transform="translate(0 ${n4(sign * off)})"` : `transform="translate(${n4(sign * off)} 0)"`);
      return { svg: g(b, about(0.9 + 0.1 * e)) + g(g(a, `clip-path="url(#${uid}a)"`), mv(-1)) + g(g(a, `clip-path="url(#${uid}b)"`), mv(1)), defs: halfA };
    }
    case "shatter": {
      // Strips of the old scene, each let go a moment after its neighbour and turning as it drops.
      const n = 6;
      let defs = "", strips = "";
      for (let i = 0; i < n; i++) {
        const k = Math.max(0, Math.min(1, (p * 1.5 - (i / n) * 0.5) / 1)), drop = k * k * H * 1.3, turn = (i % 2 ? 1 : -1) * 18 * k, x = (W / n) * i;
        if (k >= 1) continue;
        defs += `<clipPath id="${uid}s${i}"><rect x="${n4(x)}" y="0" width="${n4(W / n + 0.6)}" height="${H}"/></clipPath>`;
        strips += g(g(a, `clip-path="url(#${uid}s${i})"`), `transform="translate(0 ${n4(drop)}) rotate(${n4(turn)} ${n4(x + W / n / 2)} ${n4(H / 2)})"`);
      }
      return { svg: g(b, about(0.95 + 0.05 * easeOut(p))) + strips, defs };
    }
    // ------------------------------------------------------------------ light and focus
    case "through": {
      const first = p < 0.5, k = first ? 1 - p * 2 : (p - 0.5) * 2;
      return { svg: black + (first ? g(a, `opacity="${n4(k)}"`) : g(b, `${about(0.95 + 0.05 * easeOut(k))} opacity="${n4(k)}"`)), defs: "" };
    }
    case "blur":
    case "zoom-blur": {
      // Focus goes and comes back; the scenes change places while nothing is sharp.
      const std = Math.sin(Math.PI * p) * W * 0.022, ob = easeInOut(Math.max(0, Math.min(1, (p - 0.3) / 0.4))), zb = tr.kind === "zoom-blur";
      const pair = (ob < 1 ? g(a, zb ? about(1 + 0.35 * e) : "") : "") + g(b, `${zb ? about(1.2 - 0.2 * easeOut(p)) : ""} opacity="${n4(ob)}"`);
      return std > 0.4 ? { svg: black + `<g filter="url(#${uid})">${pair}</g>`, defs: `<filter id="${uid}" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feGaussianBlur stdDeviation="${n4(std)}"/></filter>` } : { svg: pair, defs: "" };
    }
    case "light-leak": {
      // Warm light crosses the frame from one side; the scenes change under its brightest part.
      const col = tr.color === "accent" ? accent : tr.color && /^#[0-9a-f]{3,8}$/i.test(tr.color) ? tr.color : "#FF8A3D", x = (sx > 0 ? -0.4 + 1.8 * p : 1.4 - 1.8 * p) * W, k = Math.sin(Math.PI * p);
      const defs = `<radialGradient id="${uid}" gradientUnits="userSpaceOnUse" cx="${n4(x)}" cy="${n4(H * 0.4)}" r="${n4(Math.max(W, H) * 0.75)}"><stop offset="0" stop-color="#FFF3D6" stop-opacity="${n4(k)}"/><stop offset="0.35" stop-color="${col}" stop-opacity="${n4(0.85 * k)}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`;
      return { svg: a + g(b, `opacity="${n4(easeInOut(Math.max(0, Math.min(1, (p - 0.3) / 0.4))))}"`) + `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#${uid})" style="mix-blend-mode:screen"/>`, defs };
    }
    // ------------------------------------------------------------------ noise and distortion
    case "dissolve":
    case "burn": {
      // Noise decides where the new scene has arrived: above a threshold that falls with time it shows. A burn uses
      // larger noise and draws a hot edge just ahead of the new scene.
      const burn = tr.kind === "burn", f = (burn ? 0.0035 : 0.02) * (1080 / Math.min(W, H)), bias = -11.5 + 13.5 * p;
      const hot = tr.color === "accent" ? accent : tr.color && /^#[0-9a-f]{3,8}$/i.test(tr.color) ? tr.color : "#FF7A1A";
      const mask = (v: number, out: string) => `<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  14 0 0 0 ${n4(v)}" result="${out}"/>`;
      const glow = burn ? `${mask(bias + 1.3, "m2")}<feFlood flood-color="${hot}" result="f"/><feComposite in="f" in2="m2" operator="in" result="g1"/>${mask(bias + 0.45, "m3")}<feFlood flood-color="#1A0D05" result="f2"/><feComposite in="f2" in2="m3" operator="in" result="g2"/><feMerge><feMergeNode in="g1"/><feMergeNode in="g2"/><feMergeNode in="c"/></feMerge>` : "";
      const defs = `<filter id="${uid}" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${n4(f)}" numOctaves="${burn ? 4 : 2}" seed="7" result="n"/>${mask(bias, "m")}<feComposite in="SourceGraphic" in2="m" operator="in" result="c"/>${glow}</filter>`;
      return { svg: a + g(b, `filter="url(#${uid})"`), defs };
    }
    case "glitch": {
      // The picture is re-cut twelve times a second into bands of the two scenes; more of them are the new one each time.
      const q = Math.floor(p * 12), rnd = (i: number) => { const v = Math.sin(i * 127.1 + q * 311.7) * 43758.5453; return v - Math.floor(v); };
      let bands = "", bars = "", y = 0, i = 0;
      while (y < H) {
        const h = H * (0.03 + 0.12 * rnd(i + 1));
        if (rnd(i + 31) < e * 1.15) bands += `<rect x="0" y="${n4(y)}" width="${W}" height="${n4(h + 0.6)}"/>`;
        if (rnd(i + 57) > 0.72 && p > 0.04 && p < 0.96) bars += `<rect x="${n4(W * rnd(i + 7) * 0.7)}" y="${n4(y)}" width="${n4(W * (0.1 + 0.3 * rnd(i + 9)))}" height="${n4(Math.max(2, h * 0.14))}" fill="${i % 2 ? "#FF2D6F" : "#22E1FF"}" opacity="0.8"/>`;
        y += h; i++;
      }
      const jolt = p > 0.04 && p < 0.96 ? (rnd(99) - 0.5) * W * 0.03 : 0;
      return { svg: g(a, `transform="translate(${n4(jolt)} 0)"`) + g(b, `clip-path="url(#${uid})"`) + bars, defs: `<clipPath id="${uid}">${bands || '<rect width="0" height="0"/>'}</clipPath>` };
    }
    case "chromatic": {
      // The three colour channels slide apart, widest at the middle, where the scenes change places.
      const d = Math.sin(Math.PI * p) * W * 0.035, first = p < 0.5;
      const chan = (row: number, out: string) => `<feColorMatrix in="SourceGraphic" type="matrix" values="${row === 0 ? "1 0 0 0 0" : "0 0 0 0 0"}  ${row === 1 ? "0 1 0 0 0" : "0 0 0 0 0"}  ${row === 2 ? "0 0 1 0 0" : "0 0 0 0 0"}  0 0 0 1 0" result="${out}"/>`;
      const defs = `<filter id="${uid}" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}" color-interpolation-filters="sRGB">${chan(0, "r")}<feOffset in="r" dx="${n4(d)}" dy="0" result="ro"/>${chan(1, "gn")}${chan(2, "bl")}<feOffset in="bl" dx="${n4(-d)}" dy="0" result="bo"/><feBlend in="ro" in2="gn" mode="screen" result="rg"/><feBlend in="rg" in2="bo" mode="screen"/></filter>`;
      return d > 0.5 ? { svg: black + g(first ? a : b, `filter="url(#${uid})"`), defs } : { svg: first ? a : b, defs: "" };
    }
    case "warp":
    case "ripple":
    case "thermal":
    case "swirl":
    case "lens": {
      // The picture is pushed about by noise, hardest at the middle; the scenes change places there, where nothing
      // holds still enough to see the cut. A swirl also turns the picture; a lens pulls it into a point and back.
      const kind = tr.kind, amt = Math.sin(Math.PI * p), first = p < 0.5, u = 1080 / Math.min(W, H);
      const fx = (kind === "ripple" ? 0.0012 : kind === "thermal" ? 0.018 : 0.0022) * u, fy = (kind === "ripple" ? 0.02 : kind === "thermal" ? 0.004 : 0.0022) * u;
      const scale = (kind === "thermal" ? 0.035 : kind === "ripple" ? 0.09 : kind === "lens" ? 0.12 : 0.2) * Math.min(W, H) * amt;
      const cx = ((tr.at?.[0] ?? 50) / 100) * W, cy = ((tr.at?.[1] ?? 50) / 100) * H, k = first ? easeInOut(p * 2) : 1 - easeOut((p - 0.5) * 2);
      const pose = kind === "swirl" ? `transform="translate(${n4(cx)} ${n4(cy)}) rotate(${n4((first ? 1 : -1) * 55 * k)}) scale(${n4(1 + 0.45 * k)}) translate(${n4(-cx)} ${n4(-cy)})"` : kind === "lens" ? `transform="translate(${n4(cx)} ${n4(cy)}) scale(${n4(Math.max(0.02, 1 - 0.98 * k))}) translate(${n4(-cx)} ${n4(-cy)})"` : "";
      const defs = `<filter id="${uid}" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}" color-interpolation-filters="sRGB"><feTurbulence type="${kind === "warp" || kind === "swirl" || kind === "lens" ? "fractalNoise" : "turbulence"}" baseFrequency="${n4(fx)} ${n4(fy)}" numOctaves="2" seed="${kind === "thermal" ? 3 + Math.floor(p * 30) % 5 : 5}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${n4(scale)}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
      const scene = pose ? g(first ? a : b, pose) : first ? a : b;
      return scale > 0.6 ? { svg: black + `<g filter="url(#${uid})">${scene}</g>`, defs } : { svg: scene, defs: "" };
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
