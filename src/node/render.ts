/**
 * Rendering in Node: every frame of a program run in its sandbox, wrapped in the same SVG
 * document MONARC PRO decodes, rasterised by resvg with the package's own faces, and
 * either written as stills or piped as raw RGBA to ffmpeg — ProRes 4444 and HEVC keep the
 * alpha (overlays drop straight onto footage in Premiere, Resolve, Final Cut), WebM VP9 keeps it
 * for the web, MP4 and GIF draw on a background. Frames that do not change are drawn once.
 */
import { cullOffCanvasLayers } from "./offcanvas.js";
import { type ThreeMode, ThreePage, drawThreeScenes, hasThreeScenes } from "./three-gl.js";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { Resvg, renderAsync } from "@resvg/resvg-js";
import { MG_STD_DEFS, type ProgramEnv, type TitleProgram, programEnv } from "../engine.js";
import { type BuildOptions, type BuiltProgram, type MotionItem, MotionError, buildProgram } from "../pack.js";
import { type PlacedCut, scenesLength, scenesOf, soloOf } from "../cuts.js";
import { BT709_TAGS, FfmpegMissing, bt709Filter, probeFfmpeg } from "./ffmpeg.js";
import { fontFaceCss, fontFilesFor, fontFilesForDocument } from "./fonts.js";
import { outlineText } from "./outline.js";
import { resolvePathLength } from "./pathlength.js";
import { type ProgramFrame, ProgramRunner } from "./sandbox.js";
import { pngEncode, unpremultiply } from "./png.js";
import { type AudioMark, type AudioSegment, type AudioTrack, type MediaInfo, type PictureRef, audioMarks, audioSegments, cutSegment, pictureRefs, trackSegments, withoutAudioMarks } from "../media.js";
import { type LoadedMedia, MediaHost, loadMediaSources } from "./media.js";
import { mixAudio, wavEncode } from "./audio.js";

export { pngEncode };

export const VIDEO_FORMATS = ["mov", "webm", "mp4", "hevc", "gif", "png"] as const;
export type VideoFormat = (typeof VIDEO_FORMATS)[number];
export type StillFormat = "png" | "svg";

/** What each format is, for help text and agents. */
export const FORMAT_NOTES: Record<VideoFormat, string> = {
  mov: "ProRes 4444 with alpha (.mov) — drops onto footage in Premiere, Resolve, Final Cut, After Effects",
  webm: "VP9 with alpha (.webm) — for the web and CapCut; needs an ffmpeg built with libvpx",
  mp4: "H.264 (.mp4) — no alpha: drawn on --bg (black by default)",
  hevc: "HEVC with alpha (.mov) — small files for Final Cut, iMovie and Safari; macOS only (VideoToolbox)",
  gif: "animated GIF — 1-bit transparency, or drawn on --bg",
  png: "a folder of PNG frames with alpha — no ffmpeg needed",
};

export interface RenderOptions extends BuildOptions {
  /**
   * The graphic's media by name — pictures, footage, audio and .cube LUTs — each a file, an http(s) URL or a data:
   * URL. Programs draw them with $.image(name), $.video(name), play them with $.audio(name) and grade with
   * { lut: name }. Read and measured when the render starts (ffprobe for footage and audio).
   */
  media?: Record<string, string>;
  /** Pictures by name, as a spec gives them ("images"): the same as `media`, kept for older specs. */
  images?: Record<string, string>;
  /**
   * Sound under the whole graphic: a file or URL (or a name in `media`), or a track with its level and timing
   * ({ src, volume, from, start, end, until, rate, pitch, loop, fadeIn, fadeOut }). Mixed with the sound the
   * program plays ($.video's own sound, $.audio) into the video's audio track.
   */
  audio?: Array<string | AudioTrack>;
  /** No sound: footage plays silent and `audio` is left out. */
  mute?: boolean;
  /** Also write the mixed sound to this .wav (an editor's timeline wants it beside a ProRes overlay). */
  audioOut?: string;
  /** Make the graphic as long as this piece of media (its name in `media`), when no duration is given. */
  durationFrom?: string;
  /** Frames per second (30). */
  fps?: number;
  /** Output width in px; the height follows the canvas. The canvas width when omitted. */
  width?: number;
  /** A colour drawn under the graphic ("#000000"), or "transparent" (the default where the format has alpha). */
  background?: string;
  /** Frames rasterised at once (the machine's cores). */
  concurrency?: number;
  /** Bound on one frame's program run, ms. */
  frameTimeoutMs?: number;
  onProgress?: (done: number, total: number) => void;
  /**
   * Motion blur, as a camera's shutter makes it: true, or { shutter (degrees, 180), samples (12) }. Every frame is
   * drawn at several moments across the time the shutter is open and the pictures are averaged, so fast movers
   * streak along their path and whatever holds still stays sharp (and costs nothing: a frame whose moments are
   * all the same picture is drawn once).
   */
  motionBlur?: boolean | MotionBlur;
  /** Render only this stretch, seconds from the graphic's start: the file starts at `from` and ends at `to`. */
  from?: number;
  to?: number;
}

