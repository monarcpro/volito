/**
 * volito — the command line: find a graphic, fill it with your words and brand, render it.
 *
 *   volito list
 *   volito info lower-third
 *   volito render lower-third --prop name="Priya Sharma" --prop role="Product designer" --style ember --out priya.mov
 *   volito still title-card --aspect 9:16 --t 1.2 --out frame.png
 *   volito sheet stat --prop value=3.2 --prop suffix=×
 *   volito check ./my-graphic.js
 *   volito render ./my-graphic.js --media talk=talk.mp4 --audio music.mp3 --duration talk
 *   volito cutout talk.mp4            (the speaker lifted off the background, as ProRes 4444 with alpha)
 *   volito mcp            (an MCP server on stdio for Claude Code, Cursor, …)
 */
import { availableParallelism } from "node:os";
process.env.UV_THREADPOOL_SIZE ??= String(Math.max(4, Math.min(16, availableParallelism())));
// Output piped into head/less that closes early is not an error.
process.stdout.on("error", (e: NodeJS.ErrnoException) => {
  if (e.code === "EPIPE") process.exit(0);
});

import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { AUTHORING_GUIDE, LIBRARY_GUIDE, MEDIA_GUIDE, MOTION_GUIDE } from "./guide.js";
import type { AudioTrack } from "./media.js";
import { BUILTIN_STYLES, MG_API_REFERENCE } from "./engine.js";
import { ASPECT_NAMES, type BuildOptions, CATEGORIES, type MotionItem, MotionError, describeItem, parseAspect } from "./pack.js";
import { DIRECTIONS, EASES, HITS, IDLES, MOODS, MOVES, MOVE_NOTES, ORDERS, ORIGINS, SPLITS, type MotionInput, parseMotionArgs } from "./kit.js";
import { checkItem, describeReport } from "./node/check.js";
import { THREE_MODES, type ThreeMode } from "./node/three-gl.js";
import { readStyleArg, readWords } from "./node/inputs.js";
import { findItem, library, searchItems } from "./node/packs.js";
import { packageVersion, packsDir } from "./node/paths.js";
import { REGISTRY_HOW_NOTES, describeRegistryEntry, registryEntry, registryMap, registryProblems, registryTally } from "./node/registry.js";
import { FILMS_ARCHIVED, type LoadedSpec, SOUND_REMOVED, formatIssues, isSpecFile, itemOfSpec, loadSpecFile, specFrom, specToOptions, validateSpec } from "./node/spec.js";
import { specJsonSchema } from "./spec.js";
import { bundleSpec, isBundleFile, loadBundleFile } from "./node/bundle.js";
import { CUT_KINDS } from "./cuts.js";
import { rankItems } from "./search.js";
import { LINT_RULES, formatLint, lintPaths, shouldBlockRender } from "./lint/node.js";
import { ToolEvents, acquireProjectLock, mediaTypeOf, readToolContext } from "./node/tool-context.js";
import { MEANING_MODEL, MEANING_MODEL_BYTES, installMeaningModel, meaningConsent, meaningModelInstalled, searchCatalog, setMeaningConsent } from "./node/meaning-model.js";
import { FORMAT_NOTES, type RenderOptions, VIDEO_FORMATS, type VideoFormat, renderSheet, renderStill, renderVideo } from "./node/render.js";

