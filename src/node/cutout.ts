/**
 * Cutouts as files: the subject of footage or a picture lifted off its background (Apple Vision, on macOS), or a
 * coloured screen keyed out (anywhere). Written with alpha (ProRes 4444 .mov, WebM where FFmpeg has VP9, PNG
 * frames, a PNG for a picture), or as the matte alone (white is the subject), which any graphic takes as `matte`.
 *
 * The key is the one $.video(…, { key }) draws: the same colour, threshold, softness and spill, the same edges.
 */
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { MotionError } from "../pack.js";
import { BT709_TAGS, FfmpegMissing, bt709Filter, ffmpegPath, probeFfmpeg } from "./ffmpeg.js";
import { type MatteMode, mattesFor, mattesForSync } from "./matte.js";
import { JPEG_FROM_RGB, type LoadedMedia, fileRgba, loadMediaSource, pictureRgba, rgbScale } from "./media.js";
import { pngEncode } from "./png.js";

/** A coloured screen to key out: "green", "blue", or a colour ("#2bd14a"); its edges as $.video's key draws them. */
export interface KeyOptions {
  color?: string;
  /** How much stronger than the other two its channel must be before a pixel starts to go (0–1, 0.08). */
  threshold?: number;
  /** Over how much more it fades out (0.16): wider is softer hair, narrower a harder edge. */
  softness?: number;
  /** How much of the screen's colour is pulled out of what stays (0–1, 1). */
  spill?: number;
}

export interface CutoutOptions {
  /**
   * Where to write it. A cutout of footage: .mov (ProRes 4444 with alpha, the default), .webm (VP9 with alpha, when
   * FFmpeg has libvpx) or a folder (PNG frames). A matte of footage: .mp4 (the default), .mov or a folder. A picture:
   * .png. Its folder is made if need be; an existing file is replaced.
   */
  out?: string;
  /** Write the matte (white is the subject, black the rest) instead of the cutout. */
  matte?: boolean;
  /** Who stays: "any" (the most prominent subjects: people, animals, things; macOS 14+) or "person". */
  subject?: MatteMode;
  /** Key out a coloured screen instead of finding the subject ("green", "blue", a colour, or its settings). */
  key?: string | KeyOptions;
  /** Steady the matte of footage over neighbouring frames, so edges do not flicker (true). */
  smooth?: boolean;
  /** Only this stretch of the footage, in seconds. */
  from?: number;
  to?: number;
  /** Scale it to this width (its height follows). */
  width?: number;
  onProgress?: (done: number, total: number) => void;
}

export interface CutoutResult {
  file: string;
  /** What was cut out: a picture or footage. */
  source: "image" | "video";
  output: "cutout" | "matte";
  method: "subject" | "key";
  width: number;
  height: number;
  frames: number;
  fps: number;
  duration: number;
  /** Whether the footage's sound came along (cutouts in .mov and .webm keep it). */
  audio: boolean;
  ms: number;
  warnings: string[];
}

const NAMED: Record<string, [number, number, number]> = { green: [0, 1, 0], blue: [0, 0, 1], red: [1, 0, 0] };

/** The screen's main channel: 0 red, 1 green, 2 blue. */
export function keyChannel(color: string | undefined): 0 | 1 | 2 {
  const c = (color ?? "green").trim().toLowerCase();
  let rgb = NAMED[c];
  if (!rgb) {
    const h = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c)?.[1];
    if (!h) throw new MotionError(`key: "${color}" is not a colour — use green, blue or a hex colour like #2bd14a`);
    const f = h.length === 3 ? h.split("").map((x) => x + x).join("") : h;
    rgb = [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
  }
  return rgb[0] >= rgb[1] && rgb[0] >= rgb[2] ? 0 : rgb[2] > rgb[1] ? 2 : 1;
}

const keyOf = (k: string | KeyOptions | undefined): KeyOptions => (typeof k === "string" ? { color: k } : (k ?? {}));

