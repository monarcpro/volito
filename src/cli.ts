/**
 * volito — the command line: find a graphic, fill it with your words and brand, render it.
 *
 *   volito list
 *   volito info lower-third
 *   volito render lower-third --prop name="Priya Sharma" --prop role="Product designer" --style ember --out priya.mov
 *   volito still title-card --aspect 9:16 --t 1.2 --out frame.png
 *   volito sheet stat --prop value=3.2 --prop suffix=×
 *   volito check ./my-graphic.js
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
import { AUTHORING_GUIDE, LIBRARY_GUIDE, MOTION_GUIDE, SOUND_GUIDE } from "./guide.js";
import { describeCues } from "./sound.js";
import { BUILTIN_STYLES, MG_API_REFERENCE } from "./engine.js";
import { ASPECT_NAMES, type BuildOptions, CATEGORIES, type MotionItem, MotionError, describeItem, parseAspect } from "./pack.js";
import { DIRECTIONS, EASES, HITS, IDLES, MOODS, MOVES, MOVE_NOTES, ORDERS, ORIGINS, SPLITS, type MotionInput, parseMotionArgs } from "./kit.js";
import { checkItem, describeReport } from "./node/check.js";
import { THREE_MODES, type ThreeMode } from "./node/three-gl.js";
import { loadImage, loadMedia, readStyleArg, readWords } from "./node/inputs.js";
import { findItem, library, searchItems } from "./node/packs.js";
import { packageVersion, packsDir } from "./node/paths.js";
import { REGISTRY_HOW_NOTES, describeRegistryEntry, registryEntry, registryMap, registryProblems, registryTally } from "./node/registry.js";
import { type LoadedSpec, formatIssues, isSpecFile, itemOfSpec, loadSpecFile, specFrom, specToOptions, validateSpec } from "./node/spec.js";
import { specJsonSchema } from "./spec.js";
import { bundleSpec, isBundleFile, loadBundleFile } from "./node/bundle.js";
import { MIX_KINDS, MIX_NOTES, filmJsonSchema, timelineText } from "./film.js";
import { SCENE_KINDS, SCENE_KIND_NOTES, SCENE_KIND_SECONDS, type SceneKind, checkFilm, closeFilm, describeFilmCheck, filmFrom, isFilmFile, loadFilmFile, openFilm, renderFilm, renderFilmSheet, renderFilmStill, sceneKindAt, validateFilm } from "./node/film.js";
import { describeMoment, isMoment, momentLine, queryMoments } from "./moments.js";
import { exportMoments, libraryManifest, momentSpec } from "./node/moments.js";
import { MOMENT_MECHANICS, MOMENT_ROLES, SLOT_KINDS } from "./pack.js";
import { rankItems } from "./search.js";
import { FORMAT_NOTES, type RenderOptions, VIDEO_FORMATS, type VideoFormat, renderSheet, renderSoundFile, renderStill, renderVideo } from "./node/render.js";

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
  validate <spec.json> [--strict] [--json]        check a spec against its item before rendering
  schema                                          the Graphic spec's JSON Schema
  moments [words] [--role r] [--mechanic m]       the Moments library: timed passages of a film (hooks, turns, proofs,
          [--slot s] [--json] [--export dir]      calls to action); --export writes a clip, a still and a sheet for each
                                                  with manifest.json
  moment <id> [--json] [--code]                   one moment's written spec: why it works, what is yours to fill, its
                                                  timeline measured from its own frames
  film --own <scene> <scene> … [--out film.json]  start a film of your own scenes: a film file and a scene program
                                                  for each name (scenes/<name>.js), staged and ready to rewrite;
                                                  name=kind picks its start (${SCENE_KINDS.join(", ")})
  film <item> <item> … [--out film.json]          a quick cut from library moments or items, in order
  scene <id> [--kind k] [--from item] [--film f]  add a scene of your own to a film: a program to write (--kind
                                                  ${SCENE_KINDS.join(" | ")}), or a library graphic's source to change (--from)
  timeline <film.json>                            a film's scenes as bars on a timeline
  search <words> [--json]                         the closest graphics and moments to what you describe, best first
  registry [name | words] [--json]                the registry: other names a graphic is known by, and what does
                                                  that job here; a registry name works wherever an item goes
  list [--search words] [--category c] [--json]   the graphics in the packs
  info <item> [--json] [--code]                   what an item is and every prop it takes
  styles [--json]                                 the built-in brand styles
  moves [--json]                                  every move, ease, idle, hit and mood the motion settings take
  render <item> [--out file] [--format f]         render to video (ProRes 4444 .mov by default)
  still <item> [--t seconds] [--out file.png|.svg] one frame
  sheet <item> [--out sheet.png]                  frames across its time in one picture
  sound <item> [--out track.wav]                  its sound alone, as a WAV, with the cue list
  check <item|file.js> [--aspect a]               run it at every aspect and report problems
  add <item> [--dir ./motion]                     copy an item's source into your project to edit (also: eject)
  new <id> [--moment] [--dir ./motion]            start a new item from a template (--moment: a film passage with
                                                  its moment block, laid out by measurement)
  api                                             the program API (for writing your own graphics)
  guide                                           how items and packs are written
  mcp                                             run the MCP server on stdio

An item is "pack/id" (essentials/lower-third), its id alone (lower-third), an item folder, a .js program, or a
Graphic spec (.json with "volito": 1); options given on the command line win over the spec's.
A film (.json with "volito": 1 and "scenes") goes where an item goes for render, still, sheet, check and
validate: scenes on one timeline with transitions (${MIX_KINDS.join(", ")}, or a transitions item)
and one sound track. A scene is your own program (the director's kit: volito api), a library graphic, or one
of those the film directs itself: "camera" (framings in time), "box" (a part of the frame to draw it in),
"keys" (the whole scene moved) and "bare" (no ground of its own). "volito schema film" prints the format.

Options
  --prop name=value      set a prop (repeat it); lists take "a; b; c" or JSON
  --props <json|file>    every prop at once
  --image name=path      a picture for an image prop (file or URL)
  --style <name|DESIGN.md> a built-in style (${BUILTIN_STYLES.map((s) => s.name).join(", ")}) or your DESIGN.md
  --accent #hex --accent2 #hex --ink #hex --paper #hex --mode dark|light --display Font:900 --text Font:600
  --aspect <a>           ${ASPECT_NAMES.join(", ")} or WIDTHxHEIGHT (16:9)
  --duration <s>         seconds (the item's default)
  --fps <n>              frames per second (30)
  --width <px>           output width (the canvas width)
  --bg <#hex|transparent> a ground under the graphic (formats without alpha default to black)
  --words <file.json>    a transcript ([{w,s,e}] or Whisper JSON): text lands on its words
  --offset <s>           where the graphic starts in that transcript
  --beat name=seconds    move a named moment (negative counts from the end)
  --motion part.key=value  how a part moves (repeat): name.in=pop, *.ease=bouncy, plate.out=wipe,
                         role.emphasis=pulse@2, title.split=letters, name.keys='[{"t":0,"x":-200},{"t":1,"x":0}]'
                         ("in=pop" alone means every part; "volito info <item>" lists the parts)
  --mood <m>             a choreography: ${MOODS.join(", ")}
  --seed <n>             a new choreography for every number (with or without a mood)
  --speed <x>            every move faster (2) or slower (0.5)
  --sound                a sound track, synthesised by Volito, muxed into the video (not png/gif): the program's own
                         sound($) cues, else cues read from its motion — pops, whooshes, ticks, hits
  --bed <key>            a pad under it all, in a key: Dm, "F major", C#m
  --sound-level <x>      the track's level (1)
  --sound-out <file.wav> also write the track alone (for an editor's timeline, next to a ProRes overlay)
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

Formats
${VIDEO_FORMATS.map((f) => `  ${f.padEnd(5)} ${FORMAT_NOTES[f]}`).join("\n")}
`;

const OPTIONS = {
  prop: { type: "string", multiple: true },
  props: { type: "string" },
  image: { type: "string", multiple: true },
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
  role: { type: "string" },
  mechanic: { type: "string" },
  slot: { type: "string" },
  export: { type: "string" },
  transition: { type: "string" },
  moment: { type: "boolean" },
  own: { type: "boolean" },
  kind: { type: "string" },
  film: { type: "string" },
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
  // A picture named like one of the item's image props fills it; any other name (a program you wrote has
  // no props) becomes one of the graphic's pictures by that name, for $.image(name) or threeImage($, name).
  const loose: Array<[string, string]> = [];
  for (const [k, val] of pairs(v.image, "image")) {
    if (item.props[k]) props[k] = val;
    else loose.push([k, val]);
  }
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
    ...(v.duration ? { duration: num(v.duration, "duration") } : {}),
    ...(v.fps ? { fps: num(v.fps, "fps") } : {}),
    ...(v.width ? { width: num(v.width, "width") } : {}),
    ...(v.bg ? { background: v.bg } : {}),
    ...(v.words ? { words: readWords(v.words, num(v.offset, "offset") ?? 0) } : {}),
    ...(Object.keys(beats).length ? { beats } : {}),
    ...(v.motion?.length ? { motion: mergeMotion(base.motion, parseMotionArgs(v.motion)) } : {}),
    ...(v.mood ? { mood: v.mood } : {}),
    ...(v.seed !== undefined ? { seed: num(v.seed, "seed") } : {}),
    ...(v.speed ? { speed: num(v.speed, "speed") } : {}),
    ...(v.sound || v.bed || v["sound-level"] || v["sound-out"] ? { sound: v["sound-level"] ? { level: num(v["sound-level"], "sound-level") } : true } : {}),
    ...(v.bed ? { bed: v.bed } : {}),
    ...(v["sound-out"] ? { soundOut: v["sound-out"] } : {}),
    ...blurOption(v),
    ...(v.from ? { from: num(v.from, "from") } : {}),
    ...(v.to ? { to: num(v.to, "to") } : {}),
    ...threeOption(v.three ?? process.env.VOLITO_THREE),
  };
  opts.media = await loadMedia(item, props);
  for (const [k, val] of loose) opts.media[k] = await loadImage(val);
  return opts;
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

function progress(quiet?: boolean): ((done: number, total: number) => void) | undefined {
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

/** render, still, sheet, check, validate and timeline for a film file. */
/** A film with the command line's options over the file's: the frame, the look, the default transition, the bed. */
function filmWith(loaded: ReturnType<typeof loadFilmFile>, v: Values): ReturnType<typeof loadFilmFile> {
  const film = { ...loaded.film };
  if (v.aspect) film.aspect = v.aspect;
  // A DESIGN.md named on the command line is relative to where the command runs, not to the film's folder.
  if (v.style) film.style = existsSync(v.style) ? resolve(v.style) : v.style;
  const colors: Record<string, string> = {};
  for (const k of ["accent", "accent2", "ink", "paper", "surface", "mode", "display", "text", "mono"] as const) if (v[k]) colors[k] = v[k]!;
  if (Object.keys(colors).length) film.colors = { ...(film.colors ?? {}), ...colors } as typeof film.colors;
  if (v.bg && v.bg !== "transparent") film.background = v.bg;
  if (v.transition) film.transition = v.transition as typeof film.transition;
  if (v.fps) film.fps = num(v.fps, "fps");
  if (v.bed) film.sound = { ...(typeof film.sound === "object" && film.sound ? film.sound : {}), bed: v.bed } as typeof film.sound;
  return { ...loaded, film };
}