export interface MotionBlur {
  /** How long the shutter stays open, in degrees of a frame: 180 is half the frame's time (a film camera), 360 all of it. */
  shutter?: number;
  /** Moments drawn per frame, 2–32 (12). */
  samples?: number;
}

/** The blur a render asks for, bounded; null for none. */
export function blurOf(b: boolean | MotionBlur | undefined): Required<MotionBlur> | null {
  if (!b) return null;
  const o = b === true ? {} : b;
  const shutter = Math.max(1, Math.min(720, Number(o.shutter) || 180));
  const samples = Math.max(2, Math.min(32, Math.round(Number(o.samples) || 12)));
  return { shutter, samples };
}

export interface Session {
  item: MotionItem;
  /** The graphic's media, read and measured, and the host that fills in the pictures frames name; null without media. */
  media: MediaHost | null;
  built: BuiltProgram;
  env: ProgramEnv;
  runner: ProgramRunner;
  /** How three.js scenes are drawn, and the Chrome page drawing them on the WebGL route (opened on first use). */
  three: ThreeMode;
  threePage?: ThreePage;
  fps: number;
  /** Output size, px. */
  width: number;
  height: number;
  warnings: string[];
  /** A program made of scenes (the director's kit: D.scenes): each one on the program's time. Empty otherwise. */
  scenes: PlacedCut[];
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function backgroundOf(opts: RenderOptions): string | null {
  const b = opts.background?.trim();
  if (!b || b === "transparent" || b === "none") return null;
  if (!HEX.test(b)) throw new MotionError(`background "${b}" must be a hex colour (#000000) or "transparent"`);
  return b;
}

/**
 * The media a session draws from, read and measured: `images` and `media` by name, image props given as a file or a
 * URL, and soundtracks given as files (each under a name of its own).
 */
export async function sessionMedia(item: MotionItem, opts: RenderOptions): Promise<Record<string, LoadedMedia>> {
  const map: Record<string, string> = { ...(opts.images ?? {}), ...(opts.media ?? {}) };
  const props = opts.props ?? {};
  for (const [name, spec] of Object.entries(item.props)) {
    if (spec.type !== "image" || map[name]) continue;
    const v = props[name] ?? spec.default;
    if (typeof v === "string" && v.trim()) map[name] = v.trim();
  }
  (opts.audio ?? []).forEach((tr, i) => {
    const src = typeof tr === "string" ? tr : tr?.src;
    if (typeof src === "string" && src.trim() && !map[src]) map[`__track${i}`] = src.trim();
  });
  return Object.keys(map).length ? loadMediaSources(map) : {};
}

/** Build the program and start its sandbox. */
export async function openSession(item: MotionItem, opts: RenderOptions = {}): Promise<Session> {
  const sources = await sessionMedia(item, opts);
  const mediaInfo: Record<string, MediaInfo> = {};
  const envMedia: Record<string, string> = {};
  for (const [id, m] of Object.entries(sources)) {
    if (id.startsWith("__track")) continue;
    mediaInfo[id] = m.info;
    envMedia[id] = m.dataUrl ?? `volito:${m.kind}`;
  }
  let duration = opts.duration;
  if (duration === undefined && opts.durationFrom) {
    const m = sources[opts.durationFrom];
    if (!m) throw new MotionError(`durationFrom: no media named "${opts.durationFrom}" (${Object.keys(mediaInfo).join(", ") || "none given"})`);
    if (!(m.info.duration > 0)) throw new MotionError(`durationFrom: "${opts.durationFrom}" has no length (it is ${m.kind === "image" ? "a picture" : m.kind})`);
    duration = Math.round(m.info.duration * 1000) / 1000;
  }
  const bopts: RenderOptions = { ...opts, ...(duration !== undefined ? { duration } : {}), media: envMedia, ...(Object.keys(mediaInfo).length ? { mediaInfo } : {}) };
  let built = buildProgram(item, bopts);
  const fps = Math.max(1, Math.min(120, Math.round(opts.fps ?? 30)));
  let env = programEnv(built.program, built.duration, fps, built.media);
  let runner = await ProgramRunner.create(built.program, env, 5000, built.codeOffset);
  // A program made of scenes says how long it is: when nobody gave a length, it is the length of its scenes.
  let scenes: PlacedCut[] = [];
  if (/\.scenes\s*\(/.test(item.code)) {
    try {
      scenes = scenesOf(runner.frame(0).svg);
    } catch {
      scenes = [];
    }
    const total = scenesLength(scenes);
    if (scenes.length && duration === undefined && Math.abs(total - built.duration) > 0.01) {
      built = buildProgram({ ...item, duration: { ...item.duration, default: total, max: Math.max(item.duration.max ?? 0, total) } }, bopts);
      env = programEnv(built.program, built.duration, fps, built.media);
      runner = await ProgramRunner.create(built.program, env, 5000, built.codeOffset);
    }
  }
  const p = built.program;
  const width = Math.max(16, Math.min(8192, Math.round(opts.width ?? p.width)));
  const height = Math.max(16, Math.round((width * p.height) / p.width / 2) * 2);
  const three: ThreeMode = opts.three ?? "svg";
  const w = width % 2 ? width + 1 : width;
  const media = Object.keys(sources).length ? new MediaHost(sources, w / p.width) : null;
  return { item, built, env, runner, three, fps, width: w, height, warnings: [...built.warnings], scenes, media };
}

/** Let go of what a session holds outside this process (the WebGL route's Chrome page, decoded media). */
export async function closeSession(s: Session): Promise<void> {
  const page = s.threePage;
  s.threePage = undefined;
  for (const w of s.media?.warnings ?? []) if (!s.warnings.includes(w)) s.warnings.push(w);
  s.media?.close();
  await page?.close();
}

/** The program's frame at t with its pictures filled in, now (no three.js on WebGL): what checks and audits read. */
export function sessionFrame(s: Session, t: number, timeoutMs?: number): ProgramFrame {
  const f = s.runner.frame(Math.max(0, Math.min(s.built.duration, t)), timeoutMs);
  return s.media ? s.media.resolve({ ...f, defs: withoutAudioMarks(f.defs) }) : f;
}

/**
 * The complete SVG document for one frame body (the region clipped, a background under it). For resvg,
 * text beyond its family's Latin cut is set as outlines (see outline.ts); with `css` (a standalone SVG
 * for browsers) the faces are embedded instead and the text left as written.
 */
export function frameDocument(program: TitleProgram, frame: Pick<ProgramFrame, "svg" | "defs">, width: number, height: number, opts: { background?: string | null; css?: string } = {}): string {
  // For resvg: text beyond a face's cut as outlines, path lengths resolved, and layer-making elements that lie wholly
  // off the canvas cut out (resvg aborts the process on those).
  let defs = MG_STD_DEFS + frame.defs;
  let body = opts.css ? frame.svg : cullOffCanvasLayers(resolvePathLength(outlineText(frame.svg)), program.width, program.height, defs);
  if (program.region) {
    const r = program.region;
    defs += `<clipPath id="__mm_region"><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/></clipPath>`;
    body = `<g clip-path="url(#__mm_region)">${body}</g>`;
  }
  const bg = opts.background ? `<rect x="0" y="0" width="${program.width}" height="${program.height}" fill="${opts.background}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${program.width} ${program.height}">${opts.css ? `<style>${opts.css}</style>` : ""}<defs>${defs}</defs>${bg}${body}</svg>`;
}

/** How Volito draws a frame document with resvg: its own faces only, fitted to the output width. */
export const resvgOptions = (fontFiles: string[], width: number) => ({
  font: { fontFiles, loadSystemFonts: false, defaultFontFamily: "Inter" },
  fitTo: { mode: "width" as const, value: width },
  imageRendering: 0 as const,
  shapeRendering: 2 as const,
  textRendering: 1 as const,
});

/** The program's frame at t: its markup, with three.js scenes drawn on WebGL when the session asks (warnings kept on the session). */
export async function programFrame(s: Session, t: number, timeoutMs?: number, inline = false): Promise<ProgramFrame> {
  let frame = s.runner.frame(Math.max(0, Math.min(s.built.duration, t)), timeoutMs);
  for (const w of frame.warnings) if (!s.warnings.includes(w)) s.warnings.push(w);
  if (hasThreeScenes(frame.svg)) {
    s.threePage ??= await ThreePage.open(s.three);
    frame = { ...frame, svg: await drawThreeScenes(s.threePage, frame.svg, s.built.media, s.width / s.built.program.width) };
  }
  if (s.media) frame = s.media.resolve({ ...frame, defs: withoutAudioMarks(frame.defs) }, { inline });
  return frame;
}

/** One frame of the session as an SVG document and its font files. */
async function frameAt(s: Session, t: number, background: string | null, timeoutMs?: number): Promise<{ doc: string; fonts: string[]; frame: ProgramFrame }> {
  const frame = await programFrame(s, t, timeoutMs);
  const doc = frameDocument(s.built.program, frame, s.width, s.height, { background });
  return { doc, fonts: fontFilesForDocument(doc), frame };
}

/** One frame's pixels (RGBA, no ground under it), for analysis: what a review measures timing and safe zones on. */
export async function framePixels(s: Session, t: number): Promise<{ data: Uint8Array; width: number; height: number }> {
  const f = await frameAt(s, t, null);
  try {
    const img = new Resvg(f.doc, resvgOptions(f.fonts, s.width)).render();
    return { data: img.pixels, width: img.width, height: img.height };
  } catch (err) {
    throw parseError(err);
  }
}

export function parseError(err: unknown): MotionError {
  return new MotionError(`the frame's SVG does not parse (${String((err as Error)?.message ?? err).slice(0, 200)}) — escape text with $.esc() and close every tag`);
}

// ---------------------------------------------------------------------------------------------
// Stills
// ---------------------------------------------------------------------------------------------

export interface StillResult {
  format: StillFormat;
  /** PNG bytes, or the SVG document. */
  data: Buffer;
  width: number;
  height: number;
  t: number;
  warnings: string[];
  file?: string;
}

/** One frame at `t` seconds as a PNG (alpha kept) or a standalone SVG (its faces embedded). */
export async function renderStill(item: MotionItem, opts: RenderOptions & { t?: number; format?: StillFormat; out?: string } = {}): Promise<StillResult> {
  const s = await openSession(item, opts);
  const t = opts.t ?? Math.min(s.built.duration * 0.5, Math.max(0, s.built.duration - 0.6));
  const bg = backgroundOf(opts);
  const format = opts.format ?? "png";
  let data: Buffer;
  if (format === "svg") {
    // A standalone SVG: its pictures inside it, as data: URLs.
    const frame = await programFrame(s, t, opts.frameTimeoutMs, true);
    data = Buffer.from(frameDocument(s.built.program, frame, s.width, s.height, { background: bg, css: fontFaceCss(frame.svg) }));
  } else {
    const f = await frameAt(s, t, bg, opts.frameTimeoutMs);
    try {
      data = Buffer.from(new Resvg(f.doc, resvgOptions(f.fonts, s.width)).render().asPng());
    } catch (err) {
      throw parseError(err);
    } finally {
      await closeSession(s);
    }
  }
  await closeSession(s);
  const result: StillResult = { format, data, width: s.width, height: s.height, t, warnings: s.warnings };
  if (opts.out) {
    const file = resolve(opts.out);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, data);
    result.file = file;
  }
  return result;
}

/**
 * Times for a contact sheet of a program made of scenes: every scene settled, the middle of every transition and,
 * while there is room on the sheet (24 frames), every scene early as well.
 */
export function sceneSheetTimes(scenes: readonly PlacedCut[], max = 24): Array<{ t: number; label: string }> {
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const late = scenes.map((c, i) => {
    const solo = soloOf(scenes, i);
    return { t: r2(solo.from + (solo.to - solo.from) * 0.8), label: c.id };
  });
  const mixes = scenes.filter((c) => c.mix > 0.15).map((c) => ({ t: r2(c.start + c.mix / 2), label: `into ${c.id}` }));
  const early = scenes.map((c, i) => {
    const solo = soloOf(scenes, i);
    return { t: r2(solo.from + (solo.to - solo.from) * 0.3), label: c.id };
  });
  let out = late;
  if (out.length + mixes.length <= max) out = [...out, ...mixes];
  if (out.length + early.length <= max) out = [...out, ...early];
  return out.sort((a, b) => a.t - b.t).slice(0, max);
}

/** Times spread over a graphic for a contact sheet: early, entering, holding, leaving. */
export function sheetTimes(duration: number, n = 8): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(Math.round(Math.min(duration - 1 / 60, (duration * (i + 0.5)) / n) * 100) / 100);
  return out;
}

