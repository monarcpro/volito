/**
 * Films in Node: a film file read and checked, every scene opened as its own program, each frame of the film
 * drawn by layering the scenes on screen at that moment (mixing two of them through a transition), and the whole
 * thing rendered to one video with one sound track made of every scene's own sound.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import type { TitleProgram } from "../engine.js";
import { type ActiveLayer, type FilmScene, type FilmSpec, type PlacedScene, type Timeline, filmTime, isFilmDoc, layersAt, mixMarkup, namespaceIds, parseFilm, resolveTimeline, timelineText } from "../film.js";
import { isMoment } from "../moments.js";
import { type MotionItem, MotionError, canvasFor, parseAspect } from "../pack.js";
import { type SoundCue, type SoundSpec, renderSound, wavEncode } from "../sound.js";
import type { GraphicSpec, SpecIssue } from "../spec.js";
import { checkItem } from "./check.js";
import { FfmpegMissing, probeFfmpeg } from "./ffmpeg.js";
import { fontFilesFor, fontFilesForDocument } from "./fonts.js";
import { loadMedia } from "./inputs.js";
import type { LayoutFinding } from "./layout.js";
import { type Library, findItem, library } from "./packs.js";
import { type FrameJob, type RenderOptions, type Session, type SoundResult, type VideoFormat, type VideoResult, VIDEO_FORMATS, audioArgs, blurOf, closeSession, designSound, encodeFrames, formatFromPath, frameDocument, openSession, parseError, programFrame, resvgOptions } from "./render.js";
import { itemOfSpec, specToOptions, validateSpec } from "./spec.js";

export interface LoadedFilm {
  film: FilmSpec;
  /** The folder its paths are relative to. */
  dir: string;
  file?: string;
}

/** A path that holds a film: a .json file with "volito" and scenes. */
export function isFilmFile(path: string): boolean {
  if (!/\.json$/i.test(path)) return false;
  const p = resolve(path);
  if (!existsSync(p) || !statSync(p).isFile()) return false;
  try {
    const doc = JSON.parse(readFileSync(p, "utf8")) as unknown;
    return isFilmDoc(doc) && "volito" in (doc as object);
  } catch {
    return false;
  }
}

const issues = (list: SpecIssue[], mark = "✗") => list.map((i) => `  ${mark} ${i.path ? `${i.path}: ` : ""}${i.message}`).join("\n");

/** Read and shape-check a film file; throws with every problem listed. */
export function loadFilmFile(path: string): LoadedFilm {
  const file = resolve(path);
  let doc: unknown;
  try {
    doc = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    throw new MotionError(`${path} is not valid JSON: ${(e as Error).message}`);
  }
  const { film, errors } = parseFilm(doc);
  if (!film) throw new MotionError(`${path} is not a valid film:\n${issues(errors)}`);
  return { film, dir: dirname(file), file };
}

/** A film given as a path or as the document itself. */
export function loadFilm(input: string | Record<string, unknown>, dir = process.cwd()): LoadedFilm {
  if (typeof input === "string") return loadFilmFile(input);
  const { film, errors } = parseFilm(input);
  if (!film) throw new MotionError(`not a valid film:\n${issues(errors)}`);
  return { film, dir };
}

/** A scene as the Graphic spec it would be by itself (the film's style and colours under its own). */
function sceneSpec(film: FilmSpec, sc: FilmScene): GraphicSpec {
  const colors = { ...(film.colors ?? {}), ...(sc.colors ?? {}) };
  return {
    volito: 1,
    ...(sc.item ? { item: sc.item } : {}),
    ...(sc.program ? { program: sc.program } : {}),
    ...(sc.code ? { code: sc.code } : {}),
    ...(sc.placement && !sc.item ? { placement: sc.placement } : {}),
    ...(sc.props ? { props: sc.props } : {}),
    ...(sc.style ?? film.style ? { style: sc.style ?? film.style } : {}),
    ...(Object.keys(colors).length ? { colors } : {}),
    ...(sc.words !== undefined ? { words: sc.words } : {}),
    ...(sc.offset !== undefined ? { offset: sc.offset } : {}),
    ...(sc.beats ? { beats: sc.beats } : {}),
    ...(sc.motion ? { motion: sc.motion } : {}),
    ...(sc.mood ? { mood: sc.mood } : {}),
    ...(sc.seed !== undefined ? { seed: sc.seed } : {}),
    ...(sc.speed ? { speed: sc.speed } : {}),
  } as GraphicSpec;
}

