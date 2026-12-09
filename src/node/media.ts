/**
 * Media in Node: pictures, footage, audio and LUTs by name, measured and ready to draw.
 *
 * loadMediaSources reads what a graphic was given (files, URLs, data: URLs) and measures each piece (ffprobe for
 * footage and audio; pictures by their headers). A MediaHost then fills in the pictures every frame names
 * (src/media.ts): a still picture once, scaled to what the frame needs (a LUT, pixelation and a phone photo's
 * rotation applied); footage frame by frame — a render decodes each stretch it shows in one pass up front
 * (prepare), a still or a contact sheet decodes the frames it shows one by one. Subject mattes (cutout) come from
 * Apple Vision on macOS (src/node/matte.ts). Everything decoded lives in a folder of its own, removed on close.
 */
import { type SpawnSyncReturns, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { MotionError } from "../pack.js";
import { type Lut3d, type MediaInfo, type MediaKind, type PictureRef, MEDIA_LIMIT, applyLut, fillPictures, kindOf, parseCube } from "../media.js";
import { FfmpegMissing, ffmpegPath } from "./ffmpeg.js";
import { pngEncode, unpremultiply } from "./png.js";
import { mattesFor, mattesForSync } from "./matte.js";
import { cacheDir } from "./paths.js";

export { cacheDir };

/** One piece of media, loaded: what it is, and where its bytes are. */
export interface LoadedMedia {
  id: string;
  kind: MediaKind;
  info: MediaInfo;
  /** As it was given (a path, a URL, a data: URL). */
  src: string;
  /** A file on this machine (footage, audio, LUTs, and pictures that came as files or URLs). */
  file?: string;
  /** Pictures as data: URLs (what a program's env.media and three.js textures take). */
  dataUrl?: string;
  /** The exact frame rate ffprobe gave ("30000/1001"), for frame-exact decoding. */
  rate?: string;
  /** Footage: the matrix and range its pictures are read with. */
  color?: PictureColor;
  /** A LUT's table. */
  lut?: Lut3d;
  /** JPEG orientation (EXIF 2–8): the picture is turned upright before it is drawn. */
  orientation?: number;
}

/** ffprobe beside the ffmpeg Volito uses (VOLITO_FFPROBE wins). */
export function ffprobePath(): string {
  if (process.env.VOLITO_FFPROBE) return process.env.VOLITO_FFPROBE;
  const ff = ffmpegPath();
  if (ff !== "ffmpeg" && /ffmpeg(\.exe)?$/i.test(ff)) {
    const p = ff.replace(/ffmpeg(\.exe)?$/i, (m) => m.replace(/mpeg/i, "probe"));
    if (existsSync(p)) return p;
  }
  return "ffprobe";
}

const rateOf = (s: unknown): number => {
  const m = /^(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/.exec(String(s ?? ""));
  if (!m) return 0;
  const v = Number(m[1]) / (m[2] ? Number(m[2]) : 1);
  return Number.isFinite(v) && v > 0 ? v : 0;
};

const ALPHA_FORMATS = /^(yuva|rgba|bgra|argb|abgr|ya\d|gbrap|rgba64|bgra64|pal8)/;
const STILL_CODECS = new Set(["png", "mjpeg", "bmp", "tiff", "webp", "gif", "jpegls", "jpeg2000", "av1", "hevc", "ppm", "pgm", "targa", "qoi"]);

interface Probed {
  info: MediaInfo;
  rate?: string;
  color?: PictureColor;
}

/** How footage's YUV pictures turn into RGB: the matrix and range ffmpeg's scale filter reads them with. */
export interface PictureColor {
  /** in_color_matrix: bt709, bt601, bt2020, smpte240m or fcc. */
  matrix: string;
  /** in_range: tv (limited) or pc (full). */
  range: "tv" | "pc";
  /** The file said so (false: guessed from the picture's size, as players do). */
  tagged: boolean;
}

const MATRIX_OF: Record<string, string> = { bt709: "bt709", smpte170m: "bt601", bt470bg: "bt601", bt601: "bt601", fcc: "fcc", smpte240m: "smpte240m", bt2020nc: "bt2020", bt2020c: "bt2020", bt2020_ncl: "bt2020", bt2020_cl: "bt2020" };

/**
 * The colour a video stream's pictures are in. A tagged file is read as tagged; an untagged one as players read it:
 * BT.709 from 720 lines up, BT.601 below. RGB footage (PNG sequences, some screen recordings) needs no matrix.
 */
export function pictureColorOf(stream: Record<string, unknown>): PictureColor | undefined {
  const pix = String(stream.pix_fmt ?? "");
  if (!pix || /^(rgb|bgr|gbr|argb|abgr|rgba|bgra|gray|ya|pal8|monob|monow)/.test(pix)) return undefined;
  const tag = MATRIX_OF[String(stream.color_space ?? "").toLowerCase()];
  const w = Number(stream.width) || 0, h = Number(stream.height) || 0;
  const matrix = tag ?? (h >= 720 || w >= 1280 ? "bt709" : "bt601");
  const r = String(stream.color_range ?? "").toLowerCase();
  const range: "tv" | "pc" = r === "pc" || r === "jpeg" || r === "full" || (!r && pix.startsWith("yuvj")) ? "pc" : "tv";
  return { matrix, range, tagged: !!tag };
}

/** What a file is, read by ffprobe: footage (size, length, frame rate, sound, alpha), audio, or a picture. */
export function probeMedia(file: string): Probed {
  const r = spawnSync(ffprobePath(), ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", file], { encoding: "utf8", maxBuffer: 32 << 20, timeout: 60_000 });
  if (r.error) {
    if ((r.error as NodeJS.ErrnoException).code === "ENOENT") throw new FfmpegMissing("footage and audio (ffprobe)");
    throw new MotionError(`${file}: ${r.error.message}`);
  }
  if (r.status !== 0) throw new MotionError(`${file}: not footage, audio or a picture ffprobe can read (${String(r.stderr).trim().split("\n").pop()})`);
  const j = JSON.parse(r.stdout) as { streams?: Array<Record<string, unknown>>; format?: Record<string, unknown> };
  const streams = j.streams ?? [];
  const v = streams.find((s) => s.codec_type === "video" && !(s.disposition as Record<string, number> | undefined)?.attached_pic);
  const a = streams.find((s) => s.codec_type === "audio");
  const channels = a ? Number(a.channels) || 2 : undefined;
  // Footage is as long as its pictures (an audio track may run on); audio as long as the file.
  const duration = (v ? Number(v.duration) : 0) || Number(j.format?.duration) || Number(a?.duration) || 0;
  if (v) {
    let w = Number(v.width) || 0, h = Number(v.height) || 0;
    const side = (v.side_data_list as Array<Record<string, unknown>> | undefined)?.find((d) => d.rotation !== undefined);
    const rot = Number(side?.rotation ?? (v.tags as Record<string, string> | undefined)?.rotate ?? 0);
    if (Math.abs(rot) % 180 === 90) [w, h] = [h, w];
    const alpha = ALPHA_FORMATS.test(String(v.pix_fmt ?? ""));
    const frames = Number(v.nb_frames) || 0;
    // A picture ffprobe reads (BMP, TIFF, AVIF, one-frame files) is a picture, not footage.
    if ((frames <= 1 && duration < 0.05) || (STILL_CODECS.has(String(v.codec_name)) && !(duration > 0.05) && frames <= 1)) {
      return { info: { kind: "image", width: w, height: h, duration: 0, fps: 0, audio: false, alpha } };
    }
    const avg = rateOf(v.avg_frame_rate), real = rateOf(v.r_frame_rate);
    const fps = avg > 0 && avg <= 240 ? avg : real > 0 && real <= 240 ? real : 30;
    const rate = avg > 0 && avg <= 240 ? String(v.avg_frame_rate) : real > 0 && real <= 240 ? String(v.r_frame_rate) : "30";
    const color = pictureColorOf(v);
    return { info: { kind: "video", width: w, height: h, duration, fps, audio: !!a, alpha, ...(channels ? { channels } : {}) }, rate, ...(color ? { color } : {}) };
  }
  if (a) return { info: { kind: "audio", width: 0, height: 0, duration, fps: 0, audio: true, alpha: false, channels } };
  throw new MotionError(`${file}: no pictures or sound in it`);
}

/** A picture's size (and alpha, and a JPEG's EXIF orientation) from its first bytes: PNG, JPEG, GIF, WebP, SVG. */
export function imageHeader(buf: Buffer): { width: number; height: number; alpha: boolean; orientation?: number } | null {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    const ct = buf[25]!;
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), alpha: ct === 4 || ct === 6 || buf.includes("tRNS", 33, "latin1") };
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2, orientation: number | undefined;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1]!;
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      const len = buf.readUInt16BE(i + 2);
      if (marker === 0xe1 && buf.toString("latin1", i + 4, i + 10) === "Exif\0\0") orientation = exifOrientation(buf.subarray(i + 10, i + 2 + len));
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        const h = buf.readUInt16BE(i + 5), w = buf.readUInt16BE(i + 7);
        const turned = orientation !== undefined && orientation >= 5;
        return { width: turned ? h : w, height: turned ? w : h, alpha: false, ...(orientation && orientation > 1 ? { orientation } : {}) };
      }
      i += 2 + len;
    }
    return null;
  }
  if (buf.length > 10 && buf.toString("latin1", 0, 4) === "GIF8") return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8), alpha: true };
  if (buf.length > 30 && buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") {
    const chunk = buf.toString("latin1", 12, 16);
    if (chunk === "VP8X") return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3), alpha: !!(buf[20]! & 0x10) };
    if (chunk === "VP8L") { const b = buf.readUInt32LE(21); return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1, alpha: !!((b >> 28) & 1) }; }
    if (chunk === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff, alpha: false };
  }
  const head = buf.toString("utf8", 0, Math.min(buf.length, 4096));
  const svg = /<svg\b[^>]*>/i.exec(head)?.[0];
  if (svg) {
    const num = (n: string) => Number(new RegExp(`\\b${n}="\\s*([\\d.]+)(?:px)?\\s*"`).exec(svg)?.[1]);
    const vb = /\bviewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/.exec(svg);
    const w = num("width") || Number(vb?.[1]) || 0, h = num("height") || Number(vb?.[2]) || 0;
    return w && h ? { width: w, height: h, alpha: true } : { width: 0, height: 0, alpha: true };
  }
  return null;
}