/**
 * A contact sheet: frames across the graphic's time in one PNG, each labelled with its time — how
 * an agent (or a reviewer) sees motion in one look. Overlays sit on a footage-grey ground.
 */
export async function renderSheet(item: MotionItem, opts: RenderOptions & { times?: number[]; cols?: number; tileWidth?: number } = {}): Promise<{ png: Buffer; times: number[]; warnings: string[]; width: number; height: number }> {
  const s = await openSession(item, { ...opts, width: opts.tileWidth ?? 640 });
  // A program made of scenes shows each one (and each transition); anything else, frames across its time.
  const planned = !opts.times?.length && s.scenes.length ? sceneSheetTimes(s.scenes) : null;
  const times = (planned ? planned.map((x) => x.t) : opts.times?.length ? opts.times : sheetTimes(s.built.duration)).slice(0, 24);
  const nameAt = (t: number): string => {
    if (planned) return planned.find((x) => x.t === t)?.label ?? "";
    for (let i = s.scenes.length - 1; i >= 0; i--) if (t >= s.scenes[i]!.start - 1e-6) return s.scenes[i]!.id;
    return "";
  };
  const bg = backgroundOf(opts);
  const tiles: string[] = [];
  for (const t of times) {
    const f = await frameAt(s, t, bg, opts.frameTimeoutMs);
    let png: Buffer;
    try {
      png = Buffer.from((await renderAsync(f.doc, resvgOptions(f.fonts, s.width))).asPng());
    } catch (err) {
      throw parseError(err);
    }
    tiles.push(png.toString("base64"));
  }
  await closeSession(s);
  const cols = Math.max(1, Math.min(times.length, opts.cols ?? (s.width > s.height ? 2 : 4)));
  const rows = Math.ceil(times.length / cols);
  const gap = 12, label = 26;
  const W = cols * s.width + (cols + 1) * gap;
  const H = rows * (s.height + label) + (rows + 1) * gap;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a5563"/><stop offset="1" stop-color="#262c35"/></linearGradient></defs><rect width="${W}" height="${H}" fill="#121418"/>`;
  times.forEach((t, i) => {
    const x = gap + (i % cols) * (s.width + gap);
    const y = gap + Math.floor(i / cols) * (s.height + label + gap);
    svg += `<text x="${x + 2}" y="${y + 18}" font-family="Inter" font-weight="600" font-size="16" fill="#9aa3ad">${t.toFixed(2)} s${nameAt(t) ? ` · ${nameAt(t).replace(/&/g, "&amp;").replace(/</g, "&lt;")}` : ""}</text>`;
    if (!bg && s.item.placement === "overlay") svg += `<rect x="${x}" y="${y + label}" width="${s.width}" height="${s.height}" fill="url(#g)"/>`;
    svg += `<image x="${x}" y="${y + label}" width="${s.width}" height="${s.height}" href="data:image/png;base64,${tiles[i]}"/>`;
  });
  svg += "</svg>";
  const png = Buffer.from(new Resvg(svg, resvgOptions(fontFilesFor(["Inter"]), W)).render().asPng());
  return { png, times, warnings: s.warnings, width: W, height: H };
}

