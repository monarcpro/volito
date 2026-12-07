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
import { type ActiveLayer, type FilmScene, type FilmSpec, type PlacedScene, type SceneFacts, type Timeline, directMarkup, filmTime, isDirected, isFilmDoc, layersAt, mixMarkup, namespaceIds, parseFilm, resolveTimeline, sceneCanvas, sceneDirection, timelineText } from "../film.js";
import { isMoment } from "../moments.js";
import { type MotionItem, MotionError, canvasFor, parseAspect } from "../pack.js";
import { type SoundCue, type SoundSpec, renderSound, wavEncode } from "../sound.js";
import type { GraphicSpec, SpecIssue } from "../spec.js";
import { checkItem } from "./check.js";
import { FfmpegMissing, probeFfmpeg } from "./ffmpeg.js";
import { fontFilesFor, fontFilesForDocument } from "./fonts.js";
import { loadImage, loadMedia } from "./inputs.js";
import { type LayoutFinding, contentBox } from "./layout.js";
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

/** The film's shared helpers, read once: the code its scene programs are given ahead of their own. */
function sharedCode(film: FilmSpec, dir: string): string {
  if (!film.shared) return "";
  const p = resolve(dir, film.shared);
  if (!existsSync(p) || !statSync(p).isFile()) throw new MotionError(`shared: ${film.shared} not found (looked in ${p})`);
  return readFileSync(p, "utf8").trim();
}

/**
 * A scene as the Graphic spec it would be by itself (the film's style and colours under its own). A scene that is
 * a program of the film's own — a file or inline code — gets the film's shared helpers ahead of it.
 */