function exifOrientation(tiff: Buffer): number | undefined {
  if (tiff.length < 8) return undefined;
  const le = tiff.toString("latin1", 0, 2) === "II";
  const u16 = (o: number) => (le ? tiff.readUInt16LE(o) : tiff.readUInt16BE(o));
  const u32 = (o: number) => (le ? tiff.readUInt32LE(o) : tiff.readUInt32BE(o));
  const ifd = u32(4);
  if (ifd + 2 > tiff.length) return undefined;
  const n = u16(ifd);
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + k * 12;
    if (e + 12 > tiff.length) break;
    if (u16(e) === 0x0112) return u16(e + 8);
  }
  return undefined;
}

const IMAGE_MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml" };
/** Pictures resvg draws as they are; anything else (BMP, TIFF, AVIF, HEIC) is turned into a PNG with ffmpeg first. */
const DRAWABLE = new Set(Object.keys(IMAGE_MIME));

async function download(url: string): Promise<string> {
  const dir = join(cacheDir(), "downloads");
  mkdirSync(dir, { recursive: true });
  const ext = extname(new URL(url).pathname).toLowerCase().slice(0, 6) || ".bin";
  const file = join(dir, createHash("sha1").update(url).digest("hex").slice(0, 20) + ext);
  if (existsSync(file) && statSync(file).size > 0) return file;
  const res = await fetch(url);
  if (!res.ok) throw new MotionError(`${url}: HTTP ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

function dataUrlBytes(src: string): { mime: string; bytes: Buffer } {
  const m = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(src);
  if (!m) throw new MotionError("a data: URL that does not parse");
  return { mime: m[1]!.toLowerCase(), bytes: m[2] ? Buffer.from(m[3]!, "base64") : Buffer.from(decodeURIComponent(m[3]!), "utf8") };
}

/** A picture read whole: its data: URL (drawable by resvg and browsers) and its measure. */
function loadPicture(id: string, src: string, bytes: Buffer, ext: string, file?: string): LoadedMedia {
  let mime = IMAGE_MIME[ext];
  let data = bytes;
  if (!mime || !DRAWABLE.has(ext)) {
    // A format resvg does not draw: one PNG made by ffmpeg.
    const tmp = mkdtempSync(join(tmpdir(), "volito-pic-"));
    try {
      const input = file ?? join(tmp, `in${ext || ".bin"}`);
      if (!file) writeFileSync(input, bytes);
      const out = join(tmp, "out.png");
      const r = spawnSync(ffmpegPath(), ["-v", "error", "-y", "-i", input, "-frames:v", "1", out], { timeout: 60_000 });
      if (r.error || r.status !== 0 || !existsSync(out)) throw new MotionError(`${id}: ${src.slice(0, 80)} is a picture this machine cannot read${r.error ? " (needs ffmpeg)" : ""}`);
      data = readFileSync(out);
      mime = "image/png";
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
  const head = imageHeader(data);
  if (!head) throw new MotionError(`${id}: ${src.slice(0, 80)} is not a picture (PNG, JPEG, GIF, WebP or SVG)`);
  return {
    id,
    kind: "image",
    src,
    ...(file && DRAWABLE.has(ext) ? { file } : {}),
    dataUrl: `data:${mime};base64,${data.toString("base64")}`,
    info: { kind: "image", width: head.width, height: head.height, duration: 0, fps: 0, audio: false, alpha: head.alpha },
    ...(head.orientation ? { orientation: head.orientation } : {}),
  };
}

/** One piece of media by name, read and measured. */
export async function loadMediaSource(id: string, src: string, base = "."): Promise<LoadedMedia> {
  const s = src.trim();
  if (!s) throw new MotionError(`${id}: no file given`);
  if (s.startsWith("data:")) {
    const { mime, bytes } = dataUrlBytes(s);
    if (mime.startsWith("image/")) {
      const ext = Object.entries(IMAGE_MIME).find(([, m]) => m === mime)?.[0] ?? `.${mime.split("/")[1]}`;
      return loadPicture(id, s, bytes, ext);
    }
    // Footage or audio inline: written to a file once, then read like any other.
    const dir = join(cacheDir(), "inline");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${createHash("sha1").update(bytes).digest("hex").slice(0, 20)}.${mime.split("/")[1]?.replace(/[^a-z0-9]/g, "") || "bin"}`);
    if (!existsSync(file)) writeFileSync(file, bytes);
    return loadMediaSource(id, file);
  }
  const file = /^https?:\/\//i.test(s) ? await download(s) : resolve(base, s);
  if (!existsSync(file)) throw new MotionError(`${id}: no file at ${file}`);
  const ext = extname(file).toLowerCase();
  const kind = kindOf(file);
  if (kind === "lut") {
    let lut: Lut3d;
    try {
      lut = parseCube(readFileSync(file, "utf8"));
    } catch (err) {
      throw new MotionError(`${id}: ${(err as Error).message}`);
    }
    return { id, kind: "lut", src: s, file, lut, info: { kind: "lut", width: 0, height: 0, duration: 0, fps: 0, audio: false, alpha: false, lutSize: lut.size } };
  }
  if (kind === "image" || (kind === null && imageHeader(readFileSync(file).subarray(0, 4096)))) return loadPicture(id, s, readFileSync(file), ext, file);
  const p = probeMedia(file);
  if (p.info.kind === "image") return loadPicture(id, s, readFileSync(file), ext, file);
  return { id, kind: p.info.kind, src: s, file, info: p.info, ...(p.rate ? { rate: p.rate } : {}), ...(p.color ? { color: p.color } : {}) };
}