/**
 * Key a coloured screen out of straight RGBA pixels, in place. A pixel goes as its screen channel rises over the
 * larger of the other two by `threshold` to `threshold + softness`; what stays has that channel held down to the
 * larger of the others (spill). With `matte`, the pixels become the matte instead (grey: white stays).
 */
export function keyPixels(px: Uint8Array, opts: KeyOptions = {}, matte = false): void {
  const kk = keyChannel(opts.color), o1 = kk === 0 ? 1 : 0, o2 = kk === 2 ? 1 : 2;
  const th = Math.max(0, opts.threshold ?? 0.08) * 255, soft = Math.max(0.01, opts.softness ?? 0.16) * 255;
  const spill = Math.max(0, Math.min(1, opts.spill ?? 1));
  for (let i = 0; i < px.length; i += 4) {
    const c = px[i + kk]!, m = Math.max(px[i + o1]!, px[i + o2]!);
    const a = Math.max(0, Math.min(1, 1 - (c - m - th) / soft)) * (px[i + 3]! / 255);
    if (matte) {
      const g = Math.round(a * 255);
      px[i] = g;
      px[i + 1] = g;
      px[i + 2] = g;
      px[i + 3] = 255;
      continue;
    }
    if (spill > 0 && c > m) px[i + kk] = Math.round(c - spill * (c - m));
    px[i + 3] = Math.round(a * 255);
  }
}

type Container = "mov" | "webm" | "mp4" | "png" | "frames";

function containerOf(out: string): Container {
  const ext = extname(out).toLowerCase();
  if (!ext) return "frames";
  if (ext === ".mov") return "mov";
  if (ext === ".webm") return "webm";
  if (ext === ".mp4" || ext === ".m4v") return "mp4";
  if (ext === ".png") return "png";
  throw new MotionError(`cutout: write a .mov, .webm, .mp4 (a matte), .png (a picture) or a folder — not ${ext}`);
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
const pad = (k: number) => String(k).padStart(7, "0");

function run(args: string[], what: string): Promise<void> {
  return new Promise((res, rej) => {
    const p = spawn(ffmpegPath(), args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d: Buffer) => (err = (err + d.toString()).slice(-3000)));
    p.on("error", (e) => rej((e as NodeJS.ErrnoException).code === "ENOENT" ? new FfmpegMissing("cutouts of footage") : e));
    p.on("close", (code) => (code === 0 ? res() : rej(new MotionError(`ffmpeg could not ${what} (${err.trim().split("\n").pop() ?? code})`))));
  });
}

/** The pixel format each container is written in. */
function pixFmtOf(c: Container, matte: boolean): string {
  return c === "mov" ? (matte ? "yuv422p10le" : "yuva444p10le") : c === "webm" ? (matte ? "yuv420p" : "yuva420p") : "yuv420p";
}

/**
 * The encoder's half of an ffmpeg command for what is being written. RGB frames reach it as they are (`convert`:
 * a -vf turns them into the container's YUV, BT.709 and tagged) or already converted inside a filter graph.
 */
