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
import { FILM_FORMATS, FILM_SCHEMA_URL, MIX_DIRECTIONS, MIX_KINDS, isFilmDoc } from "./film-timeline.js";
import { MOODS } from "./motion-names.js";
import { SpecColorsSchema, SpecWordSchema, type SpecIssue } from "./spec.js";

export * from "./film-timeline.js";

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

/** One key of a scene's own move in the frame: where the whole scene is, how big, how turned, how solid. */
export const FilmKeySchema = z
  .object({
    t: z.number().describe("Seconds after the scene comes on; negative counts back from when it goes"),
    x: z.number().optional().describe("Shift right, % of the frame's width"),
    y: z.number().optional().describe("Shift down, % of the frame's height"),
    s: z.number().positive().max(20).optional().describe("Scale about the scene's middle (1)"),
    r: z.number().optional().describe("Turn, degrees"),
    op: z.number().min(0).max(1).optional().describe("Opacity"),
    ease: z.string().optional().describe("How it arrives at this key: linear, in, out, inOut (default), expo, back, sine, or a spring: snappy, punchy, bouncy, gentle, calm"),
  })
  .strict();
export type FilmKey = z.infer<typeof FilmKeySchema>;

/** One framing of a camera over a scene: how close, looking at which point. */
export const FilmShotSchema = z
  .object({
    t: z.number().describe("Seconds after the scene comes on; negative counts back from when it goes"),
    zoom: z.number().positive().max(20).optional().describe("1 is the whole scene; 2 is twice as close"),
    at: z.tuple([z.number(), z.number()]).optional().describe("The point the camera looks at, in % of the scene ([50, 50] is its middle)"),
    roll: z.number().optional().describe("Tilt, degrees"),
    ease: z.string().optional().describe("How it arrives at this framing (inOut)"),
  })
  .strict();
export type FilmShot = z.infer<typeof FilmShotSchema>;

export const FilmSceneSchema = z
  .object({
    id: slug.optional().describe("A name other scenes place themselves by; s1, s2 … when omitted"),
    item: z.string().optional().describe('A pack item or a moment: "moments/stat-punch"'),
    program: z.string().optional().describe("A path to your own frame(t, $) program, relative to the film file"),
    code: z.string().optional().describe("Your own frame(t, $) program, inline"),
    placement: z.enum(["overlay", "full"]).optional().describe("For a program: overlay (transparent) or full (draws its own ground)"),
    props: z.record(z.string(), z.unknown()).optional(),
    images: z.record(z.string(), z.string()).optional().describe('Pictures a scene program draws with D.image(name, box) or $.image(name, …): { "screen": "shots/editor.png" }, paths relative to the film file (8 a scene, with the film\'s own)'),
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
    box: z.tuple([z.number(), z.number(), z.number().positive(), z.number().positive()]).optional().describe("Draw the scene in this part of the frame — [x, y, width, height] in % — laid out for that shape, over the scene under it (track 1 unless given)"),
    radius: z.number().min(0).max(400).optional().describe("With box: round its corners (px at 1080)"),
    bare: z.boolean().optional().describe("Leave out the scene's own ground, so it sits on the scene under it (scenes built on the director's stage, and the moments, product and camera packs)"),
    camera: z.array(FilmShotSchema).min(1).max(32).optional().describe("A camera over this scene: framings in time, moved between"),
    keys: z.array(FilmKeySchema).min(1).max(64).optional().describe("The whole scene moved in the frame: keys in time"),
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
    images: z.record(z.string(), z.string()).optional().describe('Pictures every scene program in the film can draw: { "logo": "assets/logo.svg" }, paths relative to the film file'),
    shared: z.string().optional().describe("A file of helpers every scene program in this film can call (the product's screen drawn once, a logo, the film's own ground): a path relative to the film file. Function declarations only"),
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
