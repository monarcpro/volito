/**
 * The MCP server: Volito as tools an agent can call — find a graphic, read its props, see
 * it (a contact sheet comes back as an image), check it, render it to a file. An agent can also
 * write its own program against the API (motion_api) and preview, check and render that the same
 * way. Runs on stdio:  volito mcp   (claude mcp add volito -- npx -y volito mcp)
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { BUILTIN_STYLES, MG_API_REFERENCE } from "./engine.js";
import { AUTHORING_GUIDE, LIBRARY_GUIDE, MOTION_GUIDE, SOUND_GUIDE } from "./guide.js";
import { describeCues } from "./sound.js";
import { DIRECTIONS, EASES, HITS, IDLES, MOODS, MOVES, MOVE_NOTES, ORDERS, ORIGINS, SPLITS } from "./kit.js";
import { ASPECT_NAMES, CATEGORIES, type MotionItem, customItem, describeItem, parseAspect } from "./pack.js";
import { checkItem, describeReport } from "./node/check.js";
import { loadImage, loadMedia, normalizeWords, readWords } from "./node/inputs.js";
import { type Library, findItem, library, searchItems } from "./node/packs.js";
import { packageVersion, packsDir } from "./node/paths.js";
import { formatIssues, itemOfSpec, specToOptions, validateSpec } from "./node/spec.js";
import { loadAnySpec } from "./node/bundle.js";
import { describeReview, reviewItem } from "./node/review.js";
import { MIX_KINDS, MIX_NOTES, timelineText } from "./film.js";
import { SCENE_KINDS, SCENE_KIND_NOTES, SCENE_KIND_SECONDS, checkFilm, describeFilmCheck, loadFilm, openFilm, closeFilm, renderFilm, renderFilmSheet, renderFilmStill, validateFilm } from "./node/film.js";
import { describeMoment, isMoment, momentLine, queryMoments } from "./moments.js";
import { momentSpec } from "./node/moments.js";
import { MOMENT_MECHANICS, MOMENT_ROLES, SLOT_KINDS } from "./pack.js";
import { rankItems } from "./search.js";
import { FORMAT_NOTES, type RenderOptions, VIDEO_FORMATS, type VideoFormat, renderSheet, renderSoundFile, renderStill, renderVideo } from "./node/render.js";

const source = {
  item: z.string().optional().describe('A pack item: "essentials/lower-third", or its id "lower-third" (motion_list shows them). Give this or `code`.'),
  code: z.string().optional().describe("Your own program: plain JavaScript defining function frame(t, $) that returns SVG markup (see motion_api). Give this or `item`."),
  placement: z.enum(["overlay", "full"]).optional().describe("For `code`: overlay (transparent, over footage) or full (draws its own ground)."),
  images: z.record(z.string(), z.string()).optional().describe("For `code`: pictures by name → file or URL (up to 8), drawn with $.image(name, …) or put on a three.js mesh with threeImage($, name)."),
  spec: z.string().optional().describe('A Graphic spec file (.json with "volito": 1; motion_validate checks one) or a .volito bundle: its item and options are the base, and anything else given here wins. Give this instead of `item` or `code`.'),
};

const look = {
  props: z.record(z.string(), z.unknown()).optional().describe("The item's props (motion_info lists them), e.g. { name: 'Priya Sharma', role: 'Product designer' }. For `code`, any data the program reads as $.data."),
  style: z.string().optional().describe(`A built-in brand style (${BUILTIN_STYLES.map((s) => s.name).join(", ")}), a path to a DESIGN.md, or DESIGN.md text.`),
  colors: z
    .object({ accent: z.string(), accent2: z.string(), ink: z.string(), paper: z.string(), surface: z.string(), mode: z.enum(["dark", "light"]), display: z.string(), text: z.string(), mono: z.string() })
    .partial()
    .optional()
    .describe('Overrides on the style: hex colours for accent / accent2 / ink (darkest) / paper (lightest) / surface, mode, and faces like "Poppins:800".'),
  aspect: z.string().optional().describe(`${ASPECT_NAMES.join(", ")} or WIDTHxHEIGHT. Default 16:9.`),
  duration: z.number().positive().optional().describe("Seconds (the item's default when omitted)."),
  words: z.array(z.object({ w: z.string(), s: z.number(), e: z.number() })).optional().describe("Words spoken over the graphic with their start/end seconds — text lands on them."),
  wordsFile: z.string().optional().describe("A transcript file instead of `words` ([{w,s,e}] or Whisper JSON)."),
  beats: z.record(z.string(), z.number()).optional().describe('Named moments to move, e.g. { "in": 0.4, "out": -0.6 } (negative counts from the end).'),
  motion: z
    .record(z.string(), z.record(z.string(), z.unknown()))
    .optional()
    .describe('How each part moves — keys are part names from motion_info, or "*" for every part: { "*": { "ease": "bouncy" }, "name": { "in": "typewriter" }, "plate": { "in": "iris", "out": "wipe", "from": "right" }, "role": { "emphasis": "pulse@2" } }. Settings: in, out (moves from motion_moves), ease, dur, outDur, from, outFrom, distance, blur, idle, emphasis, keys, delay, at, outAt, intensity, origin, split, order, stagger, outStagger.'),
  mood: z.enum(MOODS).optional().describe("A choreography mood: the moves, eases and idles a seed draws from."),
  seed: z.number().optional().describe("A new choreography for every number; the same number always moves the same way. Try several."),
  speed: z.number().positive().optional().describe("Every move faster (2) or slower (0.5)."),
  three: z.enum(["svg", "webgl", "gpu"]).optional().describe("three.js scenes (renderThree): svg (default, no GPU), webgl (WebGLRenderer in headless Chrome: shadows, textures, PBR) or gpu."),
};

type Args = {
  spec?: string;
  motion?: Record<string, Record<string, unknown>>;
  mood?: string;
  seed?: number;
  speed?: number;
  item?: string;
  code?: string;
  placement?: "overlay" | "full";
  images?: Record<string, string>;
  three?: "svg" | "webgl" | "gpu";
  props?: Record<string, unknown>;
  style?: string;
  colors?: Record<string, string>;
  aspect?: string;
  duration?: number;
  words?: Array<{ w: string; s: number; e: number }>;
  wordsFile?: string;
  beats?: Record<string, number>;
  sound?: boolean;
  bed?: string;
  soundOut?: string;
  out?: string;
};

function pick(lib: Library, a: Args): MotionItem {
  if (a.spec) return itemOfSpec(loadAnySpec(a.spec), lib);
  if (a.code?.trim()) return customItem(a.code, { placement: a.placement, duration: a.duration });
  if (!a.item) throw new Error("give `item` (see motion_list) or `code` (see motion_api)");
  return findItem(a.item, lib);
}

function styleOf(s: string | undefined): string | undefined {
  if (!s) return undefined;
  const path = resolve(s);
  if (!/\n/.test(s) && /\.(md|markdown|txt)$/i.test(s) && existsSync(path)) return readFileSync(path, "utf8");
  return s;
}

async function optionsOf(item: MotionItem, a: Args): Promise<RenderOptions> {
  const words = a.words?.length ? normalizeWords(a.words) : a.wordsFile ? readWords(a.wordsFile) : undefined;
  const base: RenderOptions = a.spec ? specToOptions(loadAnySpec(a.spec), item) : {};
  const props = { ...(base.props ?? {}), ...(a.props ?? {}) };
  return {
    ...base,
    props,
    ...(a.style ? { style: styleOf(a.style) } : {}),
    ...(a.colors ? { colors: { ...(base.colors ?? {}), ...a.colors } } : {}),
    ...(a.aspect ? { aspect: parseAspect(a.aspect) } : {}),
    ...(a.duration ? { duration: a.duration } : {}),
    ...(words?.length ? { words } : {}),
    ...(a.beats ? { beats: a.beats } : {}),
    ...(a.motion ? { motion: a.motion } : {}),
    ...(a.mood ? { mood: a.mood } : {}),
    ...(a.seed !== undefined ? { seed: a.seed } : {}),
    ...(a.speed ? { speed: a.speed } : {}),
    ...(a.three ? { three: a.three } : process.env.VOLITO_THREE === "webgl" || process.env.VOLITO_THREE === "gpu" ? { three: process.env.VOLITO_THREE } : {}),
    media: { ...(await loadMedia(item, props)), ...(await loadImages(a.images)) },
  };
}

/** Pictures given by name for a program someone wrote. */
async function loadImages(images: Record<string, string> | undefined): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [name, src] of Object.entries(images ?? {})) out[name] = await loadImage(src);
  return out;
}

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const failure = (err: unknown) => ({ isError: true, content: [{ type: "text" as const, text: String((err as Error)?.message ?? err) }] });
const warnings = (w: string[]) => (w.length ? `\nWarnings:\n${w.map((x) => `- ${x}`).join("\n")}` : "");