// ---------------------------------------------------------------------------------------------
// Video
// ---------------------------------------------------------------------------------------------

/** The sound a render carries. */
export interface AudioResult {
  /** Stretches of sound mixed (footage's own sound, $.audio, soundtracks). */
  segments: number;
  /** The loudest sample, 0–1 (the mix is held under full scale). */
  peak: number;
  /** Whether the video file carries it (PNG frames and GIF cannot). */
  muxed: boolean;
  /** The .wav written, when audioOut asked for one. */
  file?: string;
}

export interface VideoResult {
  file: string;
  format: VideoFormat;
  width: number;
  height: number;
  fps: number;
  frames: number;
  duration: number;
  /** Frames actually rasterised (the rest repeated an unchanged frame). */
  drawn: number;
  bytes: number;
  ms: number;
  warnings: string[];
  /** The sound, when the graphic has any. */
  audio?: AudioResult;
}

/**
 * What a stretch of a graphic shows of its media, frame by frame: one run of the program over it (nothing drawn)
 * for the pictures each frame names and the sound each frame asks for. With motion blur the shutter's edges are
 * read too, so the frames between are decoded with the rest.
 */
export function readMedia(s: Session, first: number, total: number, opts: { blur?: Required<MotionBlur> | null; timeoutMs?: number } = {}): { pictures: PictureRef[]; marks: AudioMark[][] } {
  const seen = new Map<string, PictureRef>();
  const marks: AudioMark[][] = [];
  const add = (svg: string) => {
    for (const r of pictureRefs(svg)) {
      const key = `${r.id}|${r.t ?? ""}|${r.lut ?? ""}|${r.lutMix ?? ""}|${r.matte ? 1 : 0}`;
      const was = seen.get(key);
      if (!was || r.w * r.h > was.w * was.h) seen.set(key, r);
    }
  };
  const open = opts.blur ? opts.blur.shutter / 360 / s.fps : 0;
  for (let i = 0; i < total; i++) {
    const t = Math.min(s.built.duration, first + i / s.fps);
    const f = s.runner.frame(t, opts.timeoutMs);
    add(f.svg);
    add(f.defs);
    marks.push(audioMarks(f.defs));
    if (open) {
      for (const dt of [-open / 2, open / 2]) {
        const g = s.runner.frame(Math.max(0, Math.min(s.built.duration, t + dt)), opts.timeoutMs);
        add(g.svg);
        add(g.defs);
      }
    }
  }
  return { pictures: [...seen.values()], marks };
}

