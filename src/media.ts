/**
 * Media, the parts every host shares (the Node renderer, the browser player): what a piece of media is, how a
 * frame names the pictures it shows and the sound it asks for, how a frame's sound marks become segments of a
 * soundtrack, and .cube LUTs. Nothing here reads a file or runs a process.
 *
 * A program draws media by name (src/media-runtime.ts): a picture is a placeholder the host fills in,
 *   <image data-volito-media="clip" data-volito-t="3.2" data-volito-size="1920,1080" …/>
 * and sound is a mark in the frame's defs,
 *   <g data-volito-audio="music" data-k="a:music|0|0|1" data-t="12.4" data-v="0.8" data-r="1"/>.
 */

export type MediaKind = "image" | "video" | "audio" | "lut";

/** What a piece of media is, as the host measured it. */
export interface MediaInfo {
  kind: MediaKind;
  /** Pixels (images and footage, as displayed: a phone video's rotation applied). */
  width: number;
  height: number;
  /** Seconds (footage and audio). */
  duration: number;
  /** Frames per second (footage). */
  fps: number;
  /** Whether it has sound (footage: an audio track; audio: always). */
  audio: boolean;
  /** Sound channels (1 mono, 2 stereo, 6 for 5.1). A mono track plays at full level on both sides. */
  channels?: number;
  /** Whether its pictures have transparency (PNG, ProRes 4444, WebM with alpha). */
  alpha: boolean;
  /** LUTs: the cube's size (e.g. 33). */
  lutSize?: number;
}

/** A soundtrack under a graphic: a file, URL or media name, its level and timing. Times in seconds. */
export interface AudioTrack {
  /** A file, a URL, or the name of a piece of media given in `media`. */
  src: string;
  /** Level, 1 as it is (0–4). */
  volume?: number;
  /** Where in the graphic it starts playing (0). */
  from?: number;
  /** Where in the track it starts (0). */
  start?: number;
  /** Where in the track it stops (its end). */
  end?: number;
  /** Where in the graphic it stops (the graphic's end). */
  until?: number;
  /** Playback speed, 0.0625–16 (1); the pitch is kept. */
  rate?: number;
  /** Semitones up (+) or down (−), the speed kept. */
  pitch?: number;
  /** Play again from `start` when it reaches `end` (until the graphic ends). */
  loop?: boolean;
  /** Seconds to fade in from silence at its start, and out to silence at its end. */
  fadeIn?: number;
  fadeOut?: number;
}

/** How long a graphic may be told to be by its media, and how many pieces of media it takes. */
export const MEDIA_LIMIT = 64;

const EXT_KIND: Record<string, MediaKind> = {
  png: "image", jpg: "image", jpeg: "image", webp: "image", gif: "image", svg: "image", avif: "image", bmp: "image",
  mp4: "video", m4v: "video", mov: "video", webm: "video", mkv: "video", avi: "video", mpg: "video", mpeg: "video", ts: "video", mts: "video", m2ts: "video", "3gp": "video", ogv: "video", flv: "video", wmv: "video", hevc: "video",
  mp3: "audio", wav: "audio", m4a: "audio", aac: "audio", ogg: "audio", oga: "audio", opus: "audio", flac: "audio", aif: "audio", aiff: "audio", caf: "audio", wma: "audio",
  cube: "lut",
};