/** Every piece of media a graphic was given, by name (paths relative to `base`). */
export async function loadMediaSources(map: Record<string, string>, base = "."): Promise<Record<string, LoadedMedia>> {
  const names = Object.keys(map);
  if (names.length > MEDIA_LIMIT) throw new MotionError(`${names.length} pieces of media: a graphic takes ${MEDIA_LIMIT}`);
  const out: Record<string, LoadedMedia> = {};
  for (const id of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,79}$/.test(id)) throw new MotionError(`media name "${id}": use letters, digits, - _ . : (up to 80)`);
    out[id] = await loadMediaSource(id, String(map[id]), base);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// The host: pictures filled in, frame by frame
// ---------------------------------------------------------------------------------------------

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/**
 * The pixel size to draw a picture at: what the frame shows of it (a little over), never past its own size. Sizes
 * come in steps of √2, so a picture that grows on screen is scaled a few times, not every frame.
 */
function targetSize(info: MediaInfo, ref: PictureRef, scale: number, floor: number): [number, number] {
  const iw = info.width || 1, ih = info.height || 1;
  const want = Math.max(ref.w * scale * 1.15, ref.h * scale * 1.15 * (iw / ih), floor);
  const step = Math.pow(2, Math.ceil(Math.log2(Math.max(1, want)) * 2) / 2);
  const w = Math.min(iw, step);
  return [Math.max(1, Math.round(w)), Math.max(1, Math.round((w * ih) / iw))];
}