function outputArgs(c: Container, matte: boolean, encoders: Set<string>, file: string, withAudio: boolean, convert = false): string[] {
  const audio = (codec: string[]) => (withAudio ? codec : ["-an"]);
  const vf = convert && c !== "frames" && c !== "png" ? ["-vf", bt709Filter(pixFmtOf(c, matte))] : [];
  switch (c) {
    case "mov":
      if (!encoders.has("prores_ks")) throw new MotionError("this ffmpeg has no ProRes encoder (prores_ks) — write a folder of PNG frames instead");
      return matte
        ? [...vf, "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", "-vendor", "apl0", ...BT709_TAGS, "-an", file]
        : [...vf, "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-vendor", "apl0", ...BT709_TAGS, ...audio(["-c:a", "pcm_s16le"]), file];
    case "webm":
      if (!encoders.has("libvpx-vp9")) throw new MotionError("WebM needs an ffmpeg built with libvpx (libvpx-vp9) — this one has none: write a .mov (ProRes 4444) or a folder of PNG frames");
      return [...vf, "-c:v", "libvpx-vp9", "-pix_fmt", matte ? "yuv420p" : "yuva420p", "-b:v", "0", "-crf", "28", "-row-mt", "1", ...(matte ? [] : ["-auto-alt-ref", "0"]), ...BT709_TAGS, ...(matte ? ["-an"] : audio(encoders.has("libopus") ? ["-c:a", "libopus", "-b:a", "128k"] : ["-an"])), file];
    case "mp4":
      if (!matte) throw new MotionError("MP4 has no alpha: write the cutout as .mov (ProRes 4444), .webm or a folder of PNG frames — or pass matte to write its matte as .mp4");
      if (!encoders.has("libx264")) throw new MotionError("this ffmpeg has no H.264 encoder (libx264)");
      return [...vf, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "12", "-preset", "medium", "-movflags", "+faststart", ...BT709_TAGS, "-an", file];
    case "frames":
      mkdirSync(file, { recursive: true });
      return ["-an", "-start_number", "1", join(file, "frame_%05d.png")];
    case "png":
      throw new MotionError("footage cuts out to a .mov, a .webm or a folder of PNG frames (a .png is for a picture)");
  }
}

/** Cut out the subject of footage or a picture, or key out its screen, to a file. */
export async function cutout(src: string, opts: CutoutOptions = {}): Promise<CutoutResult> {
  const t0 = performance.now();
  const m = await loadMediaSource("source", src);
  if (m.kind !== "image" && m.kind !== "video") throw new MotionError(`cutout takes footage or a picture — ${src} is ${m.kind === "audio" ? "sound" : m.kind}`);
  const matte = !!opts.matte;
  const method: CutoutResult["method"] = opts.key ? "key" : "subject";
  const stem = basename(m.file ?? "picture", extname(m.file ?? "")).replace(/[^\w.-]+/g, "-") || "cutout";
  const defaultExt = m.kind === "image" ? ".png" : matte ? ".mp4" : ".mov";
  const out = resolve(opts.out ?? `${stem}-${matte ? "matte" : "cutout"}${defaultExt}`);
  const container = containerOf(out);
  if (container !== "frames") mkdirSync(dirname(out), { recursive: true });
  const r = m.kind === "image" ? await pictureCutout(m, out, container, opts, matte) : await footageCutout(m, out, container, opts, matte);
  return { ...r, file: out, source: m.kind, output: matte ? "matte" : "cutout", method, ms: Math.round(performance.now() - t0) };
}

type Made = Omit<CutoutResult, "file" | "source" | "output" | "method" | "ms">;