/**
 * What the server tells an agent before its first call. The pack list is read from the library the
 * server renders from, so it names every pack, extra ones from --packs or VOLITO_PACKS included.
 */
export function mcpInstructions(packs: { id: string; entries: unknown[] }[]): string {
  const total = packs.reduce((n, p) => n + p.entries.length, 0);
  return [
    "Volito renders brand-aware motion graphics to video files with alpha: lower thirds, titles, kinetic type, charts and maps, 3D, transitions, annotations, backgrounds, promos, UI micro-interactions and filter effects.",
    "Find one with motion_list, read its props and parts with motion_info, look at it with motion_preview (a contact sheet image), measure its timing and 9:16 safe zones with motion_review, then motion_render to a file.",
    packs.length ? `${total} graphics in ${packs.length} packs: ${packs.map((p) => `${p.id} (${p.entries.length})`).join(", ")}; motion_list says what each one is.` : "",
    "Motion is open-ended: any part takes any move, ease, idle, emphasis or keyframes (motion_moves lists them) through `motion`, and `mood` + `seed` give a new choreography for every seed.",
    "The preview, still, check, review, render and sound tools take an `item`, your own `code`, or a Graphic spec (`spec`: a .json file with \"volito\": 1, or a .volito bundle) that keeps the whole recipe; motion_validate checks a spec before rendering.",
    "For a whole film (a launch film, a product ad, an explainer): WRITE its scenes. A film of library Moments with new words in them looks like every other one, and motion_film's check says so. motion_scene returns a staged scene program to start from (open, demo, proof, close); it uses the director's kit — const D = direct($, t): a lit stage, boxes to lay the frame out in, a camera that frames any box and travels (D.camera), any value keyed in time (D.tween), any markup posed (D.pose), headlines set by measurement and a product's screen piece by piece (D.window, D.ui.field, D.ui.timeline, D.cursor); motion_api lists it. Put each scene in the film as { \"id\", \"code\" | \"program\", \"placement\": \"full\", \"duration\" }, share helpers with the film's \"shared\" file and pictures with \"images\". A library graphic or Moment goes where it is the best thing for the job, directed from the film: \"camera\" (framings in time), \"box\" (a part of the frame), \"keys\" (the whole scene moved), \"motion\" (its parts). motion_moments / motion_moment browse the Moments (a quick cut, or source to learn from); motion_film validates, previews, checks and renders.",
    "motion_search ranks every graphic and moment against words (\"a number that counts up\"); search before writing your own.",
    "motion_check also audits the layout of settled frames: labels off centre in their pills, icons not level with text, text past an edge, over other text, off the frame or hard to read. Fix what it reports before rendering; in your own code centre text with midY / textMid / stackY and pick colours with readable (motion_api).",
    "To make something no item covers, write a program against motion_api (it includes 3D scenes and world maps) and use the same tools with `code`.",
    "Every render can carry sound Volito synthesises itself (motion_render with sound: true, or motion_sound for the track alone): a program's own sound($) cues, else the right pops, whooshes, ticks and hits read from its motion.",
  ]
    .filter(Boolean)
    .join(" ");
}