export interface PrepareOptions {
  /** Pictures decoded at once (4). */
  concurrency?: number;
  onProgress?: (what: string) => void;
}

/** A frame's pictures, filled in: what a session draws through. */
export class MediaHost {
  readonly sources: Record<string, LoadedMedia>;
  /** Output pixels per canvas pixel. */
  private readonly scale: number;
  private dir: string | null = null;
  private readonly files = new Map<string, string>();
  /** Footage decoded ahead: for each piece (and LUT), the size it was decoded at and its frames by index. */
  private readonly decoded = new Map<string, { w: number; h: number; frames: Map<number, string> }>();
  private readonly mattes = new Map<string, string>();
  private readonly failed = new Set<string>();
  readonly warnings: string[] = [];

  constructor(sources: Record<string, LoadedMedia>, scale: number) {
    this.sources = sources;
    this.scale = scale;
  }

  /** Whether the program has footage or sound of its own to play (a render then reads what it shows before drawing it). */
  get timed(): boolean {
    return Object.entries(this.sources).some(([id, m]) => !id.startsWith("__track") && (m.kind === "video" || m.kind === "audio"));
  }

  private folder(): string {
    this.dir ??= mkdtempSync(join(tmpdir(), "volito-media-"));
    return this.dir;
  }

  private warn(m: string): void {
    if (!this.warnings.includes(m)) this.warnings.push(m);
  }