const HELP = `Volito ${packageVersion()} — brand-aware, voice-synced motion graphics as code

Usage: volito <command> [item] [options]

Commands
  init [--agent a,b] [--dry-run] [--force]        set this project up for Claude Code, Cursor, VS Code or Codex:
                                                  the MCP server in each agent's config and the Volito skill
  doctor [--json]                                 what is ready: Node, FFmpeg and its formats, fonts, agents
  review <item> [--aspect a] [--out dir]          check it, measure its timing and 9:16 safe zones, and write a
                                                  contact sheet per aspect with a report (review.md)
  spec <item> [options] [--out g.volito.json]     write the options as a Graphic spec, a file any command takes
  bundle <spec.json> [--out g.volito]             the spec and every file it uses (DESIGN.md, program, transcript,
                                                  images) in one file any command takes
  lint [paths…] [--strict] [--json] [--verbose]   find mistakes in specs, programs, items and packs before they
                                                  render: file, line, column, a rule code and a fix (--rules lists
                                                  every rule). Exits 1 on errors (and on warnings with --strict)
  validate <spec.json> [--strict] [--json]        check a spec against its item before rendering
  schema                                          the Graphic spec's JSON Schema
  search <words> [--json] [--limit n]             the closest graphics to what you describe, best first: by word
                                                  match, or by meaning on this machine once its model is here
                                                  (--on-device sets it up: a one-time 31 MB download, asked first;
                                                  --yes is the person's yes; --tier words forces word match)
  registry [name | words] [--json]                the registry: other names a graphic is known by, and what does
                                                  that job here; a registry name works wherever an item goes
  list [--search words] [--category c] [--json]   the graphics in the packs
  info <item> [--json] [--code]                   what an item is and every prop it takes
  styles [--json]                                 the built-in brand styles
  moves [--json]                                  every move, ease, idle, hit and mood the motion settings take
  render <item> [--out file] [--format f]         render to video (ProRes 4444 .mov by default)
  still <item> [--t seconds] [--out file.png|.svg] one frame
  sheet <item> [--out sheet.png]                  frames across its time in one picture
  probe <file|URL> [--json]                       what a piece of media is: size, length, frame rate, sound, alpha
  cutout <footage|picture> [--out file]           the subject lifted off its background (macOS), or --key a green
                                                  screen (anywhere): ProRes 4444 .mov with alpha (sound kept),
                                                  .webm, PNG frames or a .png; --matte writes the matte alone
  check <item|file.js> [--aspect a]               run it at every aspect and report problems
  add <item> [--dir ./motion]                     copy an item's source into your project to edit (also: eject)
  new <id> [--dir ./motion]                       start a new item from a template
  api                                             the program API (for writing your own graphics)
  guide                                           how items and packs are written
  mcp                                             run the MCP server on stdio

An item is "pack/id" (essentials/lower-third), its id alone (lower-third), an item folder, a .js program, or a
Graphic spec (.json with "volito": 1); options given on the command line win over the spec's.
A graphic is as long as it needs to be (--duration, to 600 s). A long piece — a launch video, an explainer —
is one program you write: each scene is a function, and the director's kit puts them in order with a
transition into each (D.scenes; volito api lists the kit and the transitions). Its length is read from its
scenes, check audits every scene and sheet shows each one.

Options
  --prop name=value      set a prop (repeat it); lists take "a; b; c" or JSON
  --props <json|file>    every prop at once
  --media name=path      footage, a picture, audio or a .cube LUT by name, for $.video, $.image, $.audio and
                         lut: "name" (a file or URL; repeat it). --image name=path is the same, and fills an image prop
  --audio <file|name>    a soundtrack under the graphic (repeat it): a file, URL or media name, or JSON
                         ('{"src":"music.mp3","volume":0.6,"loop":true,"fadeOut":2}')
  --audio-volume <x> --audio-fade <s> --audio-start <s> --audio-loop   how the --audio files given by name play
  --mute                 no sound at all: not the footage's own, not $.audio, not the soundtracks
  --audio-out <file.wav> also write the mix alone (for an editor's timeline, next to a ProRes overlay)
  --style <name|DESIGN.md> a built-in style (${BUILTIN_STYLES.map((s) => s.name).join(", ")}) or your DESIGN.md
  --accent #hex --accent2 #hex --ink #hex --paper #hex --mode dark|light --display Font:900 --text Font:600
  --aspect <a>           ${ASPECT_NAMES.join(", ")} or WIDTHxHEIGHT (16:9)
  --duration <s|name>    seconds (the item's default), or a media name: as long as that footage or audio
  --fps <n>              frames per second (30)
  --width <px>           output width (the canvas width)
  --bg <#hex|transparent> a ground under the graphic (formats without alpha default to black)
  --words <file.json>    a transcript ([{w,s,e}] or Whisper JSON): text lands on its words
  --offset <s>           where the graphic starts in that transcript
  --beat name=seconds    move a named moment (negative counts from the end)
  --motion part.key=value  how a part moves (repeat): name.in=pop, *.ease=bouncy, plate.out=wipe,
                         role.emphasis=pulse@2, title.split=letters, name.keys='[{"t":0,"x":-200},{"t":1,"x":0}]',
                         name.offset=40,-20 (moves the part, px at 1080)
                         ("in=pop" alone means every part; "volito info <item>" lists the parts)
  --mood <m>             a choreography: ${MOODS.join(", ")}
  --seed <n>             a new choreography for every number (with or without a mood)
  --speed <x>            every move faster (2) or slower (0.5)
  --motion-blur          a camera's shutter: fast movers streak along their path, what holds still stays sharp
  --shutter <deg>        how long it stays open, in degrees of a frame (180) · --blur-samples <n> moments a frame (12)
  --from <s> --to <s>    render only this stretch
  --no-layout            check: skip the layout audit · --strict-layout: its warnings fail the check
  --three <how>          three.js scenes (renderThree): svg (default; in the sandbox, no GPU), webgl (three.js's
                         WebGLRenderer in headless Chrome, software — same pixels everywhere) or gpu (on the
                         graphics card); also VOLITO_THREE. "volito doctor" says whether a Chrome is found
  --packs <dir>          more packs (also VOLITO_PACKS)
  --format <f>           render: ${VIDEO_FORMATS.join(", ")} · still: png, svg
  --json                 machine-readable output

Cutout
  --key <colour>         key a screen out: green, blue or a hex colour (--threshold 0.08 --softness 0.16 --spill 1)
  --subject any|person   who stays when the subject is found: anything prominent (macOS 14+), or people only
  --matte                write the matte (white is the subject) · --no-smooth: no steadying across frames
  --from <s> --to <s>    a stretch of the footage · --width <px> scaled · --out file.mov | .webm | .mp4 | .png | folder

Formats
${VIDEO_FORMATS.map((f) => `  ${f.padEnd(5)} ${FORMAT_NOTES[f]}`).join("\n")}
`;

const OPTIONS = {
  prop: { type: "string", multiple: true },
  props: { type: "string" },
  image: { type: "string", multiple: true },
  media: { type: "string", multiple: true },
  video: { type: "string", multiple: true },
  audio: { type: "string", multiple: true },
  "audio-volume": { type: "string" },
  "audio-fade": { type: "string" },
  "audio-start": { type: "string" },
  "audio-loop": { type: "boolean" },
  mute: { type: "boolean" },
  "audio-out": { type: "string" },
  key: { type: "string" },
  threshold: { type: "string" },
  softness: { type: "string" },
  spill: { type: "string" },
  subject: { type: "string" },
  matte: { type: "boolean" },
  "no-smooth": { type: "boolean" },
  style: { type: "string" },
  accent: { type: "string" },
  accent2: { type: "string" },
  ink: { type: "string" },
  paper: { type: "string" },
  surface: { type: "string" },
  mode: { type: "string" },
  display: { type: "string" },
  text: { type: "string" },
  mono: { type: "string" },
  aspect: { type: "string" },
  duration: { type: "string" },
  fps: { type: "string" },
  width: { type: "string" },
  bg: { type: "string" },
  words: { type: "string" },
  offset: { type: "string" },
  beat: { type: "string", multiple: true },
  motion: { type: "string", multiple: true },
  mood: { type: "string" },
  seed: { type: "string" },
  speed: { type: "string" },
  packs: { type: "string", multiple: true },
  sound: { type: "boolean" },
  bed: { type: "string" },
  "sound-level": { type: "string" },
  "sound-out": { type: "string" },
  three: { type: "string" },
  "motion-blur": { type: "boolean" },
  shutter: { type: "string" },
  "blur-samples": { type: "string" },
  from: { type: "string" },
  to: { type: "string" },
  "no-layout": { type: "boolean" },
  "strict-layout": { type: "boolean" },
  format: { type: "string" },
  out: { type: "string" },
  t: { type: "string" },
  times: { type: "string" },
  cols: { type: "string" },
  dir: { type: "string" },
  search: { type: "string" },
  category: { type: "string" },
  pack: { type: "string" },
  json: { type: "boolean" },
  code: { type: "boolean" },
  agent: { type: "string" },
  force: { type: "boolean" },
  "dry-run": { type: "boolean" },
  "no-skill": { type: "boolean" },
  strict: { type: "boolean" },
  "on-device": { type: "boolean" },
  tier: { type: "string" },
  limit: { type: "string" },
  yes: { type: "boolean", short: "y" },
  verbose: { type: "boolean" },
  rules: { type: "boolean" },
  quiet: { type: "boolean", short: "q" },
  help: { type: "boolean", short: "h" },
  version: { type: "boolean", short: "v" },
} as const;

type Values = ReturnType<typeof parseArgs<{ options: typeof OPTIONS; allowPositionals: true }>>["values"];

const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