async function pictureCutout(m: LoadedMedia, out: string, c: Container, opts: CutoutOptions, matte: boolean): Promise<Made> {
  if (c !== "png") throw new MotionError(`a picture cuts out to a .png (not ${extname(out) || "a folder"})`);
  const w = opts.width ? even(opts.width) : m.info.width;
  const h = opts.width ? even((w * m.info.height) / m.info.width) : m.info.height;
  const px = pictureRgba(m, w, h);
  if (opts.key) keyPixels(px, keyOf(opts.key), matte);
  else {
    const work = mkdtempSync(join(tmpdir(), "volito-cutout-"));
    try {
      const input = join(work, "in.png"), found = join(work, "matte.png");
      writeFileSync(input, pngEncode(px, w, h));
      mattesForSync([[input, found]], false, opts.subject);
      const mt = fileRgba(found, w, h);
      for (let i = 0; i < px.length; i += 4) {
        const a = Math.round((mt[i]! * px[i + 3]!) / 255);
        if (matte) {
          px[i] = a;
          px[i + 1] = a;
          px[i + 2] = a;
          px[i + 3] = 255;
        } else px[i + 3] = a;
      }
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }
  writeFileSync(out, pngEncode(px, w, h));
  opts.onProgress?.(1, 1);
  return { width: w, height: h, frames: 1, fps: 0, duration: 0, audio: false, warnings: [] };
}

async function footageCutout(m: LoadedMedia, out: string, c: Container, opts: CutoutOptions, matte: boolean): Promise<Made> {
  const ff = probeFfmpeg();
  if (!ff) throw new FfmpegMissing("cutouts of footage");
  const fps = m.info.fps || 30, rate = m.rate ?? String(fps);
  const w = opts.width ? even(opts.width) : even(m.info.width);
  const h = opts.width ? even((w * m.info.height) / m.info.width) : even(m.info.height);
  const all = Math.max(1, Math.round(m.info.duration * fps));
  const a = Math.max(0, Math.min(all - 1, Math.floor((opts.from ?? 0) * fps + 1e-6)));
  const b = Math.max(a + 1, Math.min(all, opts.to !== undefined ? Math.round(opts.to * fps) : all));
  const n = b - a, seek = (a / fps).toFixed(6), span = (n / fps).toFixed(6);
  // Read with the footage's own matrix and range (rgbScale), so the cutout keeps the colours a player shows.
  const picture = (alpha: boolean) => `fps=${rate},${rgbScale({ color: m.color, info: { alpha } }, { w, h })}`;
  const withAudio = !matte && m.info.audio && (c === "mov" || c === "webm");
  const warnings: string[] = [];
  if (!matte && m.info.audio && c === "frames") warnings.push("PNG frames carry no sound: the footage's sound was left out");
  // What it is written as is settled before any work (a wrong container fails now, not after the mattes).
  outputArgs(c, matte, ff.encoders, out, withAudio);
  const audioIn = withAudio ? ["-ss", seek, "-t", span, "-i", m.file!] : [];
  const audioMap = (input: number) => (withAudio ? ["-map", `${input}:a:0?`] : []);

  if (opts.key) {
    // Decoded, keyed here frame by frame (the runtime's key, exactly), encoded as it goes.
    const key = keyOf(opts.key);
    keyChannel(key.color);
    const dec = spawn(ff.path, ["-v", "error", "-ss", seek, "-i", m.file!, "-vf", picture(true), "-frames:v", String(n), "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { stdio: ["ignore", "pipe", "pipe"] });
    const enc = spawn(ff.path, ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-framerate", rate, "-i", "-", ...audioIn, "-map", "0:v:0", ...audioMap(1), "-frames:v", String(n), ...(withAudio ? ["-t", span] : []), ...outputArgs(c, matte, ff.encoders, out, withAudio, true)], { stdio: ["pipe", "ignore", "pipe"] });
    let decErr = "", encErr = "";
    dec.stderr.on("data", (d: Buffer) => (decErr = (decErr + d.toString()).slice(-2000)));
    enc.stderr.on("data", (d: Buffer) => (encErr = (encErr + d.toString()).slice(-2000)));
    const encDone = new Promise<number>((res, rej) => {
      enc.on("error", rej);
      enc.on("close", (code) => res(code ?? 0));
    });
    const frameBytes = w * h * 4;
    let buf: Buffer = Buffer.alloc(0), done = 0;
    const write = (chunk: Buffer) => new Promise<void>((res, rej) => enc.stdin.write(chunk, (err) => (err ? rej(new MotionError(`ffmpeg stopped: ${encErr.trim() || err.message}`)) : res())));
    for await (const chunk of dec.stdout as AsyncIterable<Buffer>) {
      buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
      while (buf.length >= frameBytes) {
        const frame = new Uint8Array(buf.subarray(0, frameBytes));
        buf = buf.subarray(frameBytes);
        keyPixels(frame, key, matte);
        await write(Buffer.from(frame.buffer, frame.byteOffset, frame.byteLength));
        done++;
        opts.onProgress?.(done, n);
      }
    }
    enc.stdin.end();
    const decCode = await new Promise<number>((res) => (dec.exitCode !== null ? res(dec.exitCode) : dec.on("close", (code) => res(code ?? 0))));
    const code = await encDone;
    if (decCode !== 0) throw new MotionError(`ffmpeg could not decode ${m.src} (${decErr.trim().split("\n").pop() ?? decCode})`);
    if (code !== 0) throw new MotionError(`ffmpeg could not write ${out} (${encErr.trim().split("\n").pop() ?? code})`);
    return { width: w, height: h, frames: done, fps, duration: done / fps, audio: withAudio, warnings };
  }

  // The subject: frames out in stretches (each overlapping its neighbours by a frame, so the matte's smoothing
  // runs on across them), a matte for each frame, then the footage and its mattes put together in one pass.
  const smooth = opts.smooth !== false;
  const work = mkdtempSync(join(tmpdir(), "volito-cutout-"));
  try {
    const mattes = join(work, "mattes");
    mkdirSync(mattes);
    const CHUNK = 120;
    for (let c0 = a; c0 < b; c0 += CHUNK) {
      const c1 = Math.min(b, c0 + CHUNK);
      const x0 = Math.max(a, c0 - 1), x1 = Math.min(b, c1 + 1);
      const frames = join(work, `f${c0}`);
      mkdirSync(frames);
      await run(["-v", "error", "-y", "-ss", (x0 / fps).toFixed(6), "-i", m.file!, "-vf", `${picture(false)},${JPEG_FROM_RGB}`, "-frames:v", String(x1 - x0), "-start_number", String(x0), "-q:v", "2", join(frames, "%07d.jpg")], "read the footage's frames");
      const pairs: Array<[string, string]> = [];
      for (let k = x0; k < x1; k++) {
        const f = join(frames, `${pad(k)}.jpg`);
        if (!existsSync(f)) break;
        pairs.push([f, k >= c0 && k < c1 ? join(mattes, `${pad(k)}.png`) : join(work, "edge.png")]);
      }
      await mattesFor(pairs, smooth, opts.subject);
      rmSync(frames, { recursive: true, force: true });
      opts.onProgress?.(c1 - a, n);
    }
    const made = readdirSync(mattes).filter((f) => f.endsWith(".png")).length;
    if (!made) throw new MotionError(`no frames could be read from ${m.src}`);
    if (matte && c === "frames") {
      mkdirSync(out, { recursive: true });
      for (let k = a, i = 1; k < a + made; k++, i++) copyFileSync(join(mattes, `${pad(k)}.png`), join(out, `frame_${String(i).padStart(5, "0")}.png`));
    } else if (matte) {
      await run(["-v", "error", "-y", "-framerate", rate, "-start_number", String(a), "-i", join(mattes, "%07d.png"), "-vf", "format=gray", "-frames:v", String(made), ...outputArgs(c, true, ff.encoders, out, false)], `write ${basename(out)}`);
    } else {
      await run([
        "-v", "error", "-y", "-ss", seek, "-i", m.file!, "-framerate", rate, "-start_number", String(a), "-i", join(mattes, "%07d.png"),
        "-filter_complex", `[0:v]${picture(true)}[v];[1:v]scale=${w}:${h},format=gray[m];[v][m]alphamerge${c === "frames" ? "" : `,${bt709Filter(pixFmtOf(c, false))}`}[o]`,
        "-map", "[o]", ...audioMap(0), "-frames:v", String(made), ...(withAudio ? ["-t", span] : []), ...outputArgs(c, false, ff.encoders, out, withAudio),
      ], `write ${basename(out)}`);
    }
    return { width: w, height: h, frames: made, fps, duration: made / fps, audio: withAudio, warnings };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