function sceneSpec(film: FilmSpec, sc: FilmScene, dir?: string): GraphicSpec {
  const colors = { ...(film.colors ?? {}), ...(sc.colors ?? {}) };
  let program = sc.program, code = sc.code;
  if (film.shared && dir && !sc.item) {
    const shared = sharedCode(film, dir);
    if (program) {
      const p = resolve(dir, program);
      // A folder (an item with its own shared.js) stays as it is.
      if (existsSync(p) && statSync(p).isFile()) {
        code = `${shared}\n\n${readFileSync(p, "utf8")}`;
        program = undefined;
      }
    } else if (code) code = `${shared}\n\n${code}`;
  }
  return {
    volito: 1,
    ...(sc.id && !sc.item ? { name: sc.id } : {}),
    ...(sc.item ? { item: sc.item } : {}),
    ...(program ? { program } : {}),
    ...(code ? { code } : {}),
    ...(sc.duration && !sc.item ? { duration: sc.duration } : {}),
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

/**
 * What the timeline needs to know of a scene. One the film draws in a box is a layer over the picture, whatever
 * its item is: it starts with the scene listed before it and sits on track 1 unless it says otherwise.
 */
function sceneFacts(sc: FilmScene, item: MotionItem): SceneFacts {
  return { id: sc.id, natural: item.duration.default, placement: sc.box ? "overlay" : item.placement, start: sc.start, duration: sc.duration, track: sc.track, from: sc.from, rate: sc.rate, transition: sc.transition, hold: sc.hold };
}

/** True when a scene's ground can be left out: it is drawn by the director's stage or by a pack's stage(). */
export function canBeBare(item: MotionItem): boolean {
  return /\bdirect\s*\(\s*\$\s*,|\bstage\s*\(\s*\$|\bstageOn\s*\(|\bground\s*\(\s*\$/.test(item.code);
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
      return itemOfSpec({ spec: sceneSpec(film, sc, dir), dir }, lib);
    } catch (e) {
      throw new MotionError(`scene ${sc.id ?? i + 1}: ${(e as Error).message}`);
    }
  });
  const timeline = resolveTimeline(film.scenes.map((sc, i) => sceneFacts(sc, items[i]!)), film.transition);
  if (timeline.errors.length) throw new MotionError(`the film's timeline does not work:\n${issues(timeline.errors)}`);
  for (const w of timeline.warnings) warnings.push(`${w.path}: ${w.message}`);
  const entries: FilmEntry[] = [];
  const pictures = new Map<string, string>();
  for (const placed of timeline.scenes) {
    const sc = film.scenes[placed.index]!, item = items[placed.index]!;
    const base = specToOptions({ spec: sceneSpec(film, sc, dir), dir }, item);
    // A scene that holds to its cut never plays its exit: its "out" moment is put at its end.
    const beats = placed.hold ? { ...(base.beats ?? {}), out: 600 } : base.beats;
    // A scene the film draws in a box is laid out for that box: its program's canvas is the box.
    const own = sc.box ? sceneCanvas(sc, canvas.width, canvas.height) : null;
    const options: RenderOptions = { ...base, aspect: own ?? aspect, fps, width: own ? Math.max(16, Math.round((width * own.width) / canvas.width)) : width, duration: placed.programDuration, ...(beats ? { beats } : {}), ...(sc.bare ? { bare: true } : {}) };
    options.media = await loadMedia(item, options.props ?? {});
    // A scene program's pictures: the film's own, then the scene's (a library item takes its pictures as props).
    if (!sc.item) for (const [name, src] of Object.entries({ ...(film.images ?? {}), ...(sc.images ?? {}) })) {
      try {
        options.media[name] = pictures.get(src) ?? (await loadImage(/^(https?:|data:)/i.test(src) ? src : resolve(dir, src)));
        pictures.set(src, options.media[name]!);
      } catch (e) {
        throw new MotionError(`scene ${placed.id}: image "${name}": ${(e as Error).message}`);
      }
    }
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
  const plain = drawn.length === 1 && !drawn[0]!.layer.mix && drawn[0]!.entry.scene?.opacity === undefined && !(drawn[0]!.entry.scene && isDirected(drawn[0]!.entry.scene));
  if (plain) {
    // One scene by itself is drawn exactly as it would be alone: the same frame, byte for byte.
    svg = drawn[0]!.svg;
    defs = drawn[0]!.defs;
  } else {
    const parts = drawn.map((d, i) => {
      const own = namespaceIds({ svg: d.svg, defs: d.defs }, `f${i}-`);
      // The film's own direction of the scene: its camera, its box, its move in the frame.
      const staged = d.entry.scene ? directMarkup(own.svg, sceneDirection(d.entry.scene, d.layer.scene, t, W, H), `fdir${i}`) : { svg: own.svg, defs: "" };
      return { ...d, svg: staged.svg, defs: own.defs + staged.defs, used: false };
    });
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

/**
 * The film's picture scenes (full frame, on the picture track), and which of them are library graphics the film
 * has not touched: no camera, box or keys from the film, no motion of its own, no mood or seed.
 */
export function stockScenes(film: FilmSpec, items: ReadonlyArray<MotionItem | null>, lib: Library): { picture: number; stock: string[] } {
  let picture = 0;
  const stock: string[] = [];
  film.scenes.forEach((sc, i) => {
    const item = items[i];
    if (!item || item.placement !== "full" || sc.box || (sc.track ?? 0) !== 0) return;
    picture++;
    const shipped = !!sc.item && item.pack !== "local" && lib.items.some((it) => it.ref === item.ref);
    if (shipped && !isDirected(sc) && !sc.motion && !sc.mood && sc.seed === undefined) stock.push(sc.id ?? item.id);
  });
  return { picture, stock };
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
  // The helpers every scene program is given: a film that names a file that is not there cannot be read at all.
  try {
    sharedCode(film, dir);
  } catch (e) {
    return { ok: false, errors: [{ path: "shared", message: (e as Error).message.replace(/^shared: /, "") }], warnings: [] };
  }
  const items: Array<MotionItem | null> = film.scenes.map((sc, i) => {
    const spec = sceneSpec(film, sc, dir);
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
  // A film that is library passages with the words changed looks like every other film made from them.
  const stock = stockScenes(film, items, lib);
  if (stock.picture >= 3 && stock.stock.length / stock.picture >= 0.7) {
    warnings.push({ path: "scenes", message: `${stock.stock.length} of ${stock.picture} scenes are library graphics exactly as they ship (${stock.stock.slice(0, 6).join(", ")}${stock.stock.length > 6 ? ", …" : ""}): a cut of stock passages with new words in them, and it will look like one. Write the scenes that carry the subject — volito scene <id> starts one that is yours (--from <item> opens a library graphic's source to change) — and where a library graphic is the right thing, direct it: "camera", "box" and "keys" on the scene, "motion" on its parts` });
  }
  film.scenes.forEach((sc, i) => {
    const item = items[i];
    if (!item) return;
    for (const [name, src] of Object.entries({ ...(film.images ?? {}), ...(sc.images ?? {}) })) if (!sc.item && !/^(https?:|data:)/i.test(src) && !existsSync(resolve(dir, src))) errs.push({ path: `scenes.${i}.images.${name}`, message: `no picture at ${resolve(dir, src)}` });
    if (sc.images && sc.item) warnings.push({ path: `scenes.${i}.images`, message: "images are for a scene program; a library item takes its pictures as props" });
    if (/VOLITO SCENE TEMPLATE/.test(item.code)) warnings.push({ path: `scenes.${i}`, message: `${sc.program ?? sc.item ?? "this scene"} is still the starting template — write the scene (and delete its first line)` });
    if (sc.bare && !canBeBare(item)) warnings.push({ path: `scenes.${i}.bare`, message: `${item.ref} draws its ground itself, so "bare" leaves it there — give the scene a box with a radius instead, or eject it and take the ground out (volito eject ${item.ref})` });
    if (sc.radius !== undefined && !sc.box) warnings.push({ path: `scenes.${i}.radius`, message: "radius rounds a scene's box — it does nothing without one" });
  });
  if (items.every(Boolean)) {
    const tl = resolveTimeline(film.scenes.map((sc, i) => sceneFacts(sc, items[i]!)), film.transition);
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
  /** What only the whole film shows: scenes small in an empty frame, a run of scenes staged the same way. */
  direction: Array<{ code: "small_in_frame" | "same_staging"; scenes: string[]; message: string }>;
}

/** Validate a film, then run every scene's own check at the film's shape and brand (the layout audit included). */
export async function checkFilm(loaded: LoadedFilm, lib: Library = library()): Promise<FilmCheck> {
  const rep = validateFilm(loaded.film, { dir: loaded.dir, lib });
  const out: FilmCheck = { ...rep, scenes: [], direction: [] };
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
    // How the film is staged, which no single scene can show: each picture scene's content box late in its time.
    const staged: Array<{ id: string; share: number; wide: number; tall: number; cx: number }> = [];
    const { width: W, height: H } = fs.canvas;
    for (const e of fs.entries) {
      const sc = e.scene;
      if (!sc || e.item.placement !== "full" || sc.box || e.placed.track !== 0) continue;
      const T = e.placed.start + (e.placed.end - e.placed.start) * 0.78;
      try {
        const f = await programFrame(await sessionOf(fs, e), Math.max(0, Math.min(e.placed.programDuration, e.placed.from + (T - e.placed.start) * e.placed.rate)));
        const d = directMarkup(f.svg, sceneDirection(sc, e.placed, T, W, H), "fchk");
        const b = contentBox(d.svg, f.defs + d.defs, W, H);
        if (b) staged.push({ id: e.placed.id, share: (b.w * b.h) / (W * H), wide: b.w / W, tall: b.h / H, cx: (b.x + b.w / 2) / W });
      } catch {
        // a scene that cannot be drawn is reported by its own check
      }
    }
    const pct = (v: number) => `${Math.round(v * 100)} %`;
    const small = staged.filter((s) => s.share < 0.25 && s.wide < 0.62 && s.tall < 0.62);
    for (const s of small) out.direction.push({ code: "small_in_frame", scenes: [s.id], message: `${s.id}: what it shows takes ${pct(s.wide)} of the frame's width and ${pct(s.tall)} of its height — small in an empty frame. Make it bigger or come closer ("camera": [{ "t": 0, "zoom": ${Math.min(2.4, Math.max(1.3, Math.round((0.8 / Math.max(s.wide, s.tall)) * 10) / 10))} }])` });
    // A run of scenes that are each a block in the middle of the frame.
    let run: string[] = [];
    const flush = () => {
      if (run.length >= 4) out.direction.push({ code: "same_staging", scenes: [...run], message: `${run.join(", ")}: ${run.length} scenes in a row are each a block centred in the frame with room all round it. Stage them differently: words to one side and the subject to the other, a close-up, a screen that fills the frame, a camera that travels` });
      run = [];
    };
    for (const s of staged) {
      if (Math.abs(s.cx - 0.5) < 0.03 && s.share < 0.6) run.push(s.id);
      else flush();
    }
    flush();
    for (const d of out.direction) out.warnings.push({ path: "direction", message: d.message });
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

export const SCENE_KINDS = ["open", "demo", "proof", "close"] as const;
export type SceneKind = (typeof SCENE_KINDS)[number];
export const SCENE_KIND_NOTES: Record<SceneKind, string> = {
  open: "one line set big, a label over it, a line under it, a camera that eases back",
  demo: "the product's window: a request typed in, one press, the result, the camera closing in on it",
  proof: "true figures set big in a row, the hero in the accent, each counting up",
  close: "the mark and the name, one line, a button that is pressed, the address",
};
/** How long a starting scene of each kind runs, s. */
export const SCENE_KIND_SECONDS: Record<SceneKind, number> = { open: 4.5, demo: 7, proof: 5, close: 5 };

/** The kind a scene starts as from its place in a film: the first opens, the last closes, the middle shows and proves. */
export function sceneKindAt(i: number, n: number): SceneKind {
  return i === 0 ? "open" : i === n - 1 && n > 1 ? "close" : i % 2 ? "demo" : "proof";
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