export interface FilmEntry {
  placed: PlacedScene;
  item: MotionItem;
  options: RenderOptions;
  /** The scene in the film file; null for a transition laid over a cut. */
  scene: FilmScene | null;
  session?: Session;
}

export interface FilmSession {
  loaded: LoadedFilm;
  timeline: Timeline;
  entries: FilmEntry[];
  /** The canvas every scene is drawn on, and the output's size. */
  canvas: { width: number; height: number };
  width: number;
  height: number;
  fps: number;
  duration: number;
  background: string;
  warnings: string[];
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Open a film: find every scene's item, place the scenes, and get each one's options ready (programs start on first use). */
export async function openFilm(loaded: LoadedFilm, lib: Library = library(), opts: { width?: number; fps?: number } = {}): Promise<FilmSession> {
  const { film, dir } = loaded;
  const aspect = film.aspect ? parseAspect(film.aspect) : "16:9";
  const canvas = canvasFor(aspect);
  const fps = Math.max(1, Math.min(120, Math.round(opts.fps ?? film.fps ?? 30)));
  const outW = Math.max(16, Math.min(8192, Math.round(opts.width ?? film.width ?? canvas.width)));
  const width = outW % 2 ? outW + 1 : outW, height = Math.max(16, Math.round((width * canvas.height) / canvas.width / 2) * 2);
  const background = film.background && HEX.test(film.background.trim()) ? film.background.trim() : "#000000";
  const warnings: string[] = [];
  const items = film.scenes.map((sc, i) => {
    try {
      return itemOfSpec({ spec: sceneSpec(film, sc), dir }, lib);
    } catch (e) {
      throw new MotionError(`scene ${sc.id ?? i + 1}: ${(e as Error).message}`);
    }
  });
  const timeline = resolveTimeline(
    film.scenes.map((sc, i) => ({ id: sc.id, natural: items[i]!.duration.default, placement: items[i]!.placement, start: sc.start, duration: sc.duration, track: sc.track, from: sc.from, rate: sc.rate, transition: sc.transition, hold: sc.hold })),
    film.transition,
  );
  if (timeline.errors.length) throw new MotionError(`the film's timeline does not work:\n${issues(timeline.errors)}`);
  for (const w of timeline.warnings) warnings.push(`${w.path}: ${w.message}`);
  const entries: FilmEntry[] = [];
  for (const placed of timeline.scenes) {
    const sc = film.scenes[placed.index]!, item = items[placed.index]!;
    const base = specToOptions({ spec: sceneSpec(film, sc), dir }, item);
    // A scene that holds to its cut never plays its exit: its "out" moment is put at its end.
    const beats = placed.hold ? { ...(base.beats ?? {}), out: 600 } : base.beats;
    const options: RenderOptions = { ...base, aspect, fps, width, duration: placed.programDuration, ...(beats ? { beats } : {}) };
    options.media = await loadMedia(item, options.props ?? {});
    entries.push({ placed, item, options, scene: sc });
  }
  // A transitions-pack item named on a scene is laid over the cut, its middle on the cut.
  for (const placed of timeline.scenes) {
    const tr = placed.transition;
    if (!tr || tr.kind !== "item" || !tr.item) continue;
    let item: MotionItem;
    try {
      item = findItem(tr.item, lib);
    } catch (e) {
      throw new MotionError(`scene ${placed.id}: transition ${(e as Error).message}`);
    }
    const d = Math.max(item.duration.min ?? 0.2, Math.min(item.duration.max ?? 4, tr.duration));
    const start = Math.max(0, placed.start - d / 2);
    const over: PlacedScene = { index: -1, id: `${placed.id}-transition`, start, end: Math.min(timeline.duration, start + d), track: 99, placement: "overlay", from: 0, rate: 1, programDuration: d, hold: false, transition: null, over: null };
    const base = specToOptions({ spec: { volito: 1, item: item.ref, ...(tr.props ? { props: tr.props } : {}), ...(film.style ? { style: film.style } : {}), ...(film.colors ? { colors: film.colors } : {}) } as GraphicSpec, dir }, item);
    entries.push({ placed: over, item, options: { ...base, aspect, fps, width, duration: d }, scene: null });
  }
  return { loaded, timeline, entries, canvas, width, height, fps, duration: timeline.duration, background, warnings };
}

export async function closeFilm(fs: FilmSession): Promise<void> {
  for (const e of fs.entries) {
    const s = e.session;
    e.session = undefined;
    if (s) await closeSession(s);
  }
}

async function sessionOf(fs: FilmSession, e: FilmEntry): Promise<Session> {
  if (!e.session) {
    try {
      e.session = await openSession(e.item, e.options);
    } catch (err) {
      throw new MotionError(`scene ${e.placed.id}: ${(err as Error).message}`);
    }
    for (const w of e.session.warnings) if (!fs.warnings.includes(`${e.placed.id}: ${w}`)) fs.warnings.push(`${e.placed.id}: ${w}`);
  }
  return e.session;
}

/** The film's frame at T as a document: the scenes on screen layered bottom to top, two of them mixed when a transition is running. */
export async function filmFrame(fs: FilmSession, T: number): Promise<FrameJob> {
  const t = Math.max(0, Math.min(fs.duration, T));
  const layers: ActiveLayer[] = layersAt(fs.timeline, t);
  // Transitions laid over cuts are entries of their own, on top.
  const extra = fs.entries.filter((e) => e.scene === null && t >= e.placed.start - 1e-9 && t < e.placed.end - 1e-9);
  const drawn: Array<{ layer: ActiveLayer; entry: FilmEntry; svg: string; defs: string }> = [];
  for (const layer of layers) {
    const entry = fs.entries.find((e) => e.scene !== null && e.placed.index === layer.scene.index)!;
    const s = await sessionOf(fs, entry);
    const f = await programFrame(s, layer.t);
    drawn.push({ layer, entry, svg: f.svg, defs: f.defs });
  }
  for (const entry of extra) {
    const s = await sessionOf(fs, entry);
    const f = await programFrame(s, t - entry.placed.start);
    drawn.push({ layer: { scene: entry.placed, t: t - entry.placed.start }, entry, svg: f.svg, defs: f.defs });
  }
  const { width: W, height: H } = fs.canvas;
  let svg = "", defs = "";
  const plain = drawn.length === 1 && !drawn[0]!.layer.mix && drawn[0]!.entry.scene?.opacity === undefined;
  if (plain) {
    // One scene by itself is drawn exactly as it would be alone: the same frame, byte for byte.
    svg = drawn[0]!.svg;
    defs = drawn[0]!.defs;
  } else {
    const parts = drawn.map((d, i) => ({ ...d, ...namespaceIds({ svg: d.svg, defs: d.defs }, `f${i}-`), used: false }));
    for (const part of parts) {
      if (part.used) continue;
      defs += part.defs;
      const op = part.entry.scene?.opacity;
      const wrap = (m: string) => (op !== undefined && op < 1 ? `<g opacity="${Math.round(op * 1000) / 1000}">${m}</g>` : m);
      // The outgoing scene of a mix is drawn by the mix, with the scene coming in over it.
      const incoming = parts.find((q) => !q.used && q !== part && q.layer.mix && q.layer.mix.over.index === part.layer.scene.index && part.entry.scene !== null);
      if (incoming && incoming.layer.mix) {
        const accent = incoming.entry.session?.built.style.colors.accent ?? "#FFFFFF";
        const m = mixMarkup(incoming.layer.mix.transition, incoming.layer.mix.p, part.svg, incoming.svg, W, H, `fmix${incoming.layer.scene.index}`, accent);
        defs += incoming.defs + m.defs;
        svg += wrap(m.svg);
        incoming.used = true;
      } else svg += wrap(part.svg);
      part.used = true;
    }
  }
  const doc = frameDocument({ width: W, height: H } as unknown as TitleProgram, { svg, defs }, fs.width, fs.height, { background: fs.background });
  return { doc, fonts: fontFilesForDocument(doc) };
}

/** One frame of a film as a PNG. */
export async function renderFilmStill(fs: FilmSession, T: number, out?: string): Promise<{ data: Buffer; width: number; height: number; t: number; file?: string }> {
  const f = await filmFrame(fs, T);
  let data: Buffer;
  try {
    data = Buffer.from(new Resvg(f.doc, resvgOptions(f.fonts, fs.width)).render().asPng());
  } catch (err) {
    throw parseError(err);
  }
  const r: { data: Buffer; width: number; height: number; t: number; file?: string } = { data, width: fs.width, height: fs.height, t: T };
  if (out) {
    r.file = resolve(out);
    mkdirSync(dirname(r.file), { recursive: true });
    writeFileSync(r.file, data);
  }
  return r;
}

/** The moments worth looking at: each picture scene early and late, and the middle of every transition. */
export function filmSheetTimes(tl: Timeline, limit = 24): Array<{ t: number; label: string }> {
  const out: Array<{ t: number; label: string }> = [];
  for (const s of [...tl.scenes].sort((a, b) => a.start - b.start)) {
    const len = s.end - s.start;
    if (s.transition && s.transition.kind !== "item") out.push({ t: s.start + s.transition.duration / 2, label: `into ${s.id}` });
    out.push({ t: s.start + Math.min(len * 0.45, Math.max(0.3, len * 0.3)), label: s.id });
    if (s.track === 0 || s.placement === "full") out.push({ t: s.end - Math.min(0.2, len * 0.1), label: `${s.id} (end)` });
  }
  out.sort((a, b) => a.t - b.t);
  if (out.length <= limit) return out;
  const step = out.length / limit;
  return Array.from({ length: limit }, (_, i) => out[Math.floor(i * step)]!);
}

/** A contact sheet of a film: its scenes and transitions in one picture, each tile named and timed. */
export async function renderFilmSheet(loaded: LoadedFilm, lib: Library = library(), opts: { times?: number[]; cols?: number; tileWidth?: number } = {}): Promise<{ png: Buffer; times: number[]; warnings: string[] }> {
  const fs = await openFilm(loaded, lib, { width: opts.tileWidth ?? 480 });
  try {
    const marks = opts.times?.length ? opts.times.map((t) => ({ t, label: "" })) : filmSheetTimes(fs.timeline);
    const tiles: string[] = [];
    for (const m of marks) tiles.push((await renderFilmStill(fs, m.t)).data.toString("base64"));
    const cols = Math.max(1, Math.min(marks.length, opts.cols ?? (fs.width > fs.height ? 3 : 5)));
    const rows = Math.ceil(marks.length / cols), gap = 12, label = 26;
    const W = cols * fs.width + (cols + 1) * gap, H = rows * (fs.height + label) + (rows + 1) * gap;
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#121418"/>`;
    marks.forEach((m, i) => {
      const x = gap + (i % cols) * (fs.width + gap), y = gap + Math.floor(i / cols) * (fs.height + label + gap);
      svg += `<text x="${x + 2}" y="${y + 18}" font-family="Inter" font-weight="600" font-size="16" fill="#9aa3ad">${m.t.toFixed(2)} s${m.label ? ` · ${m.label.replace(/&/g, "&amp;").replace(/</g, "&lt;")}` : ""}</text>`;
      svg += `<image x="${x}" y="${y + label}" width="${fs.width}" height="${fs.height}" href="data:image/png;base64,${tiles[i]}"/>`;
    });
    svg += "</svg>";
    return { png: Buffer.from(new Resvg(svg, resvgOptions(fontFilesFor(["Inter"]), W)).render().asPng()), times: marks.map((m) => m.t), warnings: fs.warnings };
  } finally {
    await closeFilm(fs);
  }
}

/** The film's sound: every scene's own cues at the film's times, over one pad when the film asks for one. */
export async function filmSound(fs: FilmSession): Promise<{ spec: SoundSpec; warnings: string[] }> {
  const want = fs.loaded.film.sound;
  const cues: SoundCue[] = [];
  const warnings: string[] = [];
  for (const e of fs.entries) {
    if (e.scene?.sound === false) continue;
    const s = await sessionOf(fs, e);
    const d = designSound(s, { sound: true, bed: false }, e.placed.programDuration);
    for (const c of d.spec.cues ?? []) {
      const T = filmTime(e.placed, c.at);
      if (T === null) continue;
      cues.push({ ...c, at: Math.round(T * 1000) / 1000 });
    }
  }
  cues.sort((a, b) => a.at - b.at);
  const spec: SoundSpec = { cues, auto: false, ...(typeof want === "object" && want.bed ? { bed: want.bed } : {}), ...(typeof want === "object" && want.level !== undefined ? { level: want.level } : {}) };
  if (!cues.length && !spec.bed) warnings.push("sound: no scene in this film makes a sound — add a bed (\"sound\": { \"bed\": \"Dm\" })");
  return { spec, warnings };
}

export interface FilmRenderOptions {
  format?: VideoFormat;
  out?: string;
  outDir?: string;
  fps?: number;
  width?: number;
  /** Mux the film's sound (default: what the film file says). */
  sound?: boolean;
  soundOut?: string;
  motionBlur?: RenderOptions["motionBlur"];
  /** Render only this stretch of the film, seconds. */
  from?: number;
  to?: number;
  concurrency?: number;
  onProgress?: (done: number, total: number) => void;
}

/** Render a film to one video file (or a folder of PNG frames): MP4 unless the name or the film says otherwise. */
export async function renderFilm(loaded: LoadedFilm, lib: Library = library(), opts: FilmRenderOptions = {}): Promise<VideoResult & { scenes: number }> {
  const started = performance.now();
  const film = loaded.film;
  const out = opts.out ?? film.render?.out;
  const format: VideoFormat = opts.format ?? (film.render?.format as VideoFormat | undefined) ?? (out ? formatFromPath(out) : null) ?? "mp4";
  if (!(VIDEO_FORMATS as readonly string[]).includes(format)) throw new MotionError(`unknown format "${format}" — use ${VIDEO_FORMATS.join(", ")}`);
  const ff = format === "png" ? null : probeFfmpeg();
  if (format !== "png" && !ff) throw new FfmpegMissing(`--format ${format}`);
  const fs = await openFilm(loaded, lib, { width: opts.width, fps: opts.fps });
  const name = (film.name ?? (loaded.file ? loaded.file.replace(/^.*[\\/]/, "").replace(/(\.film|\.volito)?\.json$/i, "") : "film")).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "film";
  const ext = format === "png" ? "" : format === "hevc" || format === "mov" ? ".mov" : `.${format}`;
  const file = resolve(out ?? join(opts.outDir ?? ".", `${name}-${fs.width}x${fs.height}${ext}`));
  if (format === "png") mkdirSync(file, { recursive: true });
  else mkdirSync(dirname(file), { recursive: true });
  const first = Math.max(0, Math.min(fs.duration, opts.from ?? 0)), end = Math.max(first, Math.min(fs.duration, opts.to ?? fs.duration));
  if (end - first < 1 / fs.fps) throw new MotionError(`nothing to render between ${first} s and ${end} s — the film is ${fs.duration} s long`);
  const total = Math.max(1, Math.round((end - first) * fs.fps));
  let soundTmp: string | null = null, audio: string | null = null, sound: SoundResult | undefined;
  try {
    const wantSound = opts.sound ?? !!film.sound;
    if ((wantSound || opts.soundOut) && first === 0) {
      const d = await filmSound(fs);
      fs.warnings.push(...d.warnings);
      const r = renderSound(d.spec, total / fs.fps);
      const wav = wavEncode(r.left, r.right, r.sampleRate);
      sound = { cues: r.cues, bed: r.bed, peak: r.peak, duration: total / fs.fps, warnings: r.warnings };
      if (opts.soundOut) {
        sound.file = resolve(opts.soundOut);
        mkdirSync(dirname(sound.file), { recursive: true });
        writeFileSync(sound.file, wav);
      }
      if (!ff || format === "png" || format === "gif") fs.warnings.push(`${format} carries no sound`);
      else if (!audioArgs(format, ff.encoders).length) fs.warnings.push(`this ffmpeg has no audio encoder for ${format} — the film has no sound`);
      else if (wantSound) {
        soundTmp = mkdtempSync(join(tmpdir(), "volito-film-"));
        audio = join(soundTmp, "sound.wav");
        writeFileSync(audio, wav);
      }
    } else if (wantSound && first > 0) fs.warnings.push("sound is made for a render that starts at the film's start — this stretch has none");
    const r = await encodeFrames({
      width: fs.width,
      height: fs.height,
      fps: fs.fps,
      total,
      format,
      file,
      alpha: false,
      audio,
      ffmpeg: ff,
      concurrency: opts.concurrency,
      blur: blurOf(opts.motionBlur ?? film.motionBlur),
      onProgress: opts.onProgress,
      frameAt: (t) => filmFrame(fs, first + t),
    });
    let bytes = 0;
    try {
      bytes = format === "png" ? 0 : statSync(file).size;
    } catch {
      /* reported as 0 */
    }
    return { file, format, width: fs.width, height: fs.height, fps: fs.fps, frames: total, duration: total / fs.fps, drawn: r.drawn, bytes, ms: Math.round(performance.now() - started), warnings: fs.warnings, scenes: fs.timeline.scenes.length, ...(sound ? { sound } : {}) };
  } finally {
    if (soundTmp) rmSync(soundTmp, { recursive: true, force: true });
    await closeFilm(fs);
  }
}

export interface FilmReport {
  ok: boolean;
  errors: SpecIssue[];
  warnings: SpecIssue[];
  /** The timeline as text, when the film could be placed. */
  timeline?: string;
  duration?: number;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Everything wrong with a film before a frame is drawn: its shape, each scene against its item (props, files,
 * style), the timeline (names, circles), and — for moments — any slot still showing the example it shipped with.
 */
export function validateFilm(input: unknown, opts: { dir?: string; lib?: Library } = {}): FilmReport {
  const dir = opts.dir ?? process.cwd(), lib = opts.lib ?? library();
  const { film, errors } = parseFilm(input);
  if (!film) return { ok: false, errors, warnings: [] };
  const errs: SpecIssue[] = [], warnings: SpecIssue[] = [];
  const items: Array<MotionItem | null> = film.scenes.map((sc, i) => {
    const spec = sceneSpec(film, sc);
    const rep = validateSpec(spec, { dir, lib });
    for (const e of rep.errors) errs.push({ path: `scenes.${i}${e.path ? `.${e.path}` : ""}`, message: e.message });
    for (const w of rep.warnings) warnings.push({ path: `scenes.${i}${w.path ? `.${w.path}` : ""}`, message: w.message });
    if (!rep.ok) return null;
    try {
      return itemOfSpec({ spec, dir }, lib);
    } catch {
      return null;
    }
  });
  // A moment's slots are the creator's own subject: left on the example, the film shows someone else's.
  film.scenes.forEach((sc, i) => {
    const item = items[i];
    if (!item || !isMoment(item)) return;
    for (const [prop, kind] of Object.entries(item.moment.slots)) {
      const dflt = item.props[prop]?.default;
      if (dflt === undefined || dflt === "" || (Array.isArray(dflt) && !dflt.length)) continue;
      const given = sc.props?.[prop];
      if (given === undefined || same(given, dflt)) warnings.push({ path: `scenes.${i}.props.${prop}`, message: `still the example that ${item.ref} ships with (${JSON.stringify(dflt).slice(0, 60)}) — put your own ${kind} here` });
    }
  });
  if (items.every(Boolean)) {
    const tl = resolveTimeline(
      film.scenes.map((sc, i) => ({ id: sc.id, natural: items[i]!.duration.default, placement: items[i]!.placement, start: sc.start, duration: sc.duration, track: sc.track, from: sc.from, rate: sc.rate, transition: sc.transition, hold: sc.hold })),
      film.transition,
    );
    errs.push(...tl.errors);
    warnings.push(...tl.warnings);
    for (const sc of tl.scenes) {
      const tr = sc.transition;
      if (tr?.kind !== "item" || !tr.item) continue;
      try {
        findItem(tr.item, lib);
      } catch (e) {
        errs.push({ path: `scenes.${sc.index}.transition.item`, message: (e as Error).message });
      }
    }
    return { ok: errs.length === 0, errors: errs, warnings, timeline: timelineText(tl), duration: tl.duration };
  }
  return { ok: false, errors: errs, warnings };
}

export interface FilmCheck extends FilmReport {
  /** Each scene checked at the film's shape: its errors, warnings and layout findings. */
  scenes: Array<{ id: string; ref: string; errors: string[]; warnings: string[]; layout: LayoutFinding[] }>;
}

/** Validate a film, then run every scene's own check at the film's shape and brand (the layout audit included). */
export async function checkFilm(loaded: LoadedFilm, lib: Library = library()): Promise<FilmCheck> {
  const rep = validateFilm(loaded.film, { dir: loaded.dir, lib });
  const out: FilmCheck = { ...rep, scenes: [] };
  if (!rep.ok) return out;
  const fs = await openFilm(loaded, lib, { width: 480 });
  try {
    for (const e of fs.entries) {
      if (!e.scene) continue;
      const r = await checkItem(e.item, { ...e.options, aspects: [e.options.aspect!] });
      const a = r.aspects[0]!;
      out.scenes.push({ id: e.placed.id, ref: e.item.ref, errors: a.errors, warnings: a.warnings, layout: a.layout });
      for (const er of a.errors) out.errors.push({ path: `scenes.${e.placed.index}`, message: `${e.placed.id}: ${er}` });
    }
    // Looks only a whole film has: one that opens on nothing, and one with no sound at all.
    const film = loaded.film;
    if (fs.duration > 15 && !film.sound) out.warnings.push({ path: "sound", message: `a ${fs.duration.toFixed(0)} s film with no sound — add "sound": true (every scene's own sound) or { "bed": "Dm" }` });
  } finally {
    await closeFilm(fs);
  }
  out.ok = out.errors.length === 0;
  return out;
}

/** A film check in lines for a terminal or an agent. */
export function describeFilmCheck(rep: FilmCheck | FilmReport): string {
  const lines = [rep.ok ? `ok${rep.duration !== undefined ? ` · ${rep.duration.toFixed(2)} s` : ""}` : "problems"];
  if (rep.timeline) lines.push(rep.timeline);
  if (rep.errors.length) lines.push(issues(rep.errors));
  if (rep.warnings.length) lines.push(issues(rep.warnings, "!"));
  for (const s of "scenes" in rep ? rep.scenes : []) {
    const notes = [...s.warnings.map((w) => `    warning: ${w}`), ...s.layout.filter((f) => f.level === "warning").map((f) => `    layout [${f.code}] at ${f.at.toFixed(2)} s: ${f.message}`)];
    if (notes.length) lines.push(`  ${s.id} (${s.ref})`, ...notes);
  }
  return lines.join("\n");
}

/** A film from a list of items, in order: the file to start editing from. */
export function filmFrom(refs: string[], lib: Library = library(), opts: { aspect?: string; style?: string; transition?: string } = {}): FilmSpec {
  const scenes: FilmScene[] = refs.map((ref, i) => {
    const item = findItem(ref, lib);
    const props: Record<string, unknown> = {};
    // A moment's slots are written out with their examples, so it is plain what to fill.
    if (isMoment(item)) for (const prop of Object.keys(item.moment.slots)) if (item.props[prop]?.default !== undefined && item.props[prop]?.default !== "") props[prop] = item.props[prop]!.default;
    const base = item.id.replace(/[^a-z0-9]+/gi, "-");
    const id = refs.slice(0, i).some((r) => findItem(r, lib).id === item.id) ? `${base}-${i + 1}` : base;
    return { id, item: item.ref, ...(Object.keys(props).length ? { props } : {}) } as FilmScene;
  });
  return { $schema: "https://volito.dev/schema/film.v1.json", volito: 1, aspect: opts.aspect ?? "16:9", ...(opts.style ? { style: opts.style } : {}), ...(opts.transition ? { transition: opts.transition as never } : {}), sound: true, scenes } as FilmSpec;
}