/**
 * A graphic's sound over a stretch: the segments its frames asked for and its soundtracks, mixed. Null when it has
 * none (or the render is muted).
 */
export async function soundOf(s: Session, opts: Pick<RenderOptions, "audio" | "mute">, marks: AudioMark[][], first: number, total: number): Promise<{ wav: Buffer; segments: number; peak: number; warnings: string[] } | null> {
  if (opts.mute || !s.media) return null;
  const segs: AudioSegment[] = audioSegments(marks, s.fps, first);
  // Soundtracks: under the whole graphic.
  (opts.audio ?? []).forEach((tr, i) => {
    const track: AudioTrack = typeof tr === "string" ? { src: tr } : tr;
    const id = s.media!.sources[track.src] ? track.src : `__track${i}`;
    const src = s.media!.sources[id];
    if (src) segs.push(...trackSegments(track, id, src.info.duration, s.built.duration, s.fps));
  });
  // Cut to the stretch rendered, and timed from its start.
  const span = total / s.fps;
  const cut = segs.map((x) => cutSegment(x, first, first + span)).filter((x): x is AudioSegment => !!x).map((x) => ({ ...x, start: x.start - first, levelsAt: x.levelsAt - first }));
  if (!cut.length) return null;
  const mix = await mixAudio(cut, s.media.sources, span);
  return { wav: wavEncode(mix.left, mix.right, mix.sampleRate), segments: mix.segments, peak: mix.segments ? mix.peak : 0, warnings: mix.warnings };
}

const EXT: Record<VideoFormat, string> = { mov: ".mov", webm: ".webm", mp4: ".mp4", hevc: ".mov", gif: ".gif", png: "" };

/** The audio codec for a container; [] when it cannot carry one here. */
export function audioArgs(format: VideoFormat, encoders: Set<string>): string[] {
  switch (format) {
    case "mov":
      return ["-c:a", "pcm_s16le"];
    case "mp4":
    case "hevc":
      return ["-c:a", "aac", "-b:a", "192k"];
    case "webm":
      return encoders.has("libopus") ? ["-c:a", "libopus", "-b:a", "128k"] : encoders.has("libvorbis") ? ["-c:a", "libvorbis"] : [];
    default:
      return [];
  }
}

