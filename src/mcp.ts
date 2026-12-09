/**
 * The MCP server: Volito as tools an agent can call — find a graphic, read its props, see
 * it (a contact sheet comes back as an image), check it, render it to a file. An agent can also
 * write its own program against the API (motion_api) and preview, check and render that the same
 * way, with footage, pictures and audio by name (graded, cut out, with effects) and soundtracks under it.
 * Runs on stdio:  volito mcp   (claude mcp add volito -- npx -y volito mcp)
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { BUILTIN_STYLES, MG_API_REFERENCE } from "./engine.js";
import { AUTHORING_GUIDE, LIBRARY_GUIDE, MEDIA_GUIDE, MOTION_GUIDE } from "./guide.js";
import type { AudioTrack } from "./media.js";
import { DIRECTIONS, EASES, HITS, IDLES, MOODS, MOVES, MOVE_NOTES, ORDERS, ORIGINS, SPLITS } from "./kit.js";
import { ASPECT_NAMES, CATEGORIES, type MotionItem, customItem, describeItem, parseAspect } from "./pack.js";
import { checkItem, describeReport } from "./node/check.js";
import { normalizeWords, readWords } from "./node/inputs.js";
import { type Library, findItem, library, searchItems } from "./node/packs.js";
import { packageVersion, packsDir } from "./node/paths.js";
import { formatIssues, itemOfSpec, specToOptions, validateSpec } from "./node/spec.js";
import { loadAnySpec } from "./node/bundle.js";
import { describeReview, reviewItem } from "./node/review.js";
import { formatLint, lintPaths, lintProgram, lintSpec, parseWithVm, shouldBlockRender } from "./lint/node.js";
import { meaningConsent, searchCatalog } from "./node/meaning-model.js";
import { FORMAT_NOTES, type RenderOptions, VIDEO_FORMATS, type VideoFormat, renderSheet, renderStill, renderVideo } from "./node/render.js";

const source = {
  item: z.string().optional().describe('A pack item: "essentials/lower-third", or its id "lower-third" (motion_list shows them). Give this or `code`.'),
  code: z.string().optional().describe("Your own program: plain JavaScript defining function frame(t, $) that returns SVG markup (see motion_api). Give this or `item`."),
  placement: z.enum(["overlay", "full"]).optional().describe("For `code`: overlay (transparent, over footage) or full (draws its own ground)."),
  media: z
    .record(z.string(), z.string())
    .optional()
    .describe('Footage, pictures, audio and .cube LUTs by name → file or URL, for $.video(name, …), $.image(name, …), $.audio(name) and lut: "name" (motion_api: Media). Footage plays frame-exact with its own sound.'),
  images: z.record(z.string(), z.string()).optional().describe("Pictures by name → file or URL (the same as `media`), drawn with $.image(name, …) or put on a three.js mesh with threeImage($, name)."),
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
  duration: z.union([z.number().positive(), z.string()]).optional().describe("Seconds (the item's default when omitted), or a media name: as long as that footage or audio."),
  audio: z
    .array(z.union([z.string(), z.object({ src: z.string(), volume: z.number().optional(), from: z.number().optional(), start: z.number().optional(), end: z.number().optional(), until: z.number().optional(), rate: z.number().optional(), pitch: z.number().optional(), loop: z.boolean().optional(), fadeIn: z.number().optional(), fadeOut: z.number().optional() })]))
    .optional()
    .describe('Soundtracks under the whole graphic: a file, URL or media name, or { src, volume (1), from, start, end, until, rate, pitch, loop, fadeIn, fadeOut } in seconds.'),
  mute: z.boolean().optional().describe("No sound at all: not footage's own, not $.audio, not the soundtracks."),
  words: z.array(z.object({ w: z.string(), s: z.number(), e: z.number() })).optional().describe("Words spoken over the graphic with their start/end seconds — text lands on them."),
  wordsFile: z.string().optional().describe("A transcript file instead of `words` ([{w,s,e}] or Whisper JSON)."),
  beats: z.record(z.string(), z.number()).optional().describe('Named moments to move, e.g. { "in": 0.4, "out": -0.6 } (negative counts from the end).'),
  motion: z
    .record(z.string(), z.record(z.string(), z.unknown()))
    .optional()
    .describe('How each part moves — keys are part names from motion_info, or "*" for every part: { "*": { "ease": "bouncy" }, "name": { "in": "typewriter" }, "plate": { "in": "iris", "out": "wipe", "from": "right" }, "role": { "emphasis": "pulse@2" } }. Settings: in, out (moves from motion_moves), ease, dur, outDur, from, outFrom, distance, blur, idle, emphasis, keys, delay, at, outAt, intensity, origin, split, order, stagger, outStagger, offset ({ "x": 40, "y": -20 }: moves the part, px at 1080).'),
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
  media?: Record<string, string>;
  audio?: Array<string | AudioTrack>;
  mute?: boolean;
  three?: "svg" | "webgl" | "gpu";
  props?: Record<string, unknown>;
  style?: string;
  colors?: Record<string, string>;
  aspect?: string;
  duration?: number | string;
  words?: Array<{ w: string; s: number; e: number }>;
  wordsFile?: string;
  beats?: Record<string, number>;
  out?: string;
};

function pick(lib: Library, a: Args): MotionItem {
  if (a.spec) return itemOfSpec(loadAnySpec(a.spec), lib);
  if (a.code?.trim()) return customItem(a.code, { placement: a.placement, duration: typeof a.duration === "number" ? a.duration : undefined });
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
    ...(typeof a.duration === "number" ? { duration: a.duration } : typeof a.duration === "string" && a.duration ? { durationFrom: a.duration } : {}),
    ...(words?.length ? { words } : {}),
    ...(a.beats ? { beats: a.beats } : {}),
    ...(a.motion ? { motion: a.motion } : {}),
    ...(a.mood ? { mood: a.mood } : {}),
    ...(a.seed !== undefined ? { seed: a.seed } : {}),
    ...(a.speed ? { speed: a.speed } : {}),
    ...(a.three ? { three: a.three } : process.env.VOLITO_THREE === "webgl" || process.env.VOLITO_THREE === "gpu" ? { three: process.env.VOLITO_THREE } : {}),
    // Files stay files (footage is never inlined): the Node API reads and measures them.
    ...(a.images || a.media || base.media ? { media: { ...(base.media ?? {}), ...(a.images ?? {}), ...(a.media ?? {}) } } : {}),
    ...(a.audio?.length || base.audio?.length ? { audio: [...(base.audio ?? []), ...(a.audio ?? []).map((t) => (typeof t === "string" ? { src: t } : t))] } : {}),
    ...(a.mute ? { mute: true } : {}),
  };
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
    "Volito renders brand-aware motion graphics to video files with alpha. You write them: a graphic is a frame(t, $) program that draws one SVG frame, and motion_api is everything it can call.",
    "A piece ABOUT a subject (a product video, a launch video, an ad, an explainer, a title sequence, a scene of one) is written, never assembled: no library graphic knows the subject, and a piece made of ready-made graphics with new words in them looks like every other one. Read the subject first (its real screen, its real words, its real numbers; nothing invented), write a storyboard with one line a scene (what is on screen, where it sits, what moves, how it hands over), then write ONE program: each scene a function of its own time, put in order by the director's kit with a transition into each — const D = direct($, t); return D.scenes([{ id, dur, draw: (t, $) => markup, in: \"zoom\" }, …]). The kit is a lit stage, boxes to lay the frame out in, a camera that frames any box and travels (D.camera), any value keyed in time (D.tween), any markup posed (D.pose), headlines set by measurement and a product's screen piece by piece (D.window, D.ui.field, D.ui.timeline, D.cursor). Stage every scene differently and keep something big in every frame. Its length is read from its scenes; motion_check audits every scene and says how the piece is staged; motion_preview shows each one.",
    "A standard overlay for someone's footage (a lower third, a caption, a chart of their numbers, a subscribe button) is in the packs: motion_list or motion_search finds it, motion_info gives its props and parts, and any item's source (motion_info with code: true) is there to read before writing something like it.",
    packs.length ? `${total} graphics in ${packs.length} packs: ${packs.map((p) => `${p.id} (${p.entries.length})`).join(", ")}; motion_list says what each one is.` : "",
    "Look before rendering: motion_lint first (mistakes in your code or spec read without running it, each with its line and the fix, in milliseconds), then motion_preview (a contact sheet image), motion_check, motion_review (timing and 9:16 safe zones), then motion_render to a file.",
    "Motion is open-ended: any part takes any move, ease, idle, emphasis or keyframes (motion_moves lists them) through `motion`, and `mood` + `seed` give a new choreography for every seed.",
    "The preview, still, check, review and render tools take your own `code`, an `item`, or a Graphic spec (`spec`: a .json file with \"volito\": 1, or a .volito bundle) that keeps the whole recipe; motion_validate checks a spec before rendering.",
    "motion_check also audits the layout of settled frames: labels off centre in their pills, icons not level with text, text past an edge, over other text, off the frame or hard to read. Fix what it reports before rendering; in your own code centre text with midY / textMid / stackY and pick colours with readable (motion_api).",
    "Graphics take media by name (`media`): $.video plays footage frame-exact with its own sound, $.image draws pictures, $.audio plays sound, and each takes a grade (presets or exposure, contrast, curves, levels…), effects (grain, bloom, blur, halftone, glitch…), a .cube LUT, a chroma key, or the subject cut out of its background (motion_api: Media). `audio` lays soundtracks under it all; renders mix it all into the video. motion_probe says what a file is; motion_cutout writes a transparent cutout or a matte of footage or a picture.",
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
        audioOut: z.string().optional().describe("Also write the sound alone to this .wav (for an editor's timeline, next to a ProRes overlay)."),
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
          ...(a.audioOut ? { audioOut: a.audioOut } : fromSpec?.audioOut ? { audioOut: fromSpec.audioOut } : {}),
        });
        return text(`Rendered ${r.file}\n${r.format} · ${r.width}×${r.height} · ${r.fps} fps · ${r.duration.toFixed(2)} s · ${r.frames} frames${r.bytes ? ` · ${(r.bytes / 1e6).toFixed(1)} MB` : ""}${r.audio ? ` · sound: ${r.audio.segments} stretch${r.audio.segments === 1 ? "" : "es"}, peak ${r.audio.peak.toFixed(2)}${r.audio.muxed ? "" : " (not in the file)"}${r.audio.file ? ` → ${r.audio.file}` : ""}` : ""} · took ${(r.ms / 1000).toFixed(1)} s${warnings(r.warnings)}`);
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_probe",
    {
      title: "What a piece of media is",
      description: "Measures a file or URL the way a render reads it: footage (size as shown, length, frame rate, sound and its channels, alpha), audio (length, channels), a picture (size, alpha) or a .cube LUT. Use it to lay footage out and time a graphic to it before writing code.",
      inputSchema: { src: z.string().describe("A file path (relative to the server's working folder) or a URL.") },
    },
    async ({ src }) => {
      try {
        const { loadMediaSource } = await import("./node/media.js");
        const m = await loadMediaSource("media", src);
        return text(JSON.stringify({ file: m.file ?? m.src, ...m.info, ...(m.rate ? { rate: m.rate } : {}) }, null, 2));
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_cutout",
    {
      title: "Cut out a subject or key a screen",
      description:
        "Writes a cutout of footage or a picture: the subject lifted off its background (Apple Vision, on macOS: people, animals, things) or a coloured screen keyed out (anywhere; the same key a graphic's key option draws). Footage becomes ProRes 4444 .mov with alpha and its own sound (or .webm, or a folder of PNG frames); a picture becomes a .png. With matte: true it writes the matte alone (white is the subject; .mp4 for footage), which any graphic takes as matte: \"name\". Inside a graphic, cutout: true on $.video/$.image does the same per frame without a file.",
      inputSchema: {
        src: z.string().describe("Footage or a picture: a file or URL."),
        out: z.string().optional().describe("Where to write it (.mov, .webm, .mp4 for a matte, .png for a picture, or a folder for PNG frames). Default: next to where the server runs, <name>-cutout.mov / -matte.mp4 / -cutout.png."),
        matte: z.boolean().optional().describe("Write the matte instead of the cutout."),
        key: z.union([z.string(), z.object({ color: z.string().optional(), threshold: z.number().optional(), softness: z.number().optional(), spill: z.number().optional() })]).optional().describe('Key a screen instead of finding the subject: "green", "blue", a hex colour, or { color, threshold (0.08), softness (0.16), spill (1) }.'),
        subject: z.enum(["any", "person"]).optional().describe("Who stays when the subject is found: anything prominent (default, macOS 14+) or people only."),
        smooth: z.boolean().optional().describe("Steady the matte across frames (default true)."),
        from: z.number().optional().describe("Start of the stretch of footage, seconds."),
        to: z.number().optional().describe("End of the stretch, seconds."),
        width: z.number().int().min(16).max(8192).optional().describe("Scale it to this width."),
      },
    },
    async (a) => {
      try {
        const { cutout } = await import("./node/cutout.js");
        const r = await cutout(a.src, { ...(a.out ? { out: a.out } : {}), ...(a.matte ? { matte: true } : {}), ...(a.key ? { key: a.key } : {}), ...(a.subject ? { subject: a.subject } : {}), ...(a.smooth === false ? { smooth: false } : {}), ...(a.from !== undefined ? { from: a.from } : {}), ...(a.to !== undefined ? { to: a.to } : {}), ...(a.width ? { width: a.width } : {}) });
        return text(`Wrote ${r.file}\n${r.output} (${r.method === "key" ? "keyed" : "subject found"}) · ${r.width}×${r.height}${r.source === "video" ? ` · ${r.frames} frames · ${r.duration.toFixed(2)} s${r.audio ? " · with its sound" : ""}` : ""} · took ${(r.ms / 1000).toFixed(1)} s${warnings(r.warnings)}`);
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_validate",
    {
      title: "Validate a Graphic spec",
      description: 'Checks a Graphic spec before rendering: its shape, the item it names, files it points at, props against the item (lengths, types, choices), motion parts, aspect and length. A spec is one JSON document for one graphic: { "volito": 1, "item": "lower-third" (or "code" / "program"), "props": {…}, "style": "ember", "aspect": "9:16", "motion": {…}, "mood", "seed", "media": { "talk": "talk.mp4" }, "audio": ["music.mp3"], "duration": "talk" }. Pass it inline or as a file path; then render it with motion_render { spec: "path" }.',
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
    "motion_lint",
    {
      title: "Lint programs, specs and items",
      description:
        "Finds mistakes before anything renders, each with a stable rule code, its line and column, and a fix: names the sandbox takes away (fetch, setTimeout, window, performance), Math.random and Date, $ helpers that do not exist (did you mean), state kept between frames, fonts Volito does not ship, motion names the kit does not know, media names a spec does not give, SVG/CSS animation that never plays, remote URLs, and a spec's fields, item, props, motion, style and files. Give `code` (a program), `spec` (a spec object or JSON text), or `path` (a file or a folder: every spec, program, item and pack under it). Errors fail or draw something else; warnings render, not as written. Run it after writing or editing, before motion_render.",
      inputSchema: {
        code: z.string().optional().describe("A frame(t, $) program to lint"),
        spec: z.union([z.string(), z.record(z.string(), z.unknown())]).optional().describe("A Graphic spec: the object, or its JSON text (a path goes in `path`)"),
        path: z.string().optional().describe("A file or folder to lint (specs, .js programs, item folders, packs); the current folder when nothing is given"),
        media: z.array(z.string()).optional().describe("For `code`: the media names it may use (then other names are errors)"),
        strict: z.boolean().optional().describe("Count warnings as failures"),
      },
    },
    async (a) => {
      try {
        const result =
          a.code !== undefined
            ? lintProgram(a.code, { parse: parseWithVm, ...(a.media ? { media: a.media } : {}) })
            : a.spec !== undefined
              ? lintSpec(typeof a.spec === "string" ? a.spec : JSON.stringify(a.spec, null, 2), { items: lib().items, parse: parseWithVm, exists: (p) => existsSync(resolve(p)) })
              : lintPaths([a.path ?? "."], { lib: lib() });
        const blocked = shouldBlockRender(result, { strict: !!a.strict });
        const head = blocked ? "Fix these before rendering." : result.warningCount ? "No errors; the warnings render, but not as written." : "Clean.";
        return text(`${head}\n\n${formatLint(result, { verbose: true })}`);
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_search",
    { title: "Search graphics", description: "The closest graphics to what you describe, best first. By meaning on this machine when the person you work for has set it up (it finds graphics by what they do, not only by their words), else by word match: words with their relatives (stat finds number, counter, metric), compounds both ways (count down, countdown), rare words weighing more. Use it before writing your own program.", inputSchema: { query: z.string().describe('What you need, in plain words: "someone typing a question", "logo at the end", "a number that counts up".'), limit: z.number().int().min(1).max(30).optional() } },
    async ({ query, limit }) => {
      try {
        // By meaning when its model is on this machine (a person agreed to the download); never downloads from here.
        const found = searchCatalog(lib().items, query, { limit: limit ?? 10 });
        const how = found.tier === "on-device" ? `Searched by meaning, on this machine (top score ${found.topScore}).` : `Word match.${meaningConsent() === undefined ? " Meaning search is not set up: it needs a one-time download only the person you work for can agree to (volito search --on-device)." : ""}`;
        return text(found.hits.length ? `${found.hits.map((h) => `${h.item.ref} · ${h.item.placement} · ${h.item.duration.default}s — ${h.item.name}: ${h.item.description}`).join("\n")}\n\n${how}` : `Nothing close. Try other words, or motion_list. (${how})`);
      } catch (err) {
        return failure(err);
      }
    },
  );

  server.registerTool(
    "motion_api",
    { title: "Program API", description: "How to write your own graphic: the frame(t, $) contract, the whole $ runtime (timing, motion, text, shapes, cards, charts, art styles, brand colours and faces), footage, pictures and audio (grades, effects, cutouts, keys) and how items and packs are laid out. Read before passing `code`.", inputSchema: {} },
    async () => text(`${MG_API_REFERENCE}\n\n${LIBRARY_GUIDE}\n\n${MEDIA_GUIDE}\n\n${MOTION_GUIDE}\n\n${AUTHORING_GUIDE}`),
  );

  return server;
}

export async function runMcpServer(opts: { packs?: string[] } = {}): Promise<void> {
  const server = createMcpServer(opts);
  await server.connect(new StdioServerTransport());
}