  /**
   * A frame with its pictures filled in (anything not decoded ahead is decoded now): files on this machine, or with
   * `inline` data: URLs (a standalone SVG).
   */
  resolve<T extends { svg: string; defs: string }>(frame: T, opts: { inline?: boolean } = {}): T {
    if (!frame.svg.includes("data-volito-media") && !frame.defs.includes("data-volito-media")) return frame;
    const href = (inDefs: boolean) => (ref: PictureRef) => {
      const file = this.href(ref, inDefs);
      return file && opts.inline ? fileDataUrl(file) : file;
    };
    return { ...frame, svg: fillPictures(frame.svg, href(false)), defs: fillPictures(frame.defs, href(true)) };
  }

  /** The file a picture is drawn from, or null (after a warning) when it cannot be made. */
  private href(ref: PictureRef, inDefs: boolean): string | null {
    const src = this.sources[ref.id];
    if (!src) return null;
    try {
      let file: string | null = null;
      if (src.kind === "image") file = ref.matte ? this.imageMatte(src) : this.picture(src, ref, inDefs);
      else if (src.kind === "video") file = ref.matte ? this.frameMatte(src, ref) : this.frameFile(src, ref);
      return file;
    } catch (err) {
      const key = `${ref.id}:${(err as Error).message}`;
      if (!this.failed.has(key)) {
        this.failed.add(key);
        this.warn(`${ref.id}: ${(err as Error).message}`);
      }
      return null;
    }
  }

  /** A still picture at the size the frame needs (upright, through its LUT, pixelated as asked). */
  private picture(src: LoadedMedia, ref: PictureRef, inDefs: boolean, raster = false): string {
    const [w, h] = ref.px ?? targetSize(src.info, ref, this.scale, inDefs ? 1024 : 64);
    const lut = ref.lut ? this.lutOf(ref.lut) : null;
    // (the subject finder reads pixels: an SVG is drawn for it)
    const svg = raster && (/\.svg$/i.test(src.file ?? "") || !!src.dataUrl?.startsWith("data:image/svg"));
    const key = `img|${src.id}|${w}x${h}|${ref.px ? "px" : ""}|${ref.lut ?? ""}|${ref.lutMix ?? 1}${svg ? "|raster" : ""}`;
    const hit = this.files.get(key);
    if (hit) return hit;
    // As it is, when it needs no turning, scaling or LUT: its own file (or its bytes, written once).
    const asIs = !ref.px && !lut && !src.orientation && !svg && w >= src.info.width;
    let file: string;
    if (asIs && src.file) file = src.file;
    else if (asIs) {
      const { mime, bytes } = dataUrlBytes(src.dataUrl!);
      file = join(this.folder(), `${safe(src.id)}-orig.${mime.split("/")[1]?.replace("svg+xml", "svg").replace("jpeg", "jpg") ?? "png"}`);
      writeFileSync(file, bytes);
    } else {
      const rgba = drawPicture(src.dataUrl!, src.info, w, h, src.orientation, !!ref.px);
      if (lut) applyLut(rgba, lut, ref.lutMix ?? 1);
      file = join(this.folder(), `${safe(key)}.png`);
      writeFileSync(file, pngEncode(rgba, w, h));
    }
    this.files.set(key, file);
    return file;
  }

  private lutOf(id: string): Lut3d | null {
    const l = this.sources[id];
    if (!l || l.kind !== "lut" || !l.lut) {
      this.warn(`lut: "${id}" is not a .cube among this graphic's media`);
      return null;
    }
    return l.lut;
  }

  private group(src: LoadedMedia, ref: PictureRef): string {
    return `${src.id}|${ref.lut ?? ""}|${ref.lut ? (ref.lutMix ?? 1) : ""}`;
  }

  /** A frame's index in its footage. */
  private index(src: LoadedMedia, t: number | undefined): number {
    const fps = src.info.fps || 30;
    const last = Math.max(0, Math.ceil(src.info.duration * fps) - 1);
    return Math.max(0, Math.min(last, Math.floor((t ?? 0) * fps + 1e-3)));
  }