/** What a source is from its name alone (a data: URL's type, a path's or URL's extension); null when that says nothing. */
export function kindOf(src: string): MediaKind | null {
  const s = src.trim();
  const data = /^data:([a-z]+)\/([a-z0-9.+-]+)/i.exec(s);
  if (data) {
    const t = data[1]!.toLowerCase();
    return t === "image" ? "image" : t === "video" ? "video" : t === "audio" ? "audio" : null;
  }
  const path = s.replace(/[?#].*$/, "");
  const ext = /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase();
  return ext ? (EXT_KIND[ext] ?? null) : null;
}

/** The compact form a program reads ($.mediaInfo): its data's `__media`. */
export function mediaData(info: Record<string, MediaInfo>): Record<string, { k: MediaKind; w: number; h: number; d: number; f: number; a: 0 | 1; al: 0 | 1 }> {
  const out: Record<string, { k: MediaKind; w: number; h: number; d: number; f: number; a: 0 | 1; al: 0 | 1 }> = {};
  const r3 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 1000) / 1000;
  for (const [id, m] of Object.entries(info)) out[id] = { k: m.kind, w: Math.round(m.width) || 0, h: Math.round(m.height) || 0, d: r3(m.duration), f: r3(m.fps), a: m.audio ? 1 : 0, al: m.alpha ? 1 : 0 };
  return out;
}

// ---------------------------------------------------------------------------------------------
// Pictures in a frame
// ---------------------------------------------------------------------------------------------

/** One picture a frame shows: the media, the source time (footage), the size it is drawn at (canvas px) and how. */
export interface PictureRef {
  id: string;
  /** Source seconds (footage); undefined for a still picture. */
  t?: number;
  /** Displayed size, canvas px. */
  w: number;
  h: number;
  /** A LUT (its media name) and how much of it (1). */
  lut?: string;
  lutMix?: number;
  /** Pixelated: drawn from a picture this many pixels across and down. */
  px?: [number, number];
  /** The subject's matte of this media, found by the host (cutout). */
  matte?: boolean;
}

const PLACEHOLDER = /<image\b([^>]*?)\bdata-volito-media="([^"]*)"([^>]*?)\/?>/g;
const attr = (s: string, name: string): string | undefined => new RegExp(`\\b${name}="([^"]*)"`).exec(s)?.[1];
const unesc = (s: string) => s.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

function refOf(id: string, attrs: string): PictureRef {
  const size = (attr(attrs, "data-volito-size") ?? "0,0").split(",").map(Number);
  const t = attr(attrs, "data-volito-t");
  const lut = attr(attrs, "data-volito-lut");
  const mix = attr(attrs, "data-volito-lutmix");
  const px = attr(attrs, "data-volito-px");
  return {
    id: unesc(id),
    ...(t !== undefined && Number.isFinite(Number(t)) ? { t: Number(t) } : {}),
    w: Number.isFinite(size[0]) ? size[0]! : 0,
    h: Number.isFinite(size[1]) ? size[1]! : 0,
    ...(lut ? { lut: unesc(lut), ...(mix !== undefined ? { lutMix: Number(mix) } : {}) } : {}),
    ...(px ? { px: px.split(",").map((n) => Math.max(1, Math.round(Number(n) || 1))) as [number, number] } : {}),
    ...(attr(attrs, "data-volito-matte") === "auto" ? { matte: true } : {}),
  };
}

/** Every picture a frame's markup (its body or its defs) asks the host for. */
export function pictureRefs(markup: string): PictureRef[] {
  const out: PictureRef[] = [];
  for (const m of markup.matchAll(PLACEHOLDER)) out.push(refOf(m[2]!, `${m[1]} ${m[3]}`));
  return out;
}

/** The markup with each picture's pixels filled in: `href` gives a URL or path for a picture, or null to leave it empty. */
export function fillPictures(markup: string, href: (ref: PictureRef) => string | null): string {
  if (!markup.includes("data-volito-media")) return markup;
  return markup.replace(PLACEHOLDER, (whole, a: string, id: string, b: string) => {
    const url = href(refOf(id, `${a} ${b}`));
    if (!url) return whole;
    return whole.replace("<image", `<image href="${url.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`);
  });
}

// ---------------------------------------------------------------------------------------------
// Sound in a frame
// ---------------------------------------------------------------------------------------------

/** One frame's ask for sound: this media at this source time, this loud. `key` is the playback it belongs to. */
export interface AudioMark {
  id: string;
  key: string;
  /** Source seconds at this frame. */
  t: number;
  /** Seconds since this turn of the playback began (a loop's turn, or the whole play). */
  into?: number;
  /** Seconds until it stops or goes round, when that is known. */
  left?: number;
  volume: number;
  rate: number;
  pitch: number;
  reverse: boolean;
}

const AUDIO_MARK = /<g\b[^>]*\bdata-volito-audio="([^"]*)"[^>]*\/>/g;

