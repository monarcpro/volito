/**
 * The soundtrack of a render: every stretch of sound its frames asked for (footage's own sound, $.audio) and the
 * tracks laid under it, decoded by ffmpeg (each at its speed and pitch, backwards when asked), levelled frame by
 * frame, summed, and held under full scale by a limiter only when the sum would clip. Written as a WAV that
 * ffmpeg muxes beside the frames.
 */
import { spawn } from "node:child_process";
import { MotionError } from "../pack.js";
import type { AudioSegment } from "../media.js";
import { FfmpegMissing, ffmpegPath } from "./ffmpeg.js";
import type { LoadedMedia } from "./media.js";

export const SAMPLE_RATE = 48_000;

export interface Mix {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  /** The loudest sample after the limiter, 0–1. */
  peak: number;
  /** Stretches of sound mixed. */
  segments: number;
  warnings: string[];
}

/** ffmpeg's atempo takes 0.5–2 per stage: a speed as a chain of stages. */
function tempo(x: number): string[] {
  const out: string[] = [];
  let v = x;
  while (v > 2) {
    out.push("atempo=2");
    v /= 2;
  }
  while (v < 0.5) {
    out.push("atempo=0.5");
    v /= 0.5;
  }
  if (Math.abs(v - 1) > 1e-4) out.push(`atempo=${v.toFixed(6)}`);
  return out;
}

/**
 * One segment's sound, decoded: stereo, interleaved, at the mix's rate, `need` samples long. A mono source plays at
 * full level on both sides, as players do (ffmpeg's own upmix would set it 3 dB lower).
 */
function decode(seg: AudioSegment, file: string, sr: number, need: number, mono = false): Promise<Float32Array> {
  const srcLen = (need / sr) * seg.rate;
  const from = seg.reverse ? Math.max(0, seg.srcStart - srcLen) : seg.srcStart;
  const k = Math.pow(2, seg.pitch / 12);
  const filters = [...(mono ? ["pan=stereo|c0=c0|c1=c0"] : []), `aresample=${sr}`];
  if (Math.abs(k - 1) > 1e-4) filters.push(`asetrate=${Math.round(sr * k)}`, `aresample=${sr}`);
  filters.push(...tempo(seg.rate / k));
  if (seg.reverse) filters.push("areverse");
  const args = ["-v", "error", "-ss", from.toFixed(6), "-t", (srcLen + 0.1).toFixed(6), "-i", file, "-vn", "-af", filters.join(","), "-ac", "2", "-ar", String(sr), "-f", "f32le", "-"];
  return new Promise((res, rej) => {
    const p = spawn(ffmpegPath(), args, { stdio: ["ignore", "pipe", "pipe"] });
    const chunks: Buffer[] = [];
    let err = "";
    p.stdout.on("data", (d: Buffer) => chunks.push(d));
    p.stderr.on("data", (d: Buffer) => (err = (err + d.toString()).slice(-2000)));
    p.on("error", (e) => rej((e as NodeJS.ErrnoException).code === "ENOENT" ? new FfmpegMissing("sound") : e));
    p.on("close", (code) => {
      if (code !== 0) return rej(new MotionError(`ffmpeg could not decode the sound of "${seg.id}" (${err.trim().split("\n").pop() ?? code})`));
      const buf = Buffer.concat(chunks);
      const all = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4));
      const out = new Float32Array(need * 2);
      // A reversed stretch decoded a little long ends where it should start: take its tail.
      const skip = seg.reverse ? Math.max(0, Math.floor(all.length / 2) - need) : 0;
      out.set(all.subarray(skip * 2, skip * 2 + need * 2));
      res(out);
    });
  });
}

/**
 * Mix stretches of sound into `duration` seconds of stereo. Segments name media in `sources` (footage with sound,
 * audio files). A stretch is levelled by the levels measured at its frames, eased between them, with 4 ms edges so
 * nothing clicks (none where a loop goes round: the turns join sample to sample).
 */