  /** The decoded frame a picture shows (decoded ahead, or now). */
  private frameFile(src: LoadedMedia, ref: PictureRef): string {
    const k = this.index(src, ref.t);
    const g = this.group(src, ref);
    let base = this.decoded.get(g)?.frames.get(k);
    if (!base) {
      const key = `vid|${g}|${k}`;
      base = this.files.get(key);
      if (!base) {
        const [w, h] = this.decoded.get(g) ? [this.decoded.get(g)!.w, this.decoded.get(g)!.h] : targetSize(src.info, ref, this.scale, 64);
        base = this.decodeOne(src, ref, k, w, h);
        this.files.set(key, base);
      }
    }
    if (!ref.px) return base;
    // Pixelated: the frame drawn small (resvg), its blocks left hard by the frame's image-rendering.
    const key = `vpx|${g}|${k}|${ref.px[0]}x${ref.px[1]}`;
    const hit = this.files.get(key);
    if (hit) return hit;
    const rgba = drawPicture(base, src.info, ref.px[0], ref.px[1], undefined, true);
    const file = join(this.folder(), `${safe(key)}.png`);
    writeFileSync(file, pngEncode(rgba, ref.px[0], ref.px[1]));
    this.files.set(key, file);
    return file;
  }

  /** One frame of footage, decoded on its own (a still, a sheet, a frame a render did not see coming). */
  private decodeOne(src: LoadedMedia, ref: PictureRef, k: number, w: number, h: number): string {
    const fps = src.info.fps || 30;
    const out = join(this.folder(), `${safe(`${this.group(src, ref)}-${w}x${h}-${k}`)}.${src.info.alpha ? "png" : "jpg"}`);
    const vf = videoFilters(src, ref, this, w, h);
    const r = runFfmpeg(["-v", "error", "-y", "-ss", (k / fps).toFixed(6), "-i", src.file!, "-frames:v", "1", ...(vf ? ["-vf", vf] : []), ...(src.info.alpha ? ["-pix_fmt", "rgba"] : ["-q:v", "2"]), out]);
    if (r.status !== 0 || !existsSync(out)) {
      // Past the last frame a stream can give (a length that rounds up): the frame before it.
      if (k > 0) return this.decodeOne(src, ref, k - 1, w, h);
      throw new MotionError(`could not decode a frame (${String(r.stderr ?? "").trim().split("\n").pop() ?? "ffmpeg failed"})`);
    }
    return out;
  }

  /** The subject's matte of a still picture. */
  private imageMatte(src: LoadedMedia): string {
    const key = `matte|${src.id}`;
    const hit = this.files.get(key);
    if (hit) return hit;
    const input = this.picture(src, { id: src.id, w: src.info.width / this.scale, h: src.info.height / this.scale }, false, true);
    const out = join(this.folder(), `${safe(key)}.png`);
    mattesForSync([[input, out]], false);
    this.files.set(key, out);
    return out;
  }

  /** The subject's matte of one frame of footage (found ahead for a render, or now). */
  private frameMatte(src: LoadedMedia, ref: PictureRef): string {
    const { px: _px, matte: _m, ...plain } = ref;
    const frame = this.frameFile(src, plain);
    const hit = this.mattes.get(frame);
    if (hit) return hit;
    const out = frame.replace(/\.(jpg|png)$/, ".matte.png");
    mattesForSync([[frame, out]], false);
    this.mattes.set(frame, out);
    return out;
  }