async function filmCommand(cmd: string, file: string, v: Values, lib: ReturnType<typeof library>): Promise<number> {
  const loaded = filmWith(loadFilmFile(file), v);
  switch (cmd) {
    case "validate":
    case "timeline": {
      const rep = validateFilm(loaded.film, { dir: loaded.dir, lib });
      const ok = rep.ok && !(v.strict && rep.warnings.length);
      process.stdout.write(v.json ? `${JSON.stringify({ ...rep, ok }, null, 2)}\n` : `${cmd === "timeline" && rep.timeline ? rep.timeline : `${ok ? "✓" : "✗"} ${file}\n${describeFilmCheck(rep)}`}\n`);
      return ok ? 0 : 1;
    }
    case "check": {
      const rep = await checkFilm(loaded, lib);
      process.stdout.write(v.json ? `${JSON.stringify(rep, null, 2)}\n` : `${file}: ${describeFilmCheck(rep)}\n`);
      return rep.ok && !(v["strict-layout"] && rep.scenes.some((s) => s.layout.some((f) => f.level === "warning"))) ? 0 : 1;
    }
    case "still": {
      const fs = await openFilm(loaded, lib, { ...(v.width ? { width: num(v.width, "width") } : {}) });
      try {
        const t = v.t ? num(v.t, "t")! : fs.duration / 2;
        const r = await renderFilmStill(fs, t, v.out ?? "film.png");
        warn(fs.warnings, v.quiet);
        process.stdout.write(v.json ? `${JSON.stringify({ file: r.file, width: r.width, height: r.height, t: r.t }, null, 2)}\n` : `${r.file}\n  ${r.width}×${r.height} at ${r.t.toFixed(2)} s of ${fs.duration.toFixed(2)} s\n`);
      } finally {
        await closeFilm(fs);
      }
      return 0;
    }
    case "sheet": {
      const times = v.times ? v.times.split(",").map((s) => num(s.trim(), "times")!) : undefined;
      const r = await renderFilmSheet(loaded, lib, { ...(times ? { times } : {}), ...(v.cols ? { cols: num(v.cols, "cols") } : {}) });
      const out = resolve(v.out ?? "film-sheet.png");
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, r.png);
      warn(r.warnings, v.quiet);
      process.stdout.write(v.json ? `${JSON.stringify({ file: out, times: r.times }, null, 2)}\n` : `${out}\n  ${r.times.length} frames at ${r.times.map((t) => t.toFixed(2)).join(", ")} s\n`);
      return 0;
    }
    default: {
      if (v.format && !(VIDEO_FORMATS as readonly string[]).includes(v.format)) throw new MotionError(`--format is one of ${VIDEO_FORMATS.join(", ")}`);
      const r = await renderFilm(loaded, lib, {
        ...(v.format ? { format: v.format as VideoFormat } : {}),
        ...(v.out ? { out: v.out } : {}),
        ...(v.fps ? { fps: num(v.fps, "fps") } : {}),
        ...(v.width ? { width: num(v.width, "width") } : {}),
        ...(v.sound ? { sound: true } : {}),
        ...(v["sound-out"] ? { soundOut: v["sound-out"] } : {}),
        ...blurOption(v),
        ...(v.from ? { from: num(v.from, "from") } : {}),
        ...(v.to ? { to: num(v.to, "to") } : {}),
        onProgress: progress(v.quiet),
      });
      warn(r.warnings, v.quiet);
      if (v.json) process.stdout.write(`${JSON.stringify(r, null, 2)}\n`);
      else process.stdout.write(`${r.file}\n  ${r.format} · ${r.scenes} scenes · ${r.width}×${r.height} · ${r.fps} fps · ${r.duration.toFixed(2)} s · ${r.frames} frames (${r.drawn} drawn)${r.bytes ? ` · ${bytes(r.bytes)}` : ""}${r.sound ? ` · sound: ${r.sound.cues.length} cues${r.sound.bed ? ` on a ${r.sound.bed.key} ${r.sound.bed.mode} bed` : ""}` : ""} · ${(r.ms / 1000).toFixed(1)} s\n`);
      return 0;
    }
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
  if (rest.length && cmd !== "film" && cmd !== "moments" && cmd !== "search") throw new MotionError(`unexpected "${rest.join(" ")}" — options start with --`);
  const lib = library(v.packs ?? []);
  // A film file goes where an item goes: render, still, sheet, check, validate and timeline take it whole.
  const film = target && ["render", "still", "sheet", "check", "validate", "timeline"].includes(cmd) && isFilmFile(target) ? target : null;
  if (film) return filmCommand(cmd, film, v, lib);
  // A spec file stands in for an item: its options are the base the command line adds to.
  const loaded: LoadedSpec | null = target && cmd !== "validate" && cmd !== "bundle" ? (isBundleFile(target) ? loadBundleFile(target) : isSpecFile(target) ? loadSpecFile(target) : null) : null;
  const need = () => {
    if (!target) throw new MotionError(`${cmd} needs an item (see: volito list)`);
    return loaded ? itemOfSpec(loaded, lib) : findItem(target, lib);
  };
  const optionsFor = (item: MotionItem) => buildOptions(v, item, loaded ? specToOptions(loaded, item) : {});

  switch (cmd) {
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
      for (const [k, val] of [...pairs(v.prop, "prop"), ...pairs(v.image, "image")]) props[k] = val;
      const colors: Record<string, string> = { ...(base?.colors ?? {}) };
      for (const k of ["accent", "accent2", "ink", "paper", "surface", "mode", "display", "text", "mono"] as const) if (v[k]) colors[k] = v[k]!;
      const beats: Record<string, number> = { ...(base?.beats ?? {}) };
      for (const [k, val] of pairs(v.beat, "beat")) beats[k] = num(val, "beat")!;
      const out = v.out ?? `${item.id}.volito.json`;
      const spec = specFrom({
        ...(base ?? {}),
        ...(loaded ? {} : item.pack === "custom" || item.pack === "local" ? { program: relativeTo(out, target!) } : { item: item.ref }),
        props,
        ...(v.style ? { style: /\.(md|markdown|txt)$/i.test(v.style) ? relativeTo(out, v.style) : v.style } : {}),
        colors: colors as never,
        ...(v.aspect ? { aspect: v.aspect } : {}),
        ...(v.duration ? { duration: num(v.duration, "duration") } : {}),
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
        ...(v.sound || v.bed || v["sound-level"] ? { sound: v.bed || v["sound-level"] ? { ...(v.bed ? { bed: v.bed } : {}), ...(v["sound-level"] ? { level: num(v["sound-level"], "sound-level") } : {}) } : true } : {}),
        ...(v.format ? { render: { ...(base?.render ?? {}), format: v.format as never } } : {}),
      });
      const rep = validateSpec(spec, { dir: dirname(resolve(out)), lib });
      if (!rep.ok) throw new MotionError(`that spec would not render:\n${formatIssues(rep.errors)}`);
      mkdirSync(dirname(resolve(out)), { recursive: true });
      writeFileSync(resolve(out), `${JSON.stringify(spec, null, 2)}\n`);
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
      const names = Object.keys(b.files);
      process.stdout.write(`${out}\n  the spec${names.length ? ` and ${names.join(", ")}` : ""} · ${bytes(statSync(out).size)}\n`);
      return 0;
    }
    case "schema":
      process.stdout.write(`${JSON.stringify(target === "film" ? filmJsonSchema() : specJsonSchema(), null, 2)}\n`);
      return 0;
    case "timeline":
      throw new MotionError("timeline needs a film file (.json with \"volito\": 1 and \"scenes\") — start one with: volito film <item> <item> …");
    case "moments": {
      const words = [target, ...rest].filter(Boolean).join(" ") || v.search;
      if (v.role && !(MOMENT_ROLES as readonly string[]).includes(v.role)) throw new MotionError(`--role is one of ${MOMENT_ROLES.join(", ")}`);
      if (v.mechanic && !(MOMENT_MECHANICS as readonly string[]).includes(v.mechanic)) throw new MotionError(`--mechanic is one of ${MOMENT_MECHANICS.join(", ")}`);
      if (v.slot && !(SLOT_KINDS as readonly string[]).includes(v.slot)) throw new MotionError(`--slot is one of ${SLOT_KINDS.join(", ")}`);
      const hits = queryMoments(lib.items, { search: words, role: v.role as never, mechanic: v.mechanic as never, slot: v.slot as never });
      if (v.export) {
        const r = await exportMoments(lib, { outDir: v.export, only: words || v.role || v.mechanic || v.slot ? hits.map((h) => h.item.ref) : undefined, ...(v.aspect ? { aspect: parseAspect(v.aspect) } : {}), ...(v.style ? { style: readStyleArg(v.style) } : {}), ...(v.width ? { width: num(v.width, "width") } : {}), ...(v.format ? { format: v.format as VideoFormat } : {}), onMoment: v.quiet ? undefined : (ref, done, total) => process.stderr.write(`  ${done}/${total} ${ref}\n`) });
        warn(r.warnings, v.quiet);
        process.stdout.write(`${join(r.dir, "manifest.json")}\n  ${r.manifest.count} moments · ${Object.entries(r.manifest.roles).map(([k, n]) => `${n} ${k}`).join(" · ")}\n`);
        return 0;
      }
      if (v.json) {
        const all = libraryManifest(lib);
        const keep = new Set(hits.map((h) => h.item.ref));
        process.stdout.write(`${JSON.stringify(words || v.role || v.mechanic || v.slot ? { ...all, count: keep.size, moments: hits.map((h) => all.moments.find((m) => m.ref === h.item.ref)!) } : all, null, 2)}\n`);
        return 0;
      }
      if (!hits.length) {
        process.stdout.write("no moments match\n");
        return 0;
      }
      if (words) for (const h of hits.slice(0, 12)) process.stdout.write(`${momentLine(h.item)}\n    ${h.item.moment.why}\n`);
      else
        for (const role of MOMENT_ROLES) {
          const mine = hits.filter((h) => h.item.moment.role === role);
          if (!mine.length) continue;
          process.stdout.write(`\n${role.toUpperCase()} (${mine.length})\n`);
          const w = Math.max(...mine.map((h) => h.item.id.length));
          for (const h of mine) process.stdout.write(`  ${h.item.id.padEnd(w)}  ${String(h.item.duration.default).padStart(4)}s  ${h.item.name} — ${h.item.moment.mechanics.slice(0, 3).join(", ")}\n`);
        }
      process.stdout.write(words ? "" : `\n${hits.length} moments · volito moment <id> for one's spec · volito film <id> <id> … to start a film\n`);
      return 0;
    }
    case "moment": {
      const item = need();
      if (!isMoment(item)) throw new MotionError(`${item.ref} is a graphic, not a moment (see: volito moments)`);
      const spec = await momentSpec(item, { ...(v.aspect ? { aspect: parseAspect(v.aspect) } : {}), ...(v.style ? { style: readStyleArg(v.style) } : {}) });
      process.stdout.write(v.json ? `${JSON.stringify(v.code ? { ...spec, code: item.code } : spec, null, 2)}\n` : `${describeMoment(spec)}${v.code ? `\n\ncode:\n${item.code}` : ""}\n`);
      return 0;
    }
    case "search": {
      const words = [target, ...rest].filter(Boolean).join(" ");
      if (!words) throw new MotionError("search needs words: volito search a number that counts up");
      const hits = rankItems(lib.items, words, { limit: 12 });
      if (v.json) process.stdout.write(`${JSON.stringify(hits.map((h) => ({ ref: h.item.ref, name: h.item.name, description: h.item.description, moment: h.item.moment?.role ?? null, score: Math.round(h.score * 100) / 100, matched: h.matched })), null, 2)}\n`);
      else if (!hits.length) process.stdout.write("nothing close — try other words, or volito list\n");
      else for (const h of hits) process.stdout.write(`  ${h.item.ref.padEnd(30)} ${h.item.moment ? `${h.item.moment.role} moment` : h.item.placement === "overlay" ? "overlay" : "full"} · ${h.item.name} — ${h.item.description.slice(0, 90)}\n`);
      return 0;
    }
    case "registry": {
      const map = registryMap(), tally = registryTally(map);
      const q = (target ?? "").toLowerCase();
      const one = q ? registryEntry(q) : undefined;
      const rows = one ? [one] : q ? map.entries.filter((e) => [e.name, e.title, e.item ?? "", e.transition ?? "", e.how ?? ""].join(" ").toLowerCase().includes(q)) : map.entries;
      if (v.json) {
        process.stdout.write(`${JSON.stringify(q ? rows : { count: map.count, tally, problems: registryProblems(lib.items, MIX_KINDS), entries: rows }, null, 2)}\n`);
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
    case "film": {
      const refs = [target, ...rest].filter(Boolean) as string[];
      if (!refs.length) throw new MotionError("film needs its scenes, in order: volito film --own hook demo proof close (scenes of your own to write), or volito film question-typed product-reveal cta-button (a quick cut from library moments)");
      if (v.transition && !(MIX_KINDS as readonly string[]).includes(v.transition)) throw new MotionError(`--transition is one of ${MIX_KINDS.map((k) => `${k} (${MIX_NOTES[k]})`).join("; ")}`);
      if (v.own) {
        // Scenes of the film's own: a program for each name, started from a staged scene of its kind.
        const out = resolve(v.out ?? "film.json"), base = dirname(out);
        if (existsSync(out) && !v.force) throw new MotionError(`${out} already exists (--force writes over it)`);
        const names = refs.map((r) => ({ id: r.split("=")[0]!.trim(), kind: r.split("=")[1]?.trim() }));
        const scenes: Array<Record<string, unknown>> = [];
        const written: string[] = [];
        names.forEach((n, i) => {
          // A pack item named among them stays a library scene.
          if (n.id.includes("/")) {
            scenes.push({ id: findItem(n.id, lib).id, item: findItem(n.id, lib).ref });
            return;
          }
          if (!SLUG.test(n.id)) throw new MotionError(`"${n.id}" is not a scene name: lowercase words joined by hyphens`);
          if (n.kind && !(SCENE_KINDS as readonly string[]).includes(n.kind)) throw new MotionError(`${n.id}=${n.kind}: a scene starts as one of ${SCENE_KINDS.join(", ")}`);
          const kind = (n.kind as SceneKind | undefined) ?? sceneKindAt(i, names.length);
          const file = join(base, "scenes", `${n.id}.js`);
          if (existsSync(file) && !v.force) throw new MotionError(`${file} already exists (--force writes over it)`);
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(file, readFileSync(join(packsDir(), "..", "templates", "scene", `${kind}.js`), "utf8"));
          written.push(`scenes/${n.id}.js (${kind}: ${SCENE_KIND_NOTES[kind]})`);
          scenes.push({ id: n.id, program: `scenes/${n.id}.js`, placement: "full", duration: SCENE_KIND_SECONDS[kind] });
        });
        const spec = { $schema: "https://volito.dev/schema/film.v1.json", volito: 1, aspect: v.aspect ?? "16:9", ...(v.style ? { style: v.style } : {}), transition: v.transition ?? "fade", sound: true, scenes };
        mkdirSync(base, { recursive: true });
        writeFileSync(out, `${JSON.stringify(spec, null, 2)}\n`);
        const rep = validateFilm(spec, { dir: base, lib });
        process.stdout.write(`${out}\n${written.map((w) => `  ${w}`).join("\n")}\n${rep.timeline ?? ""}\n  each scene is a starting point, not the film: rewrite it for your subject (volito api lists the director's kit),\n  then: volito check ${JSON.stringify(v.out ?? "film.json")} · volito sheet … · volito render … --sound\n`);
        return 0;
      }
      const spec = filmFrom(refs, lib, { aspect: v.aspect, style: v.style, transition: v.transition });
      const out = resolve(v.out ?? "film.json");
      if (existsSync(out) && !v.force) throw new MotionError(`${out} already exists (--force writes over it)`);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, `${JSON.stringify(spec, null, 2)}\n`);
      const rep = validateFilm(spec, { dir: dirname(out), lib });
      process.stdout.write(`${out}\n${rep.timeline ?? ""}\n  a quick cut from the library: fill each scene's props with your own, then direct it — a "camera", a "box" or "keys"\n  on a scene, "motion" on its parts — and write the scenes that carry your subject: volito scene <id> --film ${JSON.stringify(v.out ?? "film.json")}\n  then: volito check ${JSON.stringify(v.out ?? "film.json")} · volito sheet … · volito render …\n`);
      return 0;
    }
    case "scene": {
      if (!target || !SLUG.test(target)) throw new MotionError("scene needs a name: lowercase words joined by hyphens (volito scene demo --kind demo)");
      const filmPath = v.film ? resolve(v.film) : existsSync(resolve("film.json")) && isFilmFile(resolve("film.json")) ? resolve("film.json") : null;
      if (v.film && !isFilmFile(filmPath!)) throw new MotionError(`${v.film} is not a film file`);
      const base = filmPath ? dirname(filmPath) : process.cwd();
      const dir = resolve(base, v.dir ?? "scenes");
      let entry: Record<string, unknown>, made: string;
      if (v.from) {
        // A library graphic's own source, to change as freely as anything written here.
        const item = findItem(v.from, lib), out = join(dir, target);
        if (existsSync(out)) throw new MotionError(`${out} already exists`);
        mkdirSync(out, { recursive: true });
        const { code, pack: _p, ref: _r, ...manifest } = item;
        writeFileSync(join(out, "item.json"), `${JSON.stringify({ ...manifest, id: target }, null, 2)}\n`);
        writeFileSync(join(out, "frame.js"), code);
        made = `${out}\n  ${item.ref}'s source: item.json (its props) and frame.js (how it is drawn) — change anything`;
        entry = { id: target, item: relative(base, out).split("\\").join("/") };
      } else {
        const kind = (v.kind ?? "open") as SceneKind;
        if (!(SCENE_KINDS as readonly string[]).includes(kind)) throw new MotionError(`--kind is one of ${SCENE_KINDS.map((k) => `${k} (${SCENE_KIND_NOTES[k]})`).join("; ")}`);
        const out = join(dir, `${target}.js`);
        if (existsSync(out)) throw new MotionError(`${out} already exists`);
        mkdirSync(dir, { recursive: true });
        writeFileSync(out, readFileSync(join(packsDir(), "..", "templates", "scene", `${kind}.js`), "utf8"));
        made = `${out}\n  starts as: ${SCENE_KIND_NOTES[kind]} — a starting point; rewrite it for your subject (volito api lists the director's kit)`;
        entry = { id: target, program: relative(base, out).split("\\").join("/"), placement: "full", duration: num(v.duration, "duration") ?? SCENE_KIND_SECONDS[kind] };
      }
      if (filmPath) {
        const doc = JSON.parse(readFileSync(filmPath, "utf8")) as { scenes: Array<Record<string, unknown>> };
        if (doc.scenes.some((sc) => String(sc.id ?? "").toLowerCase() === target)) throw new MotionError(`${v.film ?? "film.json"} already has a scene named "${target}"`);
        doc.scenes.push(entry);
        writeFileSync(filmPath, `${JSON.stringify(doc, null, 2)}\n`);
        made += `\n  added to ${relative(process.cwd(), filmPath) || filmPath} as its last scene (move it where it belongs)`;
      } else made += `\n  in a film: ${JSON.stringify(entry)}`;
      process.stdout.write(`${made}\n  then: volito check ${JSON.stringify(relative(process.cwd(), v.from ? join(dir, target) : join(dir, `${target}.js`)))} · volito sheet …\n`);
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
      warn(r.warnings, v.quiet);
      if (v.json) process.stdout.write(`${JSON.stringify(r, null, 2)}\n`);
      else process.stdout.write(`${r.file}\n  ${r.format} · ${r.width}×${r.height} · ${r.fps} fps · ${r.duration.toFixed(2)} s · ${r.frames} frames (${r.drawn} drawn)${r.bytes ? ` · ${bytes(r.bytes)}` : ""}${r.sound ? ` · sound: ${r.sound.cues.length} cues${r.sound.bed ? ` on a ${r.sound.bed.key} ${r.sound.bed.mode} bed` : ""}${r.sound.file ? ` → ${r.sound.file}` : ""}` : ""} · ${(r.ms / 1000).toFixed(1)} s\n`);
      return 0;
    }
    case "still": {
      const item = need();
      const opts = await optionsFor(item);
      const format = v.format === "svg" || v.out?.endsWith(".svg") ? "svg" : "png";
      const out = v.out ?? `${item.id}.${format}`;
      const r = await renderStill(item, { ...opts, format, out, ...(v.t ? { t: num(v.t, "t") } : {}) });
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
      warn(r.warnings, v.quiet);
      process.stdout.write(v.json ? `${JSON.stringify({ file: out, times: r.times, warnings: r.warnings }, null, 2)}\n` : `${out}\n  ${r.times.length} frames at ${r.times.map((t) => t.toFixed(2)).join(", ")} s\n`);
      return 0;
    }
    case "review": {
      const item = need();
      const opts = await optionsFor(item);
      const { describeReview, reviewItem } = await import("./node/review.js");
      const rep = await reviewItem(item, { ...opts, ...(v.aspect ? { aspects: [parseAspect(v.aspect)] } : {}), outDir: v.out ?? join("volito-review", item.id) });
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
      process.stdout.write(`${dir}\n  edit frame.js, then: volito still ${JSON.stringify(dir)} — or render it the same way\n`);
      return 0;
    }
    case "new": {
      if (!target || !/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(target)) throw new MotionError("new needs an id: lowercase words joined by hyphens");
      const dir = resolve(v.dir ?? "motion", target);
      if (existsSync(dir)) throw new MotionError(`${dir} already exists`);
      cpSync(join(packsDir(), "..", "templates", v.moment ? "moment" : "item"), dir, { recursive: true });
      const manifest = JSON.parse(readFileSync(join(dir, "item.json"), "utf8")) as Record<string, unknown>;
      manifest.id = target;
      manifest.name = target.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
      writeFileSync(join(dir, "item.json"), `${JSON.stringify(manifest, null, 2)}\n`);
      process.stdout.write(`${dir}\n  edit item.json and frame.js, then: volito check ${JSON.stringify(dir)} · volito sheet ${JSON.stringify(dir)}${v.moment ? ` · volito moment ${JSON.stringify(dir)}` : ""}\n`);
      return 0;
    }
    case "sound": {
      const item = need();
      const opts = await optionsFor(item);
      const r = await renderSoundFile(item, { ...opts, sound: opts.sound ?? true, out: v.out ?? `${item.id}.wav` });
      warn(r.warnings, v.quiet);
      if (v.json) process.stdout.write(`${JSON.stringify({ file: r.file, duration: r.duration, peak: r.peak, bed: r.bed, cues: r.cues }, null, 2)}\n`);
      else process.stdout.write(`${r.file}\n  ${r.duration.toFixed(2)} s · ${r.cues.length} cues${r.bed ? ` · bed ${r.bed.key} ${r.bed.mode}` : ""} · peak ${r.peak.toFixed(2)}\n${describeCues(r.cues)}\n`);
      return 0;
    }
    case "api":
      process.stdout.write(`${MG_API_REFERENCE}\n\n${LIBRARY_GUIDE}\n\n${SOUND_GUIDE}\n`);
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
    if (code >= 0) process.exitCode = code;
  },
  (err: unknown) => {
    const e = err as Error;
    const known = e instanceof MotionError || e?.name === "ProgramError" || e?.name === "FfmpegMissing" || (e as { code?: string })?.code?.startsWith?.("ERR_PARSE_ARGS");
    process.stderr.write(`volito: ${known ? e.message : (e?.stack ?? String(err))}\n`);
    process.exitCode = 2;
  },
);