/** The format a file name asks for (".mov" → ProRes, ".webm", ".mp4", ".gif", a folder → PNG frames). */
export function formatFromPath(path: string): VideoFormat | null {
  const ext = /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase();
  if (!ext) return "png";
  return ext === "mov" ? "mov" : ext === "webm" ? "webm" : ext === "mp4" || ext === "m4v" ? "mp4" : ext === "gif" ? "gif" : null;
}

export function defaultOutput(item: MotionItem, format: VideoFormat, s: { width: number; height: number }): string {
  return `${item.id}-${s.width}x${s.height}${format === "hevc" ? "-hevc" : ""}${EXT[format]}`;
}

/** The video encoder's arguments, and with `audio` (a .wav) a second input muxed in beside the frames. */
function encoderArgs(format: VideoFormat, s: FrameSize, alpha: boolean, encoders: Set<string>, audio: string | null = null): string[] {
  const video = videoArgs(format, s, alpha, encoders);
  const codec = audio ? audioArgs(format, encoders) : [];
  if (!audio || !codec.length) return video;
  const i = video.indexOf("-i") + 2;
  return [...video.slice(0, i), "-i", audio, "-map", "0:v:0", "-map", "1:a:0", ...video.slice(i), ...codec];
}

interface FrameSize {
  width: number;
  height: number;
  fps: number;
}