const num = (s: string | undefined, name: string): number | undefined => {
  if (s === undefined) return undefined;
  const n = Number(s);
  if (!Number.isFinite(n)) throw new MotionError(`--${name} "${s}" is not a number`);
  return n;
};

type GraphicMotion = Record<string, Record<string, unknown>>;

/** A spec's motion with the command line's on top, part by part. */
function mergeMotion(base: GraphicMotion | MotionInput | undefined, over: MotionInput): MotionInput {
  const out: Record<string, Record<string, unknown>> = {};
  for (const [part, s] of Object.entries(base ?? {})) out[part] = { ...(s as Record<string, unknown>) };
  for (const [part, s] of Object.entries(over)) out[part] = { ...(out[part] ?? {}), ...(s as Record<string, unknown>) };
  return out;
}

/** A path as seen from the folder `file` will be written in (spec paths are relative to the spec). */
function relativeTo(file: string, path: string): string {
  const rel = relative(dirname(resolve(file)), resolve(path));
  return rel.startsWith(".") ? rel : `./${rel}`;
}

/** name=value pairs; the value may itself contain "=". */
function pairs(list: string[] | undefined, flag: string): Array<[string, string]> {
  return (list ?? []).map((p) => {
    const i = p.indexOf("=");
    if (i < 1) throw new MotionError(`--${flag} takes name=value (got "${p}")`);
    return [p.slice(0, i).trim(), p.slice(i + 1)];
  });
}

/** Render options from the command line, on top of a spec's (`base`) when the item was a spec file. */
async function buildOptions(v: Values, item: MotionItem, base: RenderOptions = {}): Promise<RenderOptions> {
  let props: Record<string, unknown> = { ...(base.props ?? {}) };
  if (v.props) {
    const raw = existsSync(resolve(v.props)) ? readFileSync(resolve(v.props), "utf8") : v.props;
    try {
      props = { ...props, ...(JSON.parse(raw) as Record<string, unknown>) };
    } catch {
      throw new MotionError("--props takes JSON or a JSON file");
    }
  }
  for (const [k, val] of pairs(v.prop, "prop")) props[k] = val;
  if (v.sound || v.bed || v["sound-level"] || v["sound-out"]) throw new MotionError(`--sound, --bed, --sound-level and --sound-out are gone: ${SOUND_REMOVED}`);
  // A picture named like one of the item's image props fills it; any other name (a program you wrote has
  // no props) becomes one of the graphic's media by that name, for $.image(name), $.video(name) or threeImage($, name).
  const media: Record<string, string> = { ...(base.media ?? {}) };
  for (const [k, val] of pairs(v.image, "image")) {
    if (item.props[k]) props[k] = val;
    else media[k] = val;
  }
  for (const [k, val] of [...pairs(v.media, "media"), ...pairs(v.video, "video")]) media[k] = val;
  const beats: Record<string, number> = { ...(base.beats ?? {}) };
  for (const [k, val] of pairs(v.beat, "beat")) beats[k] = num(val, "beat")!;
  const colors: BuildOptions["colors"] = { ...(base.colors ?? {}) };
  for (const k of ["accent", "accent2", "ink", "paper", "surface", "display", "text", "mono"] as const) if (v[k]) colors[k] = v[k];
  if (v.mode) {
    if (v.mode !== "dark" && v.mode !== "light") throw new MotionError('--mode is "dark" or "light"');
    colors.mode = v.mode;
  }
  const opts: RenderOptions = {
    ...base,
    props,
    colors,
    ...(v.style ? { style: readStyleArg(v.style) } : {}),
    ...(v.aspect ? { aspect: parseAspect(v.aspect) } : {}),
    ...durationOption(v.duration, media),
    ...(v.fps ? { fps: num(v.fps, "fps") } : {}),
    ...(v.width ? { width: num(v.width, "width") } : {}),
    ...(v.bg ? { background: v.bg } : {}),
    ...(v.words ? { words: readWords(v.words, num(v.offset, "offset") ?? 0) } : {}),
    ...(Object.keys(beats).length ? { beats } : {}),
    ...(v.motion?.length ? { motion: mergeMotion(base.motion, parseMotionArgs(v.motion)) } : {}),
    ...(v.mood ? { mood: v.mood } : {}),
    ...(v.seed !== undefined ? { seed: num(v.seed, "seed") } : {}),
    ...(v.speed ? { speed: num(v.speed, "speed") } : {}),
    ...blurOption(v),
    ...(v.from ? { from: num(v.from, "from") } : {}),
    ...(v.to ? { to: num(v.to, "to") } : {}),
    ...threeOption(v.three ?? process.env.VOLITO_THREE),
  };
  // Media are read where they are (files stay files: footage is never inlined); the Node API measures them.
  if (Object.keys(media).length) opts.media = media;
  const audio = [...(base.audio ?? []), ...audioTracks(v)];
  if (audio.length) opts.audio = audio;
  if (v.mute) opts.mute = true;
  if (v["audio-out"]) opts.audioOut = v["audio-out"];
  return opts;
}

/** --duration: seconds, or the name of footage or audio the graphic is given (it is then as long as that). */
function durationOption(value: string | undefined, media: Record<string, string>): Pick<RenderOptions, "duration" | "durationFrom"> {
  if (value === undefined) return {};
  const n = Number(value);
  if (value.trim() !== "" && Number.isFinite(n)) return { duration: n };
  if (media[value] !== undefined) return { durationFrom: value };
  throw new MotionError(`--duration "${value}" is not seconds, nor the name of media given with --media (${Object.keys(media).join(", ") || "none given"})`);
}

/** --audio tracks: a file, URL or media name (played as --audio-volume, --audio-fade, --audio-start, --audio-loop say), or a JSON track. */
function audioTracks(v: Values): AudioTrack[] {
  const fade = num(v["audio-fade"], "audio-fade");
  const plain = {
    ...(v["audio-volume"] !== undefined ? { volume: num(v["audio-volume"], "audio-volume") } : {}),
    ...(fade !== undefined ? { fadeIn: fade, fadeOut: fade } : {}),
    ...(v["audio-start"] !== undefined ? { start: num(v["audio-start"], "audio-start") } : {}),
    ...(v["audio-loop"] ? { loop: true } : {}),
  };
  return (v.audio ?? []).map((a) => {
    const s = a.trim();
    if (!s.startsWith("{")) return { src: s, ...plain };
    try {
      const t = JSON.parse(s) as AudioTrack;
      if (!t || typeof t.src !== "string") throw new Error("no src");
      return t;
    } catch {
      throw new MotionError(`--audio ${s.slice(0, 60)}: a file, a URL, a media name, or JSON like {"src":"music.mp3","volume":0.6}`);
    }
  });
}