  /**
   * Decode ahead what a render will show: every piece of footage over the stretches its frames read, in one pass
   * each (at the largest size any frame draws it), and the subject mattes those frames need.
   */
  async prepare(refs: Iterable<PictureRef>, opts: PrepareOptions = {}): Promise<void> {
    const groups = new Map<string, { src: LoadedMedia; ref: PictureRef; w: number; h: number; frames: Set<number>; mattes: Set<number> }>();
    for (const ref of refs) {
      const src = this.sources[ref.id];
      if (!src || src.kind !== "video") continue;
      const g = this.group(src, ref);
      const [w, h] = targetSize(src.info, ref, this.scale, 64);
      let e = groups.get(g);
      if (!e) groups.set(g, (e = { src, ref, w, h, frames: new Set(), mattes: new Set() }));
      if (w > e.w) {
        e.w = w;
        e.h = h;
      }
      const k = this.index(src, ref.t);
      e.frames.add(k);
      if (ref.matte) e.mattes.add(k);
    }
    const jobs: Array<() => Promise<void>> = [];
    for (const [g, e] of groups) {
      const fps = e.src.info.fps || 30;
      const w = even(e.w), h = even(e.h);
      const frames = new Map<number, string>();
      this.decoded.set(g, { w, h, frames });
      // Stretches of frames close together are decoded straight through; far apart, each on its own.
      const list = [...e.frames].sort((a, b) => a - b);
      const ranges: Array<[number, number]> = [];
      for (const k of list) {
        const r = ranges[ranges.length - 1];
        if (r && k - r[1] <= Math.max(2, Math.round(fps))) r[1] = k;
        else ranges.push([k, k]);
      }
      const ext = e.src.info.alpha ? "png" : "jpg";
      const vf = videoFilters(e.src, e.ref, this, w, h);
      ranges.forEach(([a, b], ri) => {
        jobs.push(async () => {
          opts.onProgress?.(`${e.src.id} ${a}–${b}`);
          const pattern = join(this.folder(), `${safe(g)}-r${ri}-%07d.${ext}`);
          // A stretch that will not decode in one pass is left to be decoded frame by frame (and says why).
          await ffmpegAsync(["-v", "error", "-y", "-ss", (a / fps).toFixed(6), "-i", e.src.file!, "-frames:v", String(b - a + 1), "-vf", `fps=${e.src.rate ?? fps}${vf ? `,${vf}` : ""}`, ...(e.src.info.alpha ? ["-pix_fmt", "rgba"] : ["-q:v", "2"]), "-start_number", String(a), pattern]).catch((err: Error) => this.warn(`${e.src.id}: ${err.message}`));
          for (let k = a; k <= b; k++) {
            const f = pattern.replace("%07d", String(k).padStart(7, "0"));
            if (existsSync(f)) frames.set(k, f);
          }
        });
      });
    }
    await pool(jobs, Math.max(1, opts.concurrency ?? 3));
    // Mattes: each stretch of consecutive frames through the subject finder in order, steadied by a median.
    for (const [g, e] of groups) {
      if (!e.mattes.size) continue;
      const frames = this.decoded.get(g)!.frames;
      const list = [...e.mattes].sort((a, b) => a - b).filter((k) => frames.has(k));
      const pairs: Array<[string, string]> = list.map((k) => {
        const f = frames.get(k)!;
        return [f, f.replace(/\.(jpg|png)$/, ".matte.png")];
      });
      opts.onProgress?.(`${e.src.id} subject (${pairs.length} frames)`);
      if (pairs.length) {
        await mattesFor(pairs, true);
        for (const [f, m] of pairs) if (existsSync(m)) this.mattes.set(f, m);
      }
    }
  }

  /** Let go of everything decoded. */
  close(): void {
    if (this.dir) rmSync(this.dir, { recursive: true, force: true });
    this.dir = null;
    this.files.clear();
    this.decoded.clear();
    this.mattes.clear();
  }
}

const MIME_OF: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml" };
const fileDataUrl = (file: string) => `data:${MIME_OF[extname(file).toLowerCase()] ?? "image/png"};base64,${readFileSync(file).toString("base64")}`;

const safe = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 120);

/** ffmpeg's filters for a footage frame: scaled to w × h, through its LUT. */
function videoFilters(src: LoadedMedia, ref: PictureRef, host: MediaHost, w: number, h: number): string {
  const f: string[] = [rgbScale(src, w !== src.info.width || h !== src.info.height ? { w: even(w), h: even(h) } : null)];
  if (ref.lut) {
    const l = host.sources[ref.lut];
    if (l?.kind === "lut" && l.file) {
      const path = l.file.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
      if ((ref.lutMix ?? 1) < 1) f.push(`split[a][b];[b]lut3d=file='${path}'[c];[a][c]blend=all_expr='A*(1-${ref.lutMix})+B*${ref.lutMix}'`);
      else f.push(`lut3d=file='${path}'`);
    }
  }
  // Footage without alpha is kept as JPEG frames: written as JFIF expects (BT.601, full range).
  if (!src.info.alpha) f.push(JPEG_FROM_RGB);
  return f.join(",");
}

/**
 * RGB frames on their way into a JPEG: converted as JFIF (and every JPEG reader) expects, BT.601 at full range. Left
 * to itself ffmpeg kept the matrix the footage came with, so a BT.709 clip's frames came back shifted by up to 24.
 */
export const JPEG_FROM_RGB = "scale=out_color_matrix=bt601:out_range=pc,format=yuvj444p";

/**
 * The scale filter that turns footage's pictures into RGB (at w × h when a size is given), with the matrix and range
 * they are in: left to itself ffmpeg reads untagged HD footage as BT.601, and a JPEG frame written from YUV keeps its
 * planes as they were, so colours came out shifted from what a player shows.
 */