export function createMcpServer(opts: { packs?: string[] } = {}): McpServer {
  const lib = () => library(opts.packs ?? []);
  let packs: Library["packs"] = [];
  try {
    packs = lib().packs;
  } catch {
    // A broken extra pack still reports itself on the first call that loads the library.
  }
  const server = new McpServer({ name: "volito", version: packageVersion() }, { instructions: mcpInstructions(packs) });

  server.registerTool(
    "motion_list",
    { title: "List motion graphics", description: "The graphics in the packs: ref, overlay or full frame, default length, what it is.", inputSchema: { search: z.string().optional().describe("Words to match (e.g. 'name', 'subscribe', 'chart')."), category: z.enum(CATEGORIES).optional() } },
    async ({ search, category }) => {
      try {
        const items = searchItems({ search, category }, lib());
        return text(items.length ? items.map((i) => `${i.ref} · ${i.placement} · ${i.duration.default}s — ${i.name}: ${i.description}`).join("\n") : "No items match.");
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_info",
    { title: "Describe a motion graphic", description: "Everything about one item: what it shows, its length, aspects and every prop with its type and default. `code: true` adds its source (to learn from or adapt).", inputSchema: { item: z.string(), code: z.boolean().optional() } },
    async ({ item, code }) => {
      try {
        const it = findItem(item, lib());
        return text(`${describeItem(it)}${code ? `\n\nSource:\n${it.code}` : ""}`);
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_styles",
    { title: "List brand styles", description: "The built-in brand styles (colour roles, faces, motion feel). Any style can be replaced by a DESIGN.md, or tuned with `colors`.", inputSchema: {} },
    async () => text(BUILTIN_STYLES.map((s) => `${s.name} (${s.mode}) — ${s.description} · accent ${s.colors.accent}, accent2 ${s.colors.accent2}, ink ${s.colors.ink}, paper ${s.colors.paper} · display ${s.fonts.display}, text ${s.fonts.text}`).join("\n")),
  );

  server.registerTool(
    "motion_moves",
    { title: "List motion settings", description: "Every move (entrances, and exits as the same move played backwards), ease, idle loop, emphasis hit, mood, text split and order the `motion` settings take. Any part of any graphic can use any of them.", inputSchema: {} },
    async () =>
      text(
        [
          "Moves (in / out):",
          ...MOVES.map((m) => `  ${m} — ${MOVE_NOTES[m]}`),
          `Eases: ${[...EASES, "spring(f,d)", "steps(n)", "cubic(x1,y1,x2,y2)"].join(", ")}`,
          `Idle loops: ${IDLES.join(", ")}`,
          `Emphasis hits (fx@time | fx@beat | fx@spokenWord): ${HITS.join(", ")}`,
          `Moods: ${MOODS.join(", ")} (with seed: a new choreography per number)`,
          `Text: split ${SPLITS.join(" | ")} · order ${ORDERS.join(" | ")} · stagger seconds`,
          `Directions (from / outFrom): ${DIRECTIONS.join(", ")} · origins: ${ORIGINS.join(", ")}`,
          "",
          MOTION_GUIDE,
        ].join("\n"),
      ),
  );

  server.registerTool(
    "motion_preview",
    { title: "Preview a motion graphic", description: "A contact sheet: frames across the graphic's time in one image, so you can see how it moves and whether the text fits. Overlays are shown on a grey stand-in for footage.", inputSchema: { ...source, ...look, times: z.array(z.number()).optional().describe("Clip seconds to show (8 spread across it by default).") } },
    async (a) => {
      try {
        const item = pick(lib(), a as Args);
        const r = await renderSheet(item, { ...(await optionsOf(item, a as Args)), ...(a.times?.length ? { times: a.times } : {}) });
        return { content: [{ type: "image" as const, data: r.png.toString("base64"), mimeType: "image/png" }, { type: "text" as const, text: `${item.ref} at ${r.times.map((t) => `${t.toFixed(2)}s`).join(", ")}${warnings(r.warnings)}` }] };
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_still",
    { title: "Render one frame", description: "One frame as a PNG (alpha kept), returned as an image and written to `out` when given.", inputSchema: { ...source, ...look, t: z.number().optional().describe("Clip seconds (mid-hold by default)."), out: z.string().optional() } },
    async (a) => {
      try {
        const item = pick(lib(), a as Args);
        const r = await renderStill(item, { ...(await optionsOf(item, a as Args)), ...(a.t !== undefined ? { t: a.t } : {}), ...(a.out ? { out: a.out } : {}) });
        return { content: [{ type: "image" as const, data: r.data.toString("base64"), mimeType: "image/png" }, { type: "text" as const, text: `${r.file ?? item.ref} · ${r.width}×${r.height} at ${r.t.toFixed(2)} s${warnings(r.warnings)}` }] };
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_check",
    { title: "Check a motion graphic", description: "Runs it frame by frame at each aspect and reports errors (throws, SVG that does not parse, a graphic that draws nothing) and warnings (text running off the frame, words never spoken, props that do not fit). Use it in a write → check → preview loop.", inputSchema: { ...source, ...look } },
    async (a) => {
      try {
        const item = pick(lib(), a as Args);
        const opts = await optionsOf(item, a as Args);
        const rep = await checkItem(item, { ...opts, ...(a.aspect ? { aspects: [parseAspect(a.aspect)] } : {}) });
        return text(describeReport(rep));
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_review",
    {
      title: "Review a motion graphic",
      description: "Everything to look at before rendering, measured: the check at each aspect, when it settles and how long it holds still (with a warning when the entrance is slow or the hold too short to read its words), how much of an overlay sits under Reels', Shorts' and TikTok's own interface at 9:16, and a contact sheet per aspect (returned as images, written with a review.md to outDir).",
      inputSchema: { ...source, ...look, outDir: z.string().optional().describe("Where to write the sheets and review.md. Default: volito-review/<id>.") },
    },
    async (a) => {
      try {
        const item = pick(lib(), a as Args);
        const opts = await optionsOf(item, a as Args);
        const rep = await reviewItem(item, { ...opts, ...(a.aspect ? { aspects: [parseAspect(a.aspect)] } : {}), outDir: a.outDir ?? `volito-review/${item.id}` });
        const images = rep.aspects.filter((x) => x.sheet).slice(0, 2).map((x) => ({ type: "image" as const, data: readFileSync(x.sheet!).toString("base64"), mimeType: "image/png" }));
        return { content: [...images, { type: "text" as const, text: describeReview(rep) }] };
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_render",
    {
      title: "Render a motion graphic",
      description: `Render to a file. Formats: ${VIDEO_FORMATS.map((f) => `${f} — ${FORMAT_NOTES[f]}`).join("; ")}. Returns the file's path.`,
      inputSchema: {
        ...source,
        ...look,
        format: z.enum(VIDEO_FORMATS).optional().describe("mov (ProRes 4444 with alpha) by default."),
        out: z.string().optional().describe("Output path (relative to the server's working folder). Default: motion-renders/<id>-<size>.<ext>."),
        fps: z.number().int().min(1).max(120).optional(),
        width: z.number().int().min(16).max(8192).optional().describe("Output width px (height follows)."),
        background: z.string().optional().describe('"#000000" draws a ground under the graphic; "transparent" keeps alpha.'),
        sound: z.boolean().optional().describe("Mux a sound track synthesised by Volito: the program's own sound($) cues, else cues read from its motion (pops, whooshes, ticks, hits). Not for png/gif."),
        bed: z.string().optional().describe('A pad under it all, in a key: "Dm", "F major", "C#m".'),
        soundOut: z.string().optional().describe("Also write the track alone to this .wav (for an editor's timeline)."),
      },
    },
    async (a) => {
      try {
        const item = pick(lib(), a as Args);
        const opts = await optionsOf(item, a as Args);
        const fromSpec = a.spec ? loadAnySpec(a.spec).spec.render : undefined;
        const format = (a.format ?? fromSpec?.format ?? "mov") as VideoFormat;
        const out = a.out ?? fromSpec?.out;
        const r = await renderVideo(item, {
          ...opts,
          format,
          ...(out ? { out } : { outDir: "motion-renders" }),
          ...(a.fps ? { fps: a.fps } : {}),
          ...(a.width ? { width: a.width } : {}),
          ...(a.background ? { background: a.background } : {}),
          ...(a.sound || a.bed || a.soundOut ? { sound: true } : {}),
          ...(a.bed ? { bed: a.bed } : {}),
          ...(a.soundOut ? { soundOut: a.soundOut } : {}),
        });
        return text(`Rendered ${r.file}\n${r.format} · ${r.width}×${r.height} · ${r.fps} fps · ${r.duration.toFixed(2)} s · ${r.frames} frames${r.bytes ? ` · ${(r.bytes / 1e6).toFixed(1)} MB` : ""}${r.sound ? ` · sound: ${r.sound.cues.length} cues${r.sound.bed ? ` on a ${r.sound.bed.key} ${r.sound.bed.mode} bed` : ""}${r.sound.file ? ` → ${r.sound.file}` : ""}` : ""} · took ${(r.ms / 1000).toFixed(1)} s${warnings(r.warnings)}`);
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_sound",
    {
      title: "Sound design for a motion graphic",
      description: "The graphic's sound alone, as a .wav, with its cue list: the program's own sound($) cues when it defines them, else cues read from its motion (a pop for every spring, a whoosh for every move across the frame, ticks for letters, a hit for a slam). Needs no ffmpeg. Use motion_render with sound: true to mux it into the video instead.",
      inputSchema: {
        ...source,
        ...look,
        bed: z.string().optional().describe('A pad under it all, in a key: "Dm", "F major".'),
        out: z.string().optional().describe("Output .wav path. Default: motion-renders/<id>.wav."),
      },
    },
    async (a) => {
      try {
        const item = pick(lib(), a as Args);
        const opts = await optionsOf(item, a as Args);
        const r = await renderSoundFile(item, { ...opts, sound: true, ...(a.bed ? { bed: a.bed } : {}), ...(a.out ? { out: a.out } : { outDir: "motion-renders" }) });
        return text(`Rendered ${r.file}\n${r.duration.toFixed(2)} s · ${r.cues.length} cues${r.bed ? ` · bed ${r.bed.key} ${r.bed.mode}` : ""} · peak ${r.peak.toFixed(2)}\n${describeCues(r.cues)}${warnings(r.warnings)}`);
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_validate",
    {
      title: "Validate a Graphic spec",
      description: 'Checks a Graphic spec before rendering: its shape, the item it names, files it points at, props against the item (lengths, types, choices), motion parts, aspect and length. A spec is one JSON document for one graphic: { "volito": 1, "item": "lower-third", "props": {…}, "style": "ember", "aspect": "9:16", "motion": {…}, "mood", "seed", "sound" }. Pass it inline or as a file path; then render it with motion_render { spec: "path" }.',
      inputSchema: { spec: z.union([z.string(), z.record(z.string(), z.unknown())]).describe("A path to a .json spec, or the spec itself") },
    },
    async (a) => {
      try {
        const isPath = typeof a.spec === "string";
        const doc = isPath ? JSON.parse(readFileSync(resolve(a.spec as string), "utf8")) : a.spec;
        const rep = validateSpec(doc, { dir: isPath ? dirname(resolve(a.spec as string)) : process.cwd(), lib: lib() });
        const lines = [rep.ok ? `Valid${rep.item ? ` — ${rep.item}` : ""}.` : "Not valid."];
        if (rep.errors.length) lines.push(`Errors:\n${formatIssues(rep.errors, "-")}`);
        if (rep.warnings.length) lines.push(`Warnings (it renders, but not as written):\n${formatIssues(rep.warnings, "-")}`);
        return text(lines.join("\n"));
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_search",
    { title: "Search graphics and moments", description: "The closest graphics and moments to what you describe, best first: words are matched with their relatives (stat finds number, counter, metric), rare words weigh more. Use it before writing your own program.", inputSchema: { query: z.string().describe('What you need, in plain words: "someone typing a question", "logo at the end", "a number that counts up".'), limit: z.number().int().min(1).max(30).optional() } },
    async ({ query, limit }) => {
      try {
        const hits = rankItems(lib().items, query, { limit: limit ?? 10 });
        return text(hits.length ? hits.map((h) => `${h.item.ref} · ${h.item.moment ? `${h.item.moment.role} moment` : h.item.placement} · ${h.item.duration.default}s — ${h.item.name}: ${h.item.description}`).join("\n") : "Nothing close. Try other words, or motion_list.");
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_moments",
    {
      title: "Browse the Moments library",
      description: `Moments are timed passages of a film that already work, each a composed scene with slots for your own subject: hooks (stop the scroll), turns (bring the product in), proofs (show it is true) and calls to action. Returns each one's ref, role, length, how it moves, why it works and the slots to fill. Filter by role (${MOMENT_ROLES.join(", ")}), a mechanic, a slot kind, or describe what you need in words (ranked). Then motion_moment for one's full spec, and motion_film to put several on a timeline.`,
      inputSchema: { query: z.string().optional().describe('Words, ranked: "typing a question", "customer quote", "numbers counting".'), role: z.enum(MOMENT_ROLES).optional(), mechanic: z.enum(MOMENT_MECHANICS).optional(), slot: z.enum(SLOT_KINDS).optional().describe("Moments that take this kind of thing from you (logo, stat, screenshot, quote …).") },
    },
    async ({ query, role, mechanic, slot }) => {
      try {
        const hits = queryMoments(lib().items, { search: query, role, mechanic, slot, limit: query ? 12 : undefined });
        return text(hits.length ? hits.map((h) => `${momentLine(h.item)}\n  why: ${h.item.moment.why}`).join("\n") : "No moments match.");
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_moment",
    { title: "A moment's spec", description: "Everything about one moment: what it shows, why it works, the slots that are yours to fill (with the example each ships with and how much it holds), its options, its timeline of named beats, when it settles and how long it holds (measured from its own frames), and what moves when. `sheet: true` adds a contact sheet image; `code: true` its source.", inputSchema: { moment: z.string().describe('A moment: "moments/stat-punch" or "stat-punch".'), aspect: z.string().optional(), style: z.string().optional(), sheet: z.boolean().optional(), code: z.boolean().optional() } },
    async ({ moment, aspect, style, sheet, code }) => {
      try {
        const item = findItem(moment, lib());
        if (!isMoment(item)) return failure(new Error(`${item.ref} is a graphic, not a moment (motion_moments lists them)`));
        const opts = { ...(aspect ? { aspect: parseAspect(aspect) } : {}), ...(style ? { style: styleOf(style) } : {}) };
        const spec = await momentSpec(item, opts);
        const body = `${describeMoment(spec)}${code ? `\n\nSource:\n${item.code}` : ""}`;
        if (!sheet) return text(body);
        const r = await renderSheet(item, opts);
        return { content: [{ type: "image" as const, data: r.png.toString("base64"), mimeType: "image/png" }, { type: "text" as const, text: body }] };
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_scene",
    {
      title: "A scene of your own to start from",
      description: `A film is written scene by scene. This returns a staged, working frame(t, $) program of one kind — ${SCENE_KINDS.map((k) => `${k} (${SCENE_KIND_NOTES[k]})`).join("; ")} — on the director's kit (direct($, t): motion_api lists it). It is a starting point, not the scene: rewrite it for the subject — its real screen, words and numbers; where things sit; what the camera does — then put it in the film as { "id", "code": "<the program>", "placement": "full", "duration" } (or save it and use "program": "scenes/<id>.js"). \`from\` returns a library graphic's own source instead, to open and change.`,
      inputSchema: { kind: z.enum(SCENE_KINDS).optional().describe("Default: open."), from: z.string().optional().describe('A library item whose source to return instead: "moments/stat-punch".') },
    },
    async ({ kind, from }) => {
      try {
        if (from) {
          const item = findItem(from, lib());
          return text(`${item.ref} — its source (props in item.json: motion_info ${item.ref}). Change anything; as a scene of your own it draws from $.data what the film gives as "props".\n\n${item.code}`);
        }
        const k = kind ?? "open";
        const code = readFileSync(join(packsDir(), "..", "templates", "scene", `${k}.js`), "utf8");
        return text(`A ${k} scene to rewrite (${SCENE_KIND_NOTES[k]}); about ${SCENE_KIND_SECONDS[k]} s. Delete its first line once it is yours.\n\n${code}`);
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_film",
    {
      title: "Make a film: scenes on one timeline",
      description: `A film is scenes on one timeline, rendered as one video with one sound track. Write the scenes that carry the subject (motion_scene starts one; the director's kit is in motion_api) and direct any library graphic you use: { "volito": 1, "aspect": "16:9", "style": "premiere", "shared": "scenes/shared.js", "images": { "logo": "logo.svg" }, "sound": { "bed": "Dm" }, "scenes": [ { "id": "hook", "program": "scenes/hook.js", "placement": "full", "duration": 5 }, { "id": "ask", "code": "function frame(t, $) { const D = direct($, t); … }", "placement": "full", "duration": 8, "transition": "zoom" }, { "id": "stat", "item": "moments/stat-punch", "props": {…}, "camera": [{ "t": 0, "zoom": 1.5, "at": [50, 42] }] }, { "id": "chart", "item": "data/bar-race", "start": "stat.start + 0.6", "box": [54, 14, 40, 72], "radius": 28, "keys": [{ "t": 0, "x": 6, "op": 0 }, { "t": 0.6, "x": 0, "op": 1 }] } ] }. On any scene: "camera" (framings in time — zoom about a point "at" in % of the scene), "box" ([x, y, w, h] in % of the frame: drawn there, laid out for that shape, over the scene under it; "radius" rounds it, "bare" leaves out its own ground) and "keys" (the whole scene moved: x, y in %, s, r, op). check also reads the film as a whole: scenes that are library graphics exactly as they ship, a scene small in an empty frame, a run of scenes each staged as a centred block. Full-frame scenes follow one another; overlays ride on top; a start is seconds or a place on another scene ("hook", "hook - 0.4", "turn.start + 1"). Transitions the film draws: ${MIX_KINDS.map((k) => `${k} (${MIX_NOTES[k]})`).join("; ")}; or { "item": "transitions/ink" }. Actions: validate (shape, every scene's props, the timeline, and any moment slot still on its example), timeline, preview (a contact sheet of every scene and transition, as an image), still (one frame at t), check (validate plus every scene's own check and layout audit), render (a file; mp4 by default).`,
      inputSchema: {
        film: z.union([z.string(), z.record(z.string(), z.unknown())]).describe("A path to a film .json, or the film itself"),
        action: z.enum(["validate", "timeline", "preview", "still", "check", "render"]).optional().describe("Default: validate."),
        t: z.number().optional().describe("still: seconds into the film."),
        out: z.string().optional().describe("render / still: the file to write."),
        format: z.enum(VIDEO_FORMATS).optional(),
        width: z.number().int().min(16).max(8192).optional(),
        fps: z.number().int().min(1).max(120).optional(),
        sound: z.boolean().optional().describe("render: mux the film's sound even when the film file does not ask for it."),
        motionBlur: z.boolean().optional().describe("render: a camera's shutter — fast movers and transitions streak, still things stay sharp."),
      },
    },
    async (a) => {
      try {
        const loaded = loadFilm(a.film as string | Record<string, unknown>);
        const action = a.action ?? "validate";
        if (action === "validate" || action === "timeline") {
          const rep = validateFilm(loaded.film, { dir: loaded.dir, lib: lib() });
          return text(`${rep.ok ? "Valid." : "Not valid."}\n${describeFilmCheck(rep)}`);
        }
        if (action === "check") return text(describeFilmCheck(await checkFilm(loaded, lib())));
        if (action === "preview") {
          const r = await renderFilmSheet(loaded, lib());
          return { content: [{ type: "image" as const, data: r.png.toString("base64"), mimeType: "image/png" }, { type: "text" as const, text: `frames at ${r.times.map((t) => `${t.toFixed(2)}s`).join(", ")}${warnings(r.warnings)}` }] };
        }
        if (action === "still") {
          const fs = await openFilm(loaded, lib(), { ...(a.width ? { width: a.width } : {}) });
          try {
            const r = await renderFilmStill(fs, a.t ?? fs.duration / 2, a.out);
            return { content: [{ type: "image" as const, data: r.data.toString("base64"), mimeType: "image/png" }, { type: "text" as const, text: `${r.file ?? "film"} · ${r.width}×${r.height} at ${r.t.toFixed(2)} s of ${fs.duration.toFixed(2)} s\n${timelineText(fs.timeline)}` }] };
          } finally {
            await closeFilm(fs);
          }
        }
        const r = await renderFilm(loaded, lib(), { ...(a.format ? { format: a.format as VideoFormat } : {}), ...(a.out ? { out: a.out } : { outDir: "motion-renders" }), ...(a.fps ? { fps: a.fps } : {}), ...(a.width ? { width: a.width } : {}), ...(a.sound ? { sound: true } : {}), ...(a.motionBlur ? { motionBlur: true } : {}) });
        return text(`Rendered ${r.file}\n${r.format} · ${r.scenes} scenes · ${r.width}×${r.height} · ${r.fps} fps · ${r.duration.toFixed(2)} s · ${r.frames} frames${r.bytes ? ` · ${(r.bytes / 1e6).toFixed(1)} MB` : ""}${r.sound ? ` · sound: ${r.sound.cues.length} cues${r.sound.bed ? ` on a ${r.sound.bed.key} ${r.sound.bed.mode} bed` : ""}` : ""} · took ${(r.ms / 1000).toFixed(1)} s${warnings(r.warnings)}`);
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_api",
    { title: "Program API", description: "How to write your own graphic: the frame(t, $) contract, the whole $ runtime (timing, motion, text, shapes, cards, charts, art styles, brand colours and faces) and how items and packs are laid out. Read before passing `code`.", inputSchema: {} },
    async () => text(`${MG_API_REFERENCE}\n\n${LIBRARY_GUIDE}\n\n${MOTION_GUIDE}\n\n${SOUND_GUIDE}\n\n${AUTHORING_GUIDE}`),
  );

  return server;
}

export async function runMcpServer(opts: { packs?: string[] } = {}): Promise<void> {
  const server = createMcpServer(opts);
  await server.connect(new StdioServerTransport());
}