/** --motion-blur [--shutter deg] [--blur-samples n]. */
function blurOption(v: Values): { motionBlur?: RenderOptions["motionBlur"] } {
  if (!v["motion-blur"] && !v.shutter && !v["blur-samples"]) return {};
  return { motionBlur: { ...(v.shutter ? { shutter: num(v.shutter, "shutter") } : {}), ...(v["blur-samples"] ? { samples: num(v["blur-samples"], "blur-samples") } : {}) } };
}

/** --three svg | webgl | gpu (or VOLITO_THREE): how three.js scenes are drawn. */
function threeOption(value: string | undefined): { three?: ThreeMode } {
  if (!value) return {};
  if (!(THREE_MODES as readonly string[]).includes(value)) throw new MotionError(`--three takes ${THREE_MODES.join(", ")} (got "${value}")`);
  return { three: value as ThreeMode };
}

function warn(list: string[], quiet?: boolean): void {
  if (quiet) return;
  for (const w of list) process.stderr.write(`warning: ${w}\n`);
}

const bytes = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e3)} KB`);

/** Commands that run programs, browsers or FFmpeg: with a project lock declared, they take turns. */
const HEAVY = new Set(["render", "still", "sheet", "review", "check", "cutout"]);
let events = new ToolEvents({}, "");
let releaseLock: (() => void) | undefined;

function progress(quiet?: boolean): ((done: number, total: number) => void) | undefined {
  const bar = terminalProgress(quiet);
  if (!events.enabled) return bar;
  return (done, total) => {
    bar?.(done, total);
    events.progress(done, total);
  };
}

function terminalProgress(quiet?: boolean): ((done: number, total: number) => void) | undefined {
  if (quiet || !process.stderr.isTTY) return undefined;
  let last = -1;
  return (done, total) => {
    const pct = Math.floor((done / total) * 100);
    if (pct === last) return;
    last = pct;
    const w = 28;
    const fill = Math.round((done / total) * w);
    process.stderr.write(`\r  ${"█".repeat(fill)}${"░".repeat(w - fill)} ${String(pct).padStart(3)}%  ${done}/${total} frames`);
    if (done === total) process.stderr.write("\r\x1b[2K");
  };
}

/** Ask a yes/no question in the terminal. */
async function ask(question: string): Promise<boolean> {
  const { createInterface } = await import("node:readline/promises");
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  try {
    return /^y(es)?$/i.test((await rl.question(question)).trim());
  } finally {
    rl.close();
  }
}

/**
 * Get meaning search ready, never without a yes: a yes already given, --yes (the person's yes, passed on by
 * whoever runs this), or the answer to a question in a terminal. Agents, CI and --json runs are never asked;
 * a no stands until the person changes it in a terminal. Returns a note when it stays with word match.
 */
async function readyMeaningSearch(o: { yes: boolean; interactive: boolean; offer?: boolean }): Promise<string | undefined> {
  const size = `${Math.round(MEANING_MODEL_BYTES / 1e6)} MB`;
  const what = `${MEANING_MODEL.name} (${MEANING_MODEL.license}), ${size} from huggingface.co, once`;
  let consent = meaningConsent();
  if (consent === "no" && !(o.yes && o.interactive)) return o.offer ? undefined : "meaning search is off: you said no to its download (volito search --on-device --yes, in a terminal, changes that)";
  if (consent !== "yes") {
    if (o.yes) consent = "yes";
    else if (o.interactive) {
      process.stderr.write(`\n  Search by meaning too? It finds graphics by what they do, not only by their words, and runs on this\n  machine: your searches never leave it. It needs a model: ${what}.\n`);
      consent = (await ask("  Download it? [y/N] ")) ? "yes" : "no";
    } else return "meaning search needs a one-time download that only a person can agree to: ask the person you work for, and with their yes run volito search --on-device --yes";
    setMeaningConsent(consent);
    if (consent === "no") return o.offer ? undefined : "word match (no download)";
  }
  process.stderr.write(`  Downloading ${what}…\n`);
  let shown = -1;
  try {
    await installMeaningModel({
      onProgress: (done, total) => {
        const pct = Math.floor((done / total) * 100);
        if (pct !== shown && process.stderr.isTTY) process.stderr.write(`\r  ${String(pct).padStart(3)}%`);
        shown = pct;
      },
    });
    if (process.stderr.isTTY) process.stderr.write("\r\x1b[2K");
    process.stderr.write(`  Meaning search is ready${o.offer ? ": your next search uses it" : ""}.\n`);
    return undefined;
  } catch (e) {
    return `the download failed (${(e as Error).message}), so this is word match`;
  }
}

async function main(argv: string[]): Promise<number> {
  const { values: v, positionals } = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: true });
  const [cmd, target, ...rest] = positionals;
  if (v.version) {
    process.stdout.write(`${packageVersion()}\n`);
    return 0;
  }
  if (!cmd || v.help || cmd === "help") {
    process.stdout.write(HELP);
    return 0;
  }
  if (["film", "moments", "moment", "timeline", "scene"].includes(cmd)) throw new MotionError(`"${cmd}" is not a command of this version. ${FILMS_ARCHIVED}`);
  if (rest.length && cmd !== "search" && cmd !== "lint") throw new MotionError(`unexpected "${rest.join(" ")}" — options start with --`);
  // What the harness running this command supports (VOLITO_TOOL_CONTEXT): events, a project lock.
  const tool = readToolContext();
  events = new ToolEvents(tool, cmd);
  if (tool.lock && HEAVY.has(cmd)) releaseLock = await acquireProjectLock(process.cwd(), cmd, tool.lock.waitMs);
  const lib = library(v.packs ?? []);
  // A spec file stands in for an item: its options are the base the command line adds to.
  const loaded: LoadedSpec | null = target && cmd !== "validate" && cmd !== "bundle" && cmd !== "lint" ? (isBundleFile(target) ? loadBundleFile(target) : isSpecFile(target) ? loadSpecFile(target) : null) : null;
  const need = () => {
    if (!target) throw new MotionError(`${cmd} needs an item (see: volito list)`);
    return loaded ? itemOfSpec(loaded, lib) : findItem(target, lib);
  };
  const optionsFor = (item: MotionItem) => buildOptions(v, item, loaded ? specToOptions(loaded, item) : {});

  switch (cmd) {
    case "lint": {
      if (v.rules) {
        if (v.json) process.stdout.write(`${JSON.stringify(LINT_RULES, null, 2)}\n`);
        else for (const r of LINT_RULES) process.stdout.write(`  ${r.code.padEnd(20)} ${r.severity.padEnd(7)} ${r.scope.padEnd(7)} ${r.catches}\n`);
        return 0;
      }
      const result = lintPaths(target ? [target, ...rest] : ["."], { lib });
      const blocked = shouldBlockRender(result, { strict: !!v.strict });
      if (v.json) process.stdout.write(`${JSON.stringify({ ...result, ok: !blocked }, null, 2)}\n`);
      else process.stdout.write(`${formatLint(result, { verbose: !!v.verbose, color: !!process.stdout.isTTY && !process.env.NO_COLOR })}\n`);
      return blocked ? 1 : 0;
    }
    case "validate": {
      if (!target) throw new MotionError("validate needs a spec file");
      let doc: unknown;
      try {
        doc = JSON.parse(readFileSync(resolve(target), "utf8"));
      } catch (e) {
        throw new MotionError(`${target}: ${(e as Error).message}`);
      }
      const rep = validateSpec(doc, { dir: dirname(resolve(target)), lib });
      const ok = rep.ok && !(v.strict && rep.warnings.length);
      if (v.json) process.stdout.write(`${JSON.stringify({ ...rep, ok }, null, 2)}\n`);
      else {
        const lines = [ok ? `✓ ${target} is a valid spec${rep.item ? ` for ${rep.item}` : ""}` : `✗ ${target}`];
        if (rep.errors.length) lines.push(formatIssues(rep.errors));
        if (rep.warnings.length) lines.push(formatIssues(rep.warnings, "!"));
        process.stdout.write(`${lines.join("\n")}\n`);
      }
      return ok ? 0 : 1;
    }
    case "spec": {
      const item = need();
      const base = loaded?.spec;
      const props: Record<string, unknown> = { ...(base?.props ?? {}) };
      if (v.props) Object.assign(props, JSON.parse(existsSync(resolve(v.props)) ? readFileSync(resolve(v.props), "utf8") : v.props) as Record<string, unknown>);
      if (v.sound || v.bed || v["sound-level"] || v["sound-out"]) throw new MotionError(`--sound, --bed and --sound-level are gone: ${SOUND_REMOVED}`);
      const media: Record<string, string> = { ...(base?.media ?? {}) };
      for (const [k, val] of pairs(v.image, "image")) {
        if (item.props[k]) props[k] = val;
        else media[k] = val;
      }
      for (const [k, val] of [...pairs(v.media, "media"), ...pairs(v.video, "video")]) media[k] = val;
      for (const [k, val] of pairs(v.prop, "prop")) props[k] = val;
      const colors: Record<string, string> = { ...(base?.colors ?? {}) };
      for (const k of ["accent", "accent2", "ink", "paper", "surface", "mode", "display", "text", "mono"] as const) if (v[k]) colors[k] = v[k]!;
      const beats: Record<string, number> = { ...(base?.beats ?? {}) };
      for (const [k, val] of pairs(v.beat, "beat")) beats[k] = num(val, "beat")!;
      const out = v.out ?? `${item.id}.volito.json`;
      const isUrlish = (p: string) => /^(https?:|data:)/i.test(p);
      const here = (p: string) => (isUrlish(p) ? p : relativeTo(out, p));
      const newMedia = Object.fromEntries([...pairs(v.image, "image").filter(([k]) => !item.props[k]), ...pairs(v.media, "media"), ...pairs(v.video, "video")].map(([k, p]) => [k, here(p)]));
      const audio = [...(base?.audio ?? []), ...audioTracks(v).map((t) => ({ ...t, src: media[t.src] !== undefined ? t.src : here(t.src) }))];
      const duration = v.duration ? durationOption(v.duration, media) : {};
      const spec = specFrom({
        ...(base ?? {}),
        ...(loaded ? {} : item.pack === "custom" || item.pack === "local" ? { program: relativeTo(out, target!) } : { item: item.ref }),
        props,
        ...(v.style ? { style: /\.(md|markdown|txt)$/i.test(v.style) ? relativeTo(out, v.style) : v.style } : {}),
        colors: colors as never,
        ...(v.aspect ? { aspect: v.aspect } : {}),
        ...("duration" in duration ? { duration: duration.duration } : "durationFrom" in duration ? { duration: duration.durationFrom } : {}),
        ...(Object.keys(media).length ? { media: { ...(base?.media ?? {}), ...newMedia } } : {}),
        ...(audio.length ? { audio } : {}),
        ...(v.mute ? { mute: true } : {}),
        ...(v.fps ? { fps: num(v.fps, "fps") } : {}),
        ...(v.width ? { width: num(v.width, "width") } : {}),
        ...(v.bg ? { background: v.bg } : {}),
        ...(v.words ? { words: relativeTo(out, v.words) } : {}),
        ...(v.offset ? { offset: num(v.offset, "offset") } : {}),
        beats,
        ...(v.motion?.length ? { motion: mergeMotion(base?.motion, parseMotionArgs(v.motion)) as GraphicMotion } : {}),
        ...(v.mood ? { mood: v.mood as never } : {}),
        ...(v.seed !== undefined ? { seed: num(v.seed, "seed") } : {}),
        ...(v.speed ? { speed: num(v.speed, "speed") } : {}),
        ...(v.format || v["audio-out"] ? { render: { ...(base?.render ?? {}), ...(v.format ? { format: v.format as never } : {}), ...(v["audio-out"] ? { audioOut: v["audio-out"] } : {}) } } : {}),
      });
      const rep = validateSpec(spec, { dir: dirname(resolve(out)), lib });
      if (!rep.ok) throw new MotionError(`that spec would not render:\n${formatIssues(rep.errors)}`);
      mkdirSync(dirname(resolve(out)), { recursive: true });
      writeFileSync(resolve(out), `${JSON.stringify(spec, null, 2)}\n`);
      events.artifact("spec", out);
      warn(rep.warnings.map((w) => `${w.path ? `${w.path}: ` : ""}${w.message}`), v.quiet);
      process.stdout.write(`${resolve(out)}\n  render it with: volito render ${JSON.stringify(out)}\n`);
      return 0;
    }
    case "bundle": {
      if (!target || !isSpecFile(target)) throw new MotionError("bundle needs a spec file (.json with \"volito\": 1) — write one with volito spec");
      const b = bundleSpec(target, (spec, dir) => {
        const item = itemOfSpec({ spec, dir }, lib);
        return Object.entries(item.props).filter(([, p]) => p.type === "image").map(([k]) => k);
      });
      const out = resolve(v.out ?? target.replace(/(\.volito)?\.json$/i, "") + ".volito");
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, `${JSON.stringify(b)}\n`);
      events.artifact("bundle", out);
      const names = Object.keys(b.files);
      process.stdout.write(`${out}\n  the spec${names.length ? ` and ${names.join(", ")}` : ""} · ${bytes(statSync(out).size)}\n`);
      return 0;
    }
    case "schema":
      process.stdout.write(`${JSON.stringify(specJsonSchema(), null, 2)}\n`);
      return 0;
    case "search": {
      const words = [target, ...rest].filter(Boolean).join(" ");
      if (!words) throw new MotionError("search needs words: volito search a number that counts up");
      const limit = Math.max(1, Math.min(50, num(v.limit, "limit") ?? 12));
      const interactive = !!process.stdin.isTTY && !!process.stdout.isTTY && !v.json && !process.env.CI;
      const forced = v.tier === "words" ? "words" : v["on-device"] || v.tier === "on-device" ? "on-device" : undefined;
      if (v.tier && v.tier !== "words" && v.tier !== "on-device") throw new MotionError(`--tier is words or on-device (got "${v.tier}")`);
      let note: string | undefined;
      if (forced === "on-device" && !meaningModelInstalled()) note = await readyMeaningSearch({ yes: !!v.yes, interactive });
      const found = searchCatalog(lib.items, words, { limit, tier: forced ?? "auto" });
      note ??= found.note;
      if (v.json) {
        process.stdout.write(`${JSON.stringify({ query: words, tier: found.tier, ...(found.topScore !== undefined ? { top_score: found.topScore } : {}), ...(note ? { note } : {}), results: found.hits.map((h) => ({ ref: h.item.ref, name: h.item.name, description: h.item.description, score: Math.round(h.score * 1000) / 1000, matched: h.matched })) }, null, 2)}\n`);
        return 0;
      }
      if (!found.hits.length) process.stdout.write("nothing close — try other words, or volito list\n");
      else for (const h of found.hits) process.stdout.write(`  ${h.item.ref.padEnd(30)} ${h.item.placement === "overlay" ? "overlay" : "full"} · ${h.item.name} — ${h.item.description.slice(0, 90)}\n`);
      process.stderr.write(`\n  ${found.tier === "on-device" ? "searched by meaning, on this machine" : "word match"}${note ? ` — ${note}` : ""}\n`);
      // The first word-match search in a terminal asks, once, whether to search by meaning.
      if (found.tier === "words" && !forced && interactive && meaningConsent() === undefined) await readyMeaningSearch({ yes: false, interactive, offer: true });
      return 0;
    }
    case "registry": {
      const map = registryMap(), tally = registryTally(map);
      const q = (target ?? "").toLowerCase();
      const one = q ? registryEntry(q) : undefined;
      const rows = one ? [one] : q ? map.entries.filter((e) => [e.name, e.title, e.item ?? "", e.transition ?? "", e.how ?? ""].join(" ").toLowerCase().includes(q)) : map.entries;
      if (v.json) {
        process.stdout.write(`${JSON.stringify(q ? rows : { count: map.count, tally, problems: registryProblems(lib.items, CUT_KINDS), entries: rows }, null, 2)}\n`);
        return 0;
      }
      if (!rows.length) {
        process.stdout.write(`no registry entry matches "${q}"\n`);
        return 1;
      }
      for (const kind of ["component", "block", "example"] as const) {
        const mine = rows.filter((e) => e.kind === kind);
        if (!mine.length) continue;
        if (!one) process.stdout.write(`\n${kind}s (${mine.length})\n`);
        for (const e of mine) process.stdout.write(`  ${describeRegistryEntry(e)}\n`);
      }
      if (one?.how) process.stdout.write(`  ${REGISTRY_HOW_NOTES[one.how]}${one.item ? ` · volito info ${one.name}` : ""}\n`);
      if (!q) process.stdout.write(`\n${tally.mapped} of ${tally.entries} registry entries have a place in Volito, on ${tally.items} graphics: ${Object.entries(tally.by).filter(([, n]) => n).map(([h, n]) => `${n} ${h}`).join(" · ")}${tally.unmapped.length ? `\nnot yet: ${tally.unmapped.join(", ")}` : ""}\n`);
      return 0;
    }
    case "init": {
      const { applyInit, describeInit, parseAgents, planInit } = await import("./node/init.js");
      let agents;
      try {
        agents = v.agent ? parseAgents(v.agent) : undefined;
      } catch (e) {
        throw new MotionError((e as Error).message);
      }
      const plan = planInit(resolve(target ?? "."), { agents, force: v.force, skill: !v["no-skill"] });
      if (!v["dry-run"]) applyInit(plan.actions);
      if (v.json) process.stdout.write(`${JSON.stringify({ agents: plan.agents, dryRun: !!v["dry-run"], actions: plan.actions.map(({ kind, agent, detail, ...a }) => ({ kind, agent, detail, path: "path" in a ? a.path : undefined })) }, null, 2)}\n`);
      else process.stdout.write(`${describeInit(plan, !!v["dry-run"])}\n`);
      return 0;
    }
    case "doctor": {
      const { describeDoctor, runDoctor } = await import("./node/init.js");
      const checks = runDoctor(resolve(target ?? "."));
      if (v.json) process.stdout.write(`${JSON.stringify(checks, null, 2)}\n`);
      else process.stdout.write(`${describeDoctor(checks)}\n`);
      return checks.some((c) => !c.ok && (c.name === "Node" || c.name === "Fonts")) ? 1 : 0;
    }
    case "list": {
      if (v.category && !(CATEGORIES as readonly string[]).includes(v.category)) throw new MotionError(`--category is one of ${CATEGORIES.join(", ")}`);
      const items = searchItems({ search: v.search ?? target, category: v.category, pack: v.pack }, lib);
      if (v.json) {
        process.stdout.write(`${JSON.stringify(items.map(({ code: _c, ...m }) => m), null, 2)}\n`);
        return 0;
      }
      for (const p of lib.packs) {
        const mine = items.filter((i) => i.pack === p.id);
        if (!mine.length) continue;
        process.stdout.write(`\n${p.name} (${p.id} ${p.version}) — ${p.description}\n`);
        const w = Math.max(...mine.map((i) => i.id.length));
        for (const i of mine) process.stdout.write(`  ${i.id.padEnd(w)}  ${i.placement === "overlay" ? "overlay" : "full   "}  ${i.duration.default}s  ${i.name} — ${i.description}\n`);
      }
      if (!items.length) {
        // Nothing holds every word: the closest ones, ranked.
        const near = v.search ?? target ? rankItems(lib.items, String(v.search ?? target), { limit: 8 }) : [];
        process.stdout.write(near.length ? `no item has every word — the closest:\n${near.map((h) => `  ${h.item.ref.padEnd(30)} ${h.item.name} — ${h.item.description.slice(0, 80)}`).join("\n")}\n` : "no items match\n");
      }
      process.stdout.write("\n");
      return 0;
    }
    case "info": {
      const item = need();
      if (v.json) process.stdout.write(`${JSON.stringify(v.code ? item : (({ code: _c, ...m }) => m)(item), null, 2)}\n`);
      else process.stdout.write(`${describeItem(item)}${v.code ? `\n\ncode:\n${item.code}` : ""}\n`);
      return 0;
    }
    case "styles": {
      if (v.json) process.stdout.write(`${JSON.stringify(BUILTIN_STYLES.map(({ body: _b, ...s }) => s), null, 2)}\n`);
      else for (const s of BUILTIN_STYLES) process.stdout.write(`  ${s.name.padEnd(11)} ${s.mode.padEnd(5)} ${s.colors.accent}  ${s.description}\n`);
      return 0;
    }
    case "moves": {
      const vocab = { moves: MOVES, eases: [...EASES, "spring(f,d)", "steps(n)", "cubic(x1,y1,x2,y2)"], idles: IDLES, hits: HITS, moods: MOODS, splits: SPLITS, orders: ORDERS, directions: DIRECTIONS, origins: ORIGINS };
      if (v.json) {
        process.stdout.write(`${JSON.stringify({ ...vocab, notes: MOVE_NOTES }, null, 2)}\n`);
        return 0;
      }
      process.stdout.write("Moves (as in=…, or out=… to leave by the same move played backwards):\n");
      for (const m of MOVES) process.stdout.write(`  ${m.padEnd(11)} ${MOVE_NOTES[m]}\n`);
      process.stdout.write(`\nEases: ${vocab.eases.join(", ")}\nIdle loops (idle=…): ${IDLES.join(", ")}\nHits (emphasis=fx@time|beat|word, …): ${HITS.join(", ")}\nMoods (--mood): ${MOODS.join(", ")}\nText (split=…): ${SPLITS.join(", ")} · order=${ORDERS.join("|")} · stagger=seconds\nAlso: from=${DIRECTIONS.slice(0, 4).join("|")}… · distance=px · blur=true · dur=s · delay=s · intensity=0–2 · origin=… · keys=[{t,x,y,s,r,op,blur}]\n`);
      return 0;
    }
    case "render": {
      const item = need();
      const opts = await optionsFor(item);
      const format = v.format ?? loaded?.spec.render?.format;
      const out = v.out ?? loaded?.spec.render?.out;
      if (format && !(VIDEO_FORMATS as readonly string[]).includes(format)) throw new MotionError(`--format is one of ${VIDEO_FORMATS.join(", ")}`);
      const r = await renderVideo(item, { ...opts, ...(format ? { format: format as VideoFormat } : {}), ...(out ? { out } : {}), onProgress: progress(v.quiet) });
      events.artifact(r.format === "png" ? "frames" : "video", r.file);
      if (r.audio?.file) events.artifact("audio", r.audio.file);
      warn(r.warnings, v.quiet);
      if (v.json) process.stdout.write(`${JSON.stringify(r, null, 2)}\n`);
      else process.stdout.write(`${r.file}\n  ${r.format} · ${r.width}×${r.height} · ${r.fps} fps · ${r.duration.toFixed(2)} s · ${r.frames} frames (${r.drawn} drawn)${r.bytes ? ` · ${bytes(r.bytes)}` : ""}${r.audio ? ` · sound: ${r.audio.segments} stretch${r.audio.segments === 1 ? "" : "es"}, peak ${r.audio.peak.toFixed(2)}${r.audio.muxed ? "" : " (not in the file)"}${r.audio.file ? ` → ${r.audio.file}` : ""}` : ""} · ${(r.ms / 1000).toFixed(1)} s\n`);
      return 0;
    }
    case "still": {
      const item = need();
      const opts = await optionsFor(item);
      const format = v.format === "svg" || v.out?.endsWith(".svg") ? "svg" : "png";
      const out = v.out ?? `${item.id}.${format}`;
      const r = await renderStill(item, { ...opts, format, out, ...(v.t ? { t: num(v.t, "t") } : {}) });
      if (r.file) events.artifact("frame", r.file);
      warn(r.warnings, v.quiet);
      process.stdout.write(v.json ? `${JSON.stringify({ file: r.file, format: r.format, width: r.width, height: r.height, t: r.t, warnings: r.warnings }, null, 2)}\n` : `${r.file}\n  ${r.width}×${r.height} at ${r.t.toFixed(2)} s\n`);
      return 0;
    }
    case "sheet": {
      const item = need();
      const opts = await optionsFor(item);
      const times = v.times ? v.times.split(",").map((s) => num(s.trim(), "times")!) : undefined;
      const r = await renderSheet(item, { ...opts, ...(times ? { times } : {}), ...(v.cols ? { cols: num(v.cols, "cols") } : {}) });
      const out = resolve(v.out ?? `${item.id}-sheet.png`);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, r.png);
      events.artifact("contact-sheet", out);
      warn(r.warnings, v.quiet);
      process.stdout.write(v.json ? `${JSON.stringify({ file: out, times: r.times, warnings: r.warnings }, null, 2)}\n` : `${out}\n  ${r.times.length} frames at ${r.times.map((t) => t.toFixed(2)).join(", ")} s\n`);
      return 0;
    }
    case "review": {
      const item = need();
      const opts = await optionsFor(item);
      const { describeReview, reviewItem } = await import("./node/review.js");
      const rep = await reviewItem(item, { ...opts, ...(v.aspect ? { aspects: [parseAspect(v.aspect)] } : {}), outDir: v.out ?? join("volito-review", item.id) });
      for (const a of rep.aspects) if (a.sheet) events.artifact("contact-sheet", a.sheet);
      if (rep.dir) events.artifact("review-report", join(rep.dir, "review.md"));
      process.stdout.write(v.json ? `${JSON.stringify(rep, null, 2)}\n` : `${describeReview(rep)}\n  report: ${join(rep.dir!, "review.md")}\n`);
      return rep.ok ? 0 : 1;
    }
    case "check": {
      const item = need();
      const opts = await optionsFor(item);
      const rep = await checkItem(item, { ...opts, ...(v.aspect ? { aspects: [parseAspect(v.aspect)] } : {}), layout: !v["no-layout"], strictLayout: !!v["strict-layout"] });
      process.stdout.write(v.json ? `${JSON.stringify(rep, null, 2)}\n` : `${describeReport(rep)}\n`);
      return rep.ok ? 0 : 1;
    }
    case "add":
    case "eject": {
      const item = need();
      const dir = resolve(v.dir ?? "motion", item.id);
      if (existsSync(dir)) throw new MotionError(`${dir} already exists`);
      mkdirSync(dir, { recursive: true });
      const { code, pack: _p, ref: _r, ...manifest } = item;
      writeFileSync(join(dir, "item.json"), `${JSON.stringify(manifest, null, 2)}\n`);
      writeFileSync(join(dir, "frame.js"), code);
      events.artifact("source", dir);
      process.stdout.write(`${dir}\n  edit frame.js, then: volito still ${JSON.stringify(dir)} — or render it the same way\n`);
      return 0;
    }
    case "new": {
      if (!target || !/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(target)) throw new MotionError("new needs an id: lowercase words joined by hyphens");
      const dir = resolve(v.dir ?? "motion", target);
      if (existsSync(dir)) throw new MotionError(`${dir} already exists`);
      cpSync(join(packsDir(), "..", "templates", "item"), dir, { recursive: true });
      const manifest = JSON.parse(readFileSync(join(dir, "item.json"), "utf8")) as Record<string, unknown>;
      manifest.id = target;
      manifest.name = target.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
      writeFileSync(join(dir, "item.json"), `${JSON.stringify(manifest, null, 2)}\n`);
      events.artifact("source", dir);
      process.stdout.write(`${dir}\n  edit item.json and frame.js, then: volito check ${JSON.stringify(dir)} · volito sheet ${JSON.stringify(dir)}\n`);
      return 0;
    }
    case "sound":
      throw new MotionError(`"sound" is not a command any more: ${SOUND_REMOVED} A render's mix alone: volito render … --audio-out mix.wav`);
    case "probe": {
      if (!target) throw new MotionError("probe needs a file or URL: volito probe talk.mp4");
      const { loadMediaSource } = await import("./node/media.js");
      const m = await loadMediaSource("media", target);
      const info = { file: m.file ?? m.src, ...m.info, ...(m.rate ? { rate: m.rate } : {}) };
      if (v.json) process.stdout.write(`${JSON.stringify(info, null, 2)}\n`);
      else {
        const i = m.info;
        const what = i.kind === "video" ? `footage · ${i.width}×${i.height} · ${i.duration.toFixed(2)} s · ${Math.round(i.fps * 1000) / 1000} fps${i.audio ? ` · sound (${i.channels === 1 ? "mono" : i.channels === 2 ? "stereo" : `${i.channels} channels`})` : " · no sound"}${i.alpha ? " · alpha" : ""}`
          : i.kind === "audio" ? `audio · ${i.duration.toFixed(2)} s${i.channels ? ` · ${i.channels === 1 ? "mono" : i.channels === 2 ? "stereo" : `${i.channels} channels`}` : ""}`
          : i.kind === "image" ? `picture · ${i.width}×${i.height}${i.alpha ? " · alpha" : ""}`
          : `LUT · ${i.lutSize}³`;
        process.stdout.write(`${info.file}\n  ${what}\n`);
      }
      return 0;
    }
    case "cutout": {
      if (!target) throw new MotionError("cutout needs footage or a picture: volito cutout talk.mp4");
      const { cutout } = await import("./node/cutout.js");
      if (v.subject && v.subject !== "any" && v.subject !== "person") throw new MotionError('--subject is "any" or "person"');
      const key = v.key ? { color: v.key, ...(v.threshold ? { threshold: num(v.threshold, "threshold") } : {}), ...(v.softness ? { softness: num(v.softness, "softness") } : {}), ...(v.spill ? { spill: num(v.spill, "spill") } : {}) } : undefined;
      const r = await cutout(target, {
        ...(v.out ? { out: v.out } : {}),
        ...(v.matte ? { matte: true } : {}),
        ...(key ? { key } : {}),
        ...(v.subject ? { subject: v.subject as "any" | "person" } : {}),
        ...(v["no-smooth"] ? { smooth: false } : {}),
        ...(v.from ? { from: num(v.from, "from") } : {}),
        ...(v.to ? { to: num(v.to, "to") } : {}),
        ...(v.width ? { width: num(v.width, "width") } : {}),
        onProgress: progress(v.quiet),
      });
      events.artifact(r.output === "matte" ? "matte" : mediaTypeOf(r.file) === "inode/directory" ? "frames" : "cutout", r.file);
      warn(r.warnings, v.quiet);
      if (v.json) process.stdout.write(`${JSON.stringify(r, null, 2)}\n`);
      else process.stdout.write(`${r.file}\n  ${r.output === "matte" ? "matte" : "cutout"} (${r.method === "key" ? "keyed" : "subject found"}) · ${r.width}×${r.height}${r.source === "video" ? ` · ${r.frames} frames · ${r.duration.toFixed(2)} s${r.audio ? " · with its sound" : ""}` : ""} · ${(r.ms / 1000).toFixed(1)} s\n`);
      return 0;
    }
    case "api":
      process.stdout.write(`${MG_API_REFERENCE}\n\n${LIBRARY_GUIDE}\n\n${MEDIA_GUIDE}\n`);
      return 0;
    case "guide":
      process.stdout.write(`${MOTION_GUIDE}\n\n${AUTHORING_GUIDE}\n`);
      return 0;
    case "mcp": {
      const { runMcpServer } = await import("./mcp.js");
      await runMcpServer({ packs: v.packs ?? [] });
      return -1;
    }
    default:
      throw new MotionError(`unknown command "${cmd}" — see volito --help`);
  }
}

main(process.argv.slice(2)).then(
  (code) => {
    releaseLock?.();
    if (code >= 0) process.exitCode = code;
  },
  (err: unknown) => {
    releaseLock?.();
    const e = err as Error;
    const known = e instanceof MotionError || e?.name === "ProgramError" || e?.name === "FfmpegMissing" || (e as { code?: string })?.code?.startsWith?.("ERR_PARSE_ARGS");
    process.stderr.write(`volito: ${known ? e.message : (e?.stack ?? String(err))}\n`);
    process.exitCode = 2;
  },
);