const numAttr = (s: string, name: string): number | undefined => {
  const v = attr(s, name);
  if (v === null || v === undefined || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

/** The sound a frame asks for (marks in its defs). */
export function audioMarks(defs: string): AudioMark[] {
  const out: AudioMark[] = [];
  if (!defs.includes("data-volito-audio")) return out;
  for (const m of defs.matchAll(AUDIO_MARK)) {
    const s = m[0];
    const into = numAttr(s, "data-i"), left = numAttr(s, "data-l");
    out.push({
      id: unesc(m[1]!),
      key: unesc(attr(s, "data-k") ?? m[1]!),
      t: numAttr(s, "data-t") ?? 0,
      ...(into !== undefined ? { into } : {}),
      ...(left !== undefined ? { left } : {}),
      volume: numAttr(s, "data-v") ?? 1,
      rate: numAttr(s, "data-r") || 1,
      pitch: numAttr(s, "data-p") ?? 0,
      reverse: attr(s, "data-rev") === "1",
    });
  }
  return out;
}

/** A frame's defs without its sound marks (they draw nothing; a composed frame need not carry them). */
export function withoutAudioMarks(defs: string): string {
  return defs.includes("data-volito-audio") ? defs.replace(AUDIO_MARK, "") : defs;
}

/**
 * One stretch of sound in the output: a piece of media played from `srcStart` for `length` seconds of the output,
 * at `rate` (backwards when `reverse`), `pitch` semitones up, at levels measured frame by frame. It starts and
 * stops where the sound really does, between frames when that is where a playback begins, loops or runs out.
 */
export interface AudioSegment {
  id: string;
  /** Output seconds it starts at. */
  start: number;
  /** Output seconds it lasts. */
  length: number;
  /** Source seconds at its start (when reversed, the source runs back from here). */
  srcStart: number;
  rate: number;
  pitch: number;
  reverse: boolean;
  /** Its level at output frames: volumes[k] at output second levelsAt + k / fps, eased between. */
  volumes: number[];
  levelsAt: number;
  fps: number;
  /** It carries straight on from the stretch before it (a loop going round): no fade in at its start. */
  joinsBefore?: boolean;
  /** The next stretch carries straight on from it: no fade out at its end. */
  joinsAfter?: boolean;
}

/**
 * Sound marks, frame by frame (frame i of the output is `marks[i]`, at output second t0 + i / fps), as segments:
 * a playback (its key) runs on while each frame follows the last; a loop going round, a seek, or a frame without
 * it ends the segment. A playback that begins between two frames starts where it began; one that runs out or goes
 * round between them stops there, and the turns of a loop join sample to sample.
 */
export function audioSegments(marks: ReadonlyArray<readonly AudioMark[] | undefined>, fps: number, t0 = 0): AudioSegment[] {
  type Open = AudioSegment & { lastI: number; lastT: number; lastInto?: number; lastLeft?: number };
  const open = new Map<string, Open>();
  const done: AudioSegment[] = [];
  const frame = 1 / fps;
  /** Close a segment; say whether it stopped because its turn ran out (rather than at a frame). */
  const close = (key: string): { seg: AudioSegment; ranOut: boolean } | null => {
    const s = open.get(key);
    if (!s) return null;
    open.delete(key);
    const left = Math.max(0, s.lastLeft ?? Infinity);
    const ranOut = left <= frame + 1e-6;
    const end = t0 + s.lastI / fps + Math.min(frame, left);
    const { lastI: _i, lastT: _t, lastInto: _n, lastLeft: _l, ...seg } = s;
    seg.length = end - seg.start;
    if (!(seg.length > 1e-6)) return null;
    done.push(seg);
    return { seg, ranOut };
  };
  const follows = (s: Open, m: AudioMark): boolean => {
    if (s.lastInto !== undefined && m.into !== undefined) return Math.abs(m.into - (s.lastInto + frame)) <= 1e-4;
    const step = (m.rate / fps) * (m.reverse ? -1 : 1);
    return Math.abs(m.t - (s.lastT + step)) <= Math.max(0.5 / fps, 0.02) * Math.max(1, m.rate);
  };
  for (let i = 0; i < marks.length; i++) {
    const seen = new Set<string>();
    const at = t0 + i / fps;
    for (const m of marks[i] ?? []) {
      const key = `${m.key}|${m.pitch}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const s = open.get(key);
      if (s && s.lastI === i - 1 && follows(s, m)) {
        s.volumes.push(m.volume);
        s.lastI = i;
        s.lastT = m.t;
        s.lastInto = m.into;
        s.lastLeft = m.left;
        continue;
      }
      const before = s ? close(key) : null;
      // Begun since the last frame: it starts where it began, not on this frame.
      const fresh = m.into !== undefined && m.into >= 0 && m.into < frame - 1e-6;
      const head = fresh ? m.into! : 0;
      const start = at - head;
      // A loop going round: the last turn ran out exactly where this one begins.
      const joins = !!before && fresh && before.ranOut && Math.abs(before.seg.start + before.seg.length - start) <= 1e-5;
      if (joins) before!.seg.joinsAfter = true;
      open.set(key, {
        id: m.id, start, length: 0, srcStart: Math.max(0, m.t - (m.reverse ? -1 : 1) * head * m.rate), rate: m.rate, pitch: m.pitch, reverse: m.reverse,
        volumes: [m.volume], levelsAt: at, fps, ...(joins ? { joinsBefore: true } : {}),
        lastI: i, lastT: m.t, ...(m.into !== undefined ? { lastInto: m.into } : {}), ...(m.left !== undefined ? { lastLeft: m.left } : {}),
      });
    }
    for (const key of [...open.keys()]) if (!seen.has(key)) close(key);
  }
  for (const key of [...open.keys()]) close(key);
  return done.sort((a, b) => a.start - b.start);
}

/** The part of a segment between output seconds `from` and `to` (null when none of it is). */
export function cutSegment(seg: AudioSegment, from: number, to: number): AudioSegment | null {
  const a = Math.max(seg.start, from), b = Math.min(seg.start + seg.length, to);
  if (!(b - a > 1e-6)) return null;
  const moved = a - seg.start;
  return {
    ...seg, start: a, length: b - a, srcStart: Math.max(0, seg.srcStart + (seg.reverse ? -1 : 1) * moved * seg.rate),
    ...(a > seg.start ? { joinsBefore: false } : {}), ...(b < seg.start + seg.length ? { joinsAfter: false } : {}),
  };
}

/**
 * A soundtrack under the whole graphic, as one segment (or one per turn of a loop): where it starts and stops in
 * the output, which part of the source, at what level (fades at its own start and end).
 */
export function trackSegments(track: AudioTrack, id: string, sourceLength: number, graphicLength: number, fps: number): AudioSegment[] {
  const rate = Math.max(0.0625, Math.min(16, Number(track.rate) || 1));
  const from = Math.max(0, Number(track.from) || 0);
  const start = Math.max(0, Number(track.start) || 0);
  const len = Number.isFinite(sourceLength) && sourceLength > 0 ? sourceLength : Infinity;
  const end = Math.min(len, track.end !== undefined && Number.isFinite(track.end) ? Number(track.end) : len);
  const until = Math.min(graphicLength, track.until !== undefined && Number.isFinite(track.until) ? Number(track.until) : graphicLength);
  const span = end - start;
  if (!(span > 0) || !(until > from)) return [];
  const volume = Math.max(0, Math.min(4, track.volume === undefined ? 1 : Number(track.volume)));
  if (!(volume > 0)) return [];
  const turn = span / rate;
  // It plays to `until`, or once through when it does not loop.
  const stop = track.loop && Number.isFinite(turn) ? until : Math.min(until, from + turn);
  const fi = Math.max(0, Number(track.fadeIn) || 0), fo = Math.max(0, Number(track.fadeOut) || 0);
  const level = (t: number): number => {
    let g = volume;
    if (fi) g *= Math.max(0, Math.min(1, (t - from) / fi));
    if (fo) g *= Math.max(0, Math.min(1, (stop - t) / fo));
    return g;
  };
  const segs: AudioSegment[] = [];
  for (let a = from, k = 0; a < stop - 1e-6 && k < 100_000; k++) {
    const b = Math.min(stop, a + turn);
    const f0 = Math.floor(a * fps + 1e-6), f1 = Math.ceil(b * fps - 1e-6);
    const volumes: number[] = [];
    for (let f = f0; f <= f1; f++) volumes.push(level(Math.max(a, Math.min(b, f / fps))));
    segs.push({
      id, start: a, length: b - a, srcStart: start, rate, pitch: Number(track.pitch) || 0, reverse: false, volumes, levelsAt: f0 / fps, fps,
      ...(k > 0 ? { joinsBefore: true } : {}), ...(b < stop - 1e-6 ? { joinsAfter: true } : {}),
    });
    a = b;
    if (!track.loop) break;
  }
  return segs;
}

// ---------------------------------------------------------------------------------------------
// LUTs
// ---------------------------------------------------------------------------------------------

/** A 3D LUT read from a .cube file: size³ RGB entries, red changing fastest. */
export interface Lut3d {
  size: number;
  data: Float32Array;
  min: [number, number, number];
  max: [number, number, number];
  title?: string;
}

/** A .cube file's text as a LUT (3D only: a 1D cube is turned down with a message). */
export function parseCube(text: string): Lut3d {
  let size = 0, title: string | undefined;
  let min: [number, number, number] = [0, 0, 0], max: [number, number, number] = [1, 1, 1];
  const values: number[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const [head, ...rest] = line.split(/\s+/);
    const key = head!.toUpperCase();
    if (key === "TITLE") title = line.slice(5).trim().replace(/^"|"$/g, "");
    else if (key === "LUT_3D_SIZE") size = Number(rest[0]);
    else if (key === "LUT_1D_SIZE") throw new Error("a 1D LUT (.cube with LUT_1D_SIZE): only 3D LUTs are read");
    else if (key === "DOMAIN_MIN") min = rest.slice(0, 3).map(Number) as [number, number, number];
    else if (key === "DOMAIN_MAX") max = rest.slice(0, 3).map(Number) as [number, number, number];
    else if (/^[-+.\d]/.test(head!)) {
      const r = Number(head), g = Number(rest[0]), b = Number(rest[1]);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) values.push(r, g, b);
    }
  }
  if (!(size >= 2 && size <= 256)) throw new Error("no LUT_3D_SIZE in the .cube file");
  if (values.length < size * size * size * 3) throw new Error(`the .cube file has ${values.length / 3} entries, ${size ** 3} expected`);
  return { size, data: Float32Array.from(values.slice(0, size * size * size * 3)), min, max, ...(title ? { title } : {}) };
}

/** RGBA pixels (straight alpha, 0–255) through a LUT, in place; `amount` mixes it with the original (1 = all LUT). */
export function applyLut(px: Uint8Array | Uint8ClampedArray, lut: Lut3d, amount = 1): void {
  const n = lut.size, d = lut.data, mix = Math.max(0, Math.min(1, amount));
  const s = n - 1;
  const span = [lut.max[0] - lut.min[0] || 1, lut.max[1] - lut.min[1] || 1, lut.max[2] - lut.min[2] || 1];
  const at = (r: number, g: number, b: number, c: number) => d[((b * n + g) * n + r) * 3 + c]!;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    const fr = Math.max(0, Math.min(s, ((px[i]! / 255 - lut.min[0]) / span[0]!) * s));
    const fg = Math.max(0, Math.min(s, ((px[i + 1]! / 255 - lut.min[1]) / span[1]!) * s));
    const fb = Math.max(0, Math.min(s, ((px[i + 2]! / 255 - lut.min[2]) / span[2]!) * s));
    const r0 = Math.floor(fr), g0 = Math.floor(fg), b0 = Math.floor(fb);
    const r1 = Math.min(s, r0 + 1), g1 = Math.min(s, g0 + 1), b1 = Math.min(s, b0 + 1);
    const dr = fr - r0, dg = fg - g0, db = fb - b0;
    for (let c = 0; c < 3; c++) {
      const c00 = at(r0, g0, b0, c) * (1 - dr) + at(r1, g0, b0, c) * dr;
      const c10 = at(r0, g1, b0, c) * (1 - dr) + at(r1, g1, b0, c) * dr;
      const c01 = at(r0, g0, b1, c) * (1 - dr) + at(r1, g0, b1, c) * dr;
      const c11 = at(r0, g1, b1, c) * (1 - dr) + at(r1, g1, b1, c) * dr;
      const v = (c00 * (1 - dg) + c10 * dg) * (1 - db) + (c01 * (1 - dg) + c11 * dg) * db;
      const out = Math.round(Math.max(0, Math.min(1, v)) * 255);
      px[i + c] = mix >= 1 ? out : Math.round(px[i + c]! + (out - px[i + c]!) * mix);
    }
  }
}