export async function mixAudio(segments: readonly AudioSegment[], sources: Record<string, LoadedMedia>, duration: number, opts: { sampleRate?: number; concurrency?: number } = {}): Promise<Mix> {
  const sr = opts.sampleRate ?? SAMPLE_RATE;
  const n = Math.max(1, Math.round(duration * sr));
  const left = new Float32Array(n), right = new Float32Array(n);
  const warnings: string[] = [];
  let mixed = 0;
  const jobs = segments.filter((s) => {
    const src = sources[s.id];
    if (!src?.file || !(src.kind === "audio" || (src.kind === "video" && src.info.audio))) {
      warnings.push(`"${s.id}" has no sound to play`);
      return false;
    }
    return s.length > 0 && s.volumes.some((v) => v > 0);
  });
  let next = 0;
  const work = async () => {
    while (next < jobs.length) {
      const seg = jobs[next++]!;
      // Sample spans from rounded edges, so stretches that meet tile exactly.
      const at = Math.round(seg.start * sr), len = Math.round((seg.start + seg.length) * sr) - at;
      if (len <= 0) continue;
      let pcm: Float32Array;
      try {
        const src = sources[seg.id]!;
        pcm = await decode(seg, src.file!, sr, len, src.info.channels === 1);
      } catch (err) {
        if (err instanceof FfmpegMissing) throw err;
        warnings.push((err as Error).message);
        continue;
      }
      const edge = Math.max(1, Math.round(0.004 * sr)), vols = seg.volumes, top = vols.length - 1;
      for (let j = 0; j < len; j++) {
        const o = at + j;
        if (o < 0 || o >= n) continue;
        // The level eased between the frames it was measured at.
        const f = ((at + j) / sr - seg.levelsAt) * seg.fps;
        const i0 = Math.max(0, Math.min(top, Math.floor(f)));
        const i1 = Math.min(top, i0 + 1);
        const u = Math.max(0, Math.min(1, f - i0));
        let g = vols[i0]! + (vols[i1]! - vols[i0]!) * u;
        if (j < edge && !seg.joinsBefore) g *= j / edge;
        if (len - j < edge && !seg.joinsAfter) g *= (len - j) / edge;
        left[o] = left[o]! + pcm[2 * j]! * g;
        right[o] = right[o]! + pcm[2 * j + 1]! * g;
      }
      mixed++;
    }
  };
  await Promise.all(Array.from({ length: Math.min(Math.max(1, opts.concurrency ?? 4), Math.max(1, jobs.length)) }, work));
  // Held under full scale only where the sum would clip: one track at its own level passes through untouched.
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(left[i]!), Math.abs(right[i]!));
  if (peak > 0.99) {
    // The gain each sample needs, smoothed both ways: it eases down into a peak (5 ms) and recovers after it (80 ms).
    const ceiling = 0.97, attack = Math.exp(-1 / (0.005 * sr)), release = Math.exp(-1 / (0.08 * sr));
    const need = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.max(Math.abs(left[i]!), Math.abs(right[i]!));
      need[i] = a > ceiling ? ceiling / a : 1;
    }
    const gain = new Float32Array(n);
    let g = 1;
    for (let i = 0; i < n; i++) {
      g = need[i]! < g ? need[i]! : 1 - (1 - g) * release;
      gain[i] = g;
    }
    g = 1;
    for (let i = n - 1; i >= 0; i--) {
      g = need[i]! < g ? need[i]! : 1 - (1 - g) * attack;
      if (g < gain[i]!) gain[i] = g;
    }
    peak = 0;
    for (let i = 0; i < n; i++) {
      left[i] = Math.max(-1, Math.min(1, left[i]! * gain[i]!));
      right[i] = Math.max(-1, Math.min(1, right[i]! * gain[i]!));
      peak = Math.max(peak, Math.abs(left[i]!), Math.abs(right[i]!));
    }
  }
  return { left, right, sampleRate: sr, peak, segments: mixed, warnings };
}

/** 16-bit stereo PCM WAV. */
export function wavEncode(left: Float32Array, right: Float32Array, sampleRate: number): Buffer {
  const n = Math.min(left.length, right.length);
  const data = Buffer.alloc(44 + n * 4);
  data.write("RIFF", 0, "latin1");
  data.writeUInt32LE(36 + n * 4, 4);
  data.write("WAVE", 8, "latin1");
  data.write("fmt ", 12, "latin1");
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(2, 22);
  data.writeUInt32LE(sampleRate, 24);
  data.writeUInt32LE(sampleRate * 4, 28);
  data.writeUInt16LE(4, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36, "latin1");
  data.writeUInt32LE(n * 4, 40);
  let o = 44;
  for (let i = 0; i < n; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, left[i]!)) * 32767), o);
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, right[i]!)) * 32767), o + 2);
    o += 4;
  }
  return data;
}