export function rgbScale(src: { color?: PictureColor; info: { alpha: boolean } }, size: { w: number; h: number } | null): string {
  const c = src.color;
  const opts = [size ? `${size.w}:${size.h}:flags=bicubic` : "", c ? `in_color_matrix=${c.matrix}:in_range=${c.range}` : ""].filter(Boolean).join(":");
  return `scale=${opts || "iw:ih"},format=${src.info.alpha ? "rgba" : "rgb24"}`;
}

/**
 * A picture drawn at w × h by resvg (from a data: URL or a file), turned upright for its EXIF orientation, as
 * straight RGBA. `blocks` keeps averaging honest for pixelation: drawn four times larger, then box-filtered down.
 */
function drawPicture(href: string, info: MediaInfo, w: number, h: number, orientation?: number, blocks = false): Uint8Array {
  const k = blocks ? 4 : 1;
  const W = w * k, H = h * k;
  // An EXIF orientation is a turn (and maybe a flip) of the stored pixels; the stored picture is drawn turned.
  const o = orientation ?? 1;
  const turned = o >= 5;
  const sw = turned ? H : W, sh = turned ? W : H;
  const tf: Record<number, string> = {
    2: `translate(${W} 0) scale(-1 1)`,
    3: `translate(${W} ${H}) rotate(180)`,
    4: `translate(0 ${H}) scale(1 -1)`,
    5: `rotate(90) scale(1 -1)`,
    6: `translate(${W} 0) rotate(90)`,
    7: `translate(${W} ${H}) rotate(90) scale(-1 1)`,
    8: `translate(0 ${H}) rotate(-90)`,
  };
  const img = `<image href="${href.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}" width="${sw}" height="${sh}" preserveAspectRatio="none"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${o > 1 ? `<g transform="${tf[o] ?? ""}">${img}</g>` : img}</svg>`;
  void info;
  const px = unpremultiply(Buffer.from(new Resvg(svg, { fitTo: { mode: "original" }, imageRendering: 0, logLevel: "off" }).render().pixels));
  if (k === 1) return px;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let dy = 0; dy < k; dy++) {
        for (let dx = 0; dx < k; dx++) {
          const i = ((y * k + dy) * W + x * k + dx) * 4;
          r += px[i]!;
          g += px[i + 1]!;
          b += px[i + 2]!;
          a += px[i + 3]!;
        }
      }
      const o2 = (y * w + x) * 4, n = k * k;
      out[o2] = Math.round(r / n);
      out[o2 + 1] = Math.round(g / n);
      out[o2 + 2] = Math.round(b / n);
      out[o2 + 3] = Math.round(a / n);
    }
  }
  return out;
}

/** A picture's pixels, upright (its EXIF orientation applied), as straight RGBA at w × h (its own size by default). */
export function pictureRgba(m: LoadedMedia, w = m.info.width, h = m.info.height): Uint8Array {
  if (m.kind !== "image" || !m.dataUrl) throw new MotionError(`${m.id} is not a picture`);
  return drawPicture(m.dataUrl, m.info, Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), m.orientation);
}

/** A picture file's pixels as straight RGBA at w × h (a matte, a frame). */
export function fileRgba(file: string, w: number, h: number): Uint8Array {
  return drawPicture(file, { kind: "image", width: w, height: h, duration: 0, fps: 0, audio: false, alpha: false }, w, h);
}

function runFfmpeg(args: string[]): SpawnSyncReturns<string> {
  const r = spawnSync(ffmpegPath(), args, { encoding: "utf8", timeout: 120_000, maxBuffer: 16 << 20 });
  if (r.error && (r.error as NodeJS.ErrnoException).code === "ENOENT") throw new FfmpegMissing("footage");
  return r;
}

function ffmpegAsync(args: string[]): Promise<void> {
  return new Promise((res, rej) => {
    const p = spawn(ffmpegPath(), args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d: Buffer) => (err = (err + d.toString()).slice(-2000)));
    p.on("error", (e) => rej((e as NodeJS.ErrnoException).code === "ENOENT" ? new FfmpegMissing("footage") : e));
    p.on("close", (code) => (code === 0 ? res() : rej(new MotionError(`ffmpeg could not decode footage (${err.trim().split("\n").pop() ?? code})`))));
  });
}

async function pool(jobs: Array<() => Promise<void>>, n: number): Promise<void> {
  let next = 0;
  const run = async () => {
    while (next < jobs.length) await jobs[next++]!();
  };
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, run));
}