function videoArgs(format: VideoFormat, s: FrameSize, alpha: boolean, encoders: Set<string>): string[] {
  const input = ["-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${s.width}x${s.height}`, "-r", String(s.fps), "-i", "-"];
  switch (format) {
    case "mov": {
      if (!encoders.has("prores_ks")) throw new MotionError("this ffmpeg has no ProRes encoder (prores_ks)");
      const pix = alpha ? "yuva444p10le" : "yuv444p10le";
      return [...input, "-vf", bt709Filter(pix), "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", pix, "-vendor", "apl0", ...BT709_TAGS];
    }
    case "webm": {
      if (!encoders.has("libvpx-vp9")) throw new MotionError("WebM needs an ffmpeg built with libvpx (libvpx-vp9) — this one has none; use --format mov or png, or install an ffmpeg with libvpx");
      const pix = alpha ? "yuva420p" : "yuv420p";
      return [...input, "-vf", bt709Filter(pix), "-c:v", "libvpx-vp9", "-pix_fmt", pix, "-b:v", "0", "-crf", "30", "-row-mt", "1", "-deadline", "good", "-cpu-used", "2", ...(alpha ? ["-auto-alt-ref", "0"] : []), ...BT709_TAGS];
    }
    case "mp4":
      if (!encoders.has("libx264")) throw new MotionError("this ffmpeg has no H.264 encoder (libx264)");
      return [...input, "-vf", bt709Filter("yuv420p"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", "-preset", "medium", "-movflags", "+faststart", ...BT709_TAGS];
    case "hevc":
      if (!encoders.has("hevc_videotoolbox")) throw new MotionError("HEVC with alpha needs macOS VideoToolbox (hevc_videotoolbox) — use --format mov on this machine");
      // VideoToolbox converts the BGRA itself (with BT.709); the frames are only marked so the stream says so. A range
      // on BGRA frames makes VideoToolbox refuse them ("Could not get pixel format for color format 'bgra' range 'tv'").
      return [...input, "-vf", "format=bgra,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709", "-c:v", "hevc_videotoolbox", "-allow_sw", "1", "-alpha_quality", "0.9", "-q:v", "65", "-tag:v", "hvc1", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
    case "gif":
      return [...input, "-filter_complex", alpha ? "[0:v]split[a][b];[a]palettegen=reserve_transparent=1:stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a:alpha_threshold=128" : "[0:v]split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a", "-loop", "0"];
    case "png":
      return [];
  }
}

/** One frame to draw: its SVG document and the font files it names. */
export interface FrameJob {
  doc: string;
  fonts: string[];
}

export interface EncodePlan extends FrameSize {
  /** Frames to write. */
  total: number;
  format: VideoFormat;
  /** The file (or, for png, the folder) to write. */
  file: string;
  /** Keep the frames' alpha (no ground was drawn under them). */
  alpha: boolean;
  /** A .wav to mux in beside the frames. */
  audio?: string | null;
  ffmpeg: { path: string; encoders: Set<string> } | null;
  concurrency?: number;
  blur?: Required<MotionBlur> | null;
  onProgress?: (done: number, total: number) => void;
  /** The frame at `t` seconds from the first (frame `i` when it is one of the output's own), or "same" to hold the last. */
  frameAt: (t: number, i: number) => Promise<FrameJob | "same"> | FrameJob | "same";
}

/**
 * Frames to a file: each one asked for in order, rasterised several at a time, written in order to ffmpeg (or as
 * PNGs). A frame equal to the one before it is not drawn again. With blur, each frame is the average of the
 * moments across its shutter. What draws a single graphic and what draws a film both end here.
 */
export async function encodeFrames(plan: EncodePlan): Promise<{ drawn: number }> {
  const { width, height, fps, total, format, file, alpha } = plan;
  const blur = plan.blur ?? null;
  const concurrency = Math.max(1, Math.min(blur ? 4 : 16, plan.concurrency ?? availableParallelism()));
  let enc: ReturnType<typeof spawn> | null = null;
  let encError = "";
  let encDone: Promise<number> | null = null;
  if (plan.ffmpeg && format !== "png") {
    enc = spawn(plan.ffmpeg.path, [...encoderArgs(format, plan, alpha, plan.ffmpeg.encoders, plan.audio ?? null), file], { stdio: ["pipe", "ignore", "pipe"] });
    enc.stderr!.on("data", (d: Buffer) => {
      encError = (encError + d.toString()).slice(-4000);
    });
    encDone = new Promise<number>((res, rej) => {
      enc!.on("error", rej);
      enc!.on("close", (code) => res(code ?? 0));
    });
  }
  const write = (buf: Buffer) =>
    new Promise<void>((res, rej) => {
      if (!enc?.stdin) return res();
      enc.stdin.write(buf, (err) => (err ? rej(new MotionError(`ffmpeg stopped: ${encError.trim() || err.message}`)) : res()));
    });
  type Job = Promise<Buffer>;
  const pixels = (job: FrameJob): Promise<Buffer> =>
    renderAsync(job.doc, resvgOptions(job.fonts, width)).then(
      (img) => Buffer.from(img.pixels),
      (err) => {
        throw parseError(err);
      },
    );
  // One sharp frame: PNG bytes for a frame folder, else raw pixels with straight alpha.
  const sharp = (job: FrameJob): Job =>
    format === "png"
      ? renderAsync(job.doc, resvgOptions(job.fonts, width)).then(
          (img) => Buffer.from(img.asPng()),
          (err) => {
            throw parseError(err);
          },
        )
      : pixels(job).then((px) => (alpha ? unpremultiply(px) : px));
  // A blurred frame: the moments averaged while their pixels are still premultiplied (so edges do not darken).
  const blurred = (jobs: Array<{ job: FrameJob; weight: number }>): Job =>
    Promise.all(jobs.map((j) => pixels(j.job))).then((list) => {
      const n = list[0]!.length, sum = new Float32Array(n);
      let weight = 0;
      list.forEach((px, k) => {
        const w = jobs[k]!.weight;
        weight += w;
        for (let i = 0; i < n; i++) sum[i] = sum[i]! + px[i]! * w;
      });
      const out = Buffer.allocUnsafe(n);
      for (let i = 0; i < n; i++) out[i] = Math.round(sum[i]! / weight);
      if (format === "png") return pngEncode(alpha ? unpremultiply(out) : out, width, n / 4 / width);
      return alpha ? unpremultiply(out) : out;
    });
  const queue: Job[] = [];
  let lastKey = "";
  let lastJob: Job | null = null;
  let drawn = 0;
  let done = 0;
  const flush = async (keep: number) => {
    while (queue.length > keep) {
      const buf = await queue.shift()!;
      if (format === "png") writeFileSync(join(file, `frame_${String(done + 1).padStart(5, "0")}.png`), buf);
      else await write(buf);
      done++;
      plan.onProgress?.(done, total);
    }
  };
  try {
    for (let i = 0; i < total; i++) {
      const t = i / fps;
      let job: Job;
      const centre = await plan.frameAt(t, i);
      if (centre === "same" && lastJob) job = lastJob;
      else if (centre === "same") throw new MotionError("the first frame cannot be a held one");
      else if (!blur) {
        if (lastJob && centre.doc === lastKey) job = lastJob;
        else {
          job = sharp(centre);
          job.catch(() => {});
          drawn++;
          lastKey = centre.doc;
        }
      } else {
        // The moments across the shutter, centred on the frame's own time; equal ones are drawn once.
        const open = blur.shutter / 360 / fps, seen = new Map<string, { job: FrameJob; weight: number }>();
        for (let k = 0; k < blur.samples; k++) {
          const tk = Math.max(0, t + ((k + 0.5) / blur.samples - 0.5) * open);
          const f = await plan.frameAt(tk, -1);
          const sample = f === "same" ? centre : f;
          const hit = seen.get(sample.doc);
          if (hit) hit.weight++;
          else seen.set(sample.doc, { job: sample, weight: 1 });
        }
        const key = [...seen.keys()].join("\u0000");
        if (lastJob && key === lastKey) job = lastJob;
        else {
          job = seen.size === 1 ? sharp(centre) : blurred([...seen.values()]);
          job.catch(() => {});
          drawn++;
          lastKey = key;
        }
      }
      lastJob = job;
      queue.push(job);
      await flush(concurrency);
    }
    await flush(0);
  } catch (err) {
    enc?.stdin?.destroy();
    enc?.kill("SIGKILL");
    throw err;
  }
  if (enc) {
    enc.stdin!.end();
    const code = await encDone!;
    if (code !== 0) throw new MotionError(`ffmpeg failed (${code}): ${encError.trim().slice(-600)}`);
  }
  return { drawn };
}

/**
 * Render the whole graphic to a video file (or a folder of PNG frames). The output's format comes
 * from `format`, else from `out`'s extension, else ProRes 4444 .mov.
 */
export async function renderVideo(item: MotionItem, opts: RenderOptions & { format?: VideoFormat; out?: string; outDir?: string } = {}): Promise<VideoResult> {
  const started = performance.now();
  const format: VideoFormat = opts.format ?? (opts.out ? formatFromPath(opts.out) : null) ?? "mov";
  if (!(VIDEO_FORMATS as readonly string[]).includes(format)) throw new MotionError(`unknown format "${format}" — use ${VIDEO_FORMATS.join(", ")}`);
  const ff = format === "png" ? null : probeFfmpeg();
  if (format !== "png" && !ff) throw new FfmpegMissing(`--format ${format}`);
  const s = await openSession(item, opts);
  let bg = backgroundOf(opts);
  if (!bg && (format === "mp4" || (format === "gif" && item.placement === "full"))) {
    bg = "#000000";
    if (item.placement === "overlay" && format === "mp4") s.warnings.push("MP4 has no alpha: the overlay is drawn on black — pass --bg, or use mov/webm/hevc/png to keep it transparent");
  }
  const alpha = !bg;
  const file = resolve(opts.out ?? join(opts.outDir ?? ".", defaultOutput(item, format, s)));
  if (format === "png") mkdirSync(file, { recursive: true });
  else mkdirSync(dirname(file), { recursive: true });

  // The stretch to render: all of it, or from `from` to `to`.
  const first = Math.max(0, Math.min(s.built.duration, opts.from ?? 0));
  const end = Math.max(first, Math.min(s.built.duration, opts.to ?? s.built.duration));
  if ((opts.from !== undefined || opts.to !== undefined) && end - first < 1 / s.fps) throw new MotionError(`nothing to render between ${first} s and ${end} s — the graphic is ${s.built.duration} s long`);
  const total = Math.max(1, Math.round((end - first) * s.fps));
  const concurrency = Math.max(1, Math.min(16, opts.concurrency ?? availableParallelism()));
  // Footage keeps moving after an item's own motion has settled: no holding the last frame then.
  const holdAfter = s.built.program.holdAfter === undefined || s.media?.timed ? undefined : s.built.program.holdAfter - first;

  // The media first: what the frames show of it, decoded once; the sound mixed, so ffmpeg muxes it in one pass.
  let audio: string | null = null;
  let audioResult: AudioResult | undefined;
  let soundTmp: string | null = null;
  const cleanSound = () => {
    if (soundTmp) rmSync(soundTmp, { recursive: true, force: true });
    soundTmp = null;
  };
  try {
    let marks: AudioMark[][] = [];
    if (s.media?.timed) {
      const read = readMedia(s, first, total, { blur: blurOf(opts.motionBlur), timeoutMs: opts.frameTimeoutMs });
      await s.media.prepare(read.pictures);
      marks = read.marks;
    }
    const sound = s.media && (s.media.timed || opts.audio?.length) ? await soundOf(s, opts, marks, first, total) : null;
    if (sound) {
      for (const w of sound.warnings) if (!s.warnings.includes(w)) s.warnings.push(w);
      audioResult = { segments: sound.segments, peak: Math.round(sound.peak * 1000) / 1000, muxed: false };
      if (opts.audioOut) {
        audioResult.file = resolve(opts.audioOut);
        mkdirSync(dirname(audioResult.file), { recursive: true });
        writeFileSync(audioResult.file, sound.wav);
      }
      if (!sound.segments) {
        // Nothing was heard (every frame silent): no track.
      } else if (!ff || format === "png" || format === "gif") s.warnings.push(`${format === "png" ? "PNG frames carry" : "GIF carries"} no sound${audioResult.file ? "" : " — pass audioOut (--audio-out mix.wav) to keep it"}`);
      else if (!audioArgs(format, ff.encoders).length) s.warnings.push(`this ffmpeg has no audio encoder for ${format} (libopus or libvorbis) — the video has no sound${audioResult.file ? "" : "; pass --audio-out mix.wav to keep it"}`);
      else {
        soundTmp = mkdtempSync(join(tmpdir(), "volito-sound-"));
        audio = join(soundTmp, "mix.wav");
        writeFileSync(audio, sound.wav);
        audioResult.muxed = true;
      }
    }
  } catch (err) {
    await closeSession(s);
    cleanSound();
    throw err;
  }

  let drawn = 0;
  try {
    const r = await encodeFrames({
      width: s.width,
      height: s.height,
      fps: s.fps,
      total,
      format,
      file,
      alpha,
      audio,
      ffmpeg: ff,
      concurrency,
      blur: blurOf(opts.motionBlur),
      onProgress: opts.onProgress,
      frameAt: async (t, i) => {
        // Past the point the picture stops changing, the last frame drawn is held.
        if (i > 0 && holdAfter !== undefined && t >= holdAfter) return "same";
        const f = await frameAt(s, Math.min(s.built.duration, first + t), bg, opts.frameTimeoutMs);
        return { doc: f.doc, fonts: f.fonts };
      },
    });
    drawn = r.drawn;
    await closeSession(s);
  } catch (err) {
    await closeSession(s);
    cleanSound();
    throw err;
  }
  cleanSound();
  let bytes = 0;
  try {
    bytes = format === "png" ? 0 : statSync(file).size;
  } catch {
    /* reported as 0 */
  }
  return { file, format, width: s.width, height: s.height, fps: s.fps, frames: total, duration: total / s.fps, drawn, bytes, ms: Math.round(performance.now() - started), warnings: s.warnings, ...(audioResult ? { audio: audioResult } : {}) };
}
