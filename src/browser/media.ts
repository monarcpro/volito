/**
 * Media in the browser player: pictures, footage, audio and LUTs by name, measured here, drawn into each frame,
 * and the sound the frames ask for played live in step with the picture.
 *
 * An SVG drawn as an image may only use what it carries, so every picture goes into the frame as a data: URL at
 * the size it is shown (made once per size step for a still picture). Footage is read from a hidden <video>:
 * seeked to the exact frame when paused or scrubbing; while playing it runs along and is pulled back only when it
 * drifts. Grades, effects, keys and mattes are SVG filters and look as a render does. Two things are a render's
 * alone: finding the subject (cutout: Apple Vision, in Node) — here a cutout layer shows nothing, so what is
 * drawn under it stays in view — and sound played backwards or pitched (here: silent, and at its own pitch).
 * Media from another site needs CORS to be drawn or levelled.
 */
import { type AudioMark, type AudioSegment, type AudioTrack, type Lut3d, type MediaInfo, type MediaKind, type PictureRef, MEDIA_LIMIT, applyLut, fillPictures, kindOf, parseCube, pictureRefs, trackSegments } from "../media.js";

/** A piece of media for the browser: a URL (http, data: or blob:) or a File / Blob. */
export type MediaInput = string | Blob;

interface Source {
  id: string;
  kind: MediaKind;
  info: MediaInfo;
  url: string;
  /** A blob: URL made here (let go on close). */
  owned: boolean;
  img?: HTMLImageElement;
  video?: HTMLVideoElement;
  lut?: Lut3d;
  /** Footage while playing: the source time last drawn and the graphic's time then, and its speed. */
  last?: { t: number; T: number };
  rate?: number;
}

const NAME = /^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,79}$/;
const BLACK = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

const sameOrigin = (url: string) => {
  if (/^(data|blob):/i.test(url)) return true;
  try {
    return new URL(url, document.baseURI).origin === location.origin;
  } catch {
    return false;
  }
};

function kindFor(src: MediaInput, url: string): MediaKind | null {
  if (typeof src !== "string") {
    const t = src.type;
    if (t.startsWith("image/")) return "image";
    if (t.startsWith("video/")) return "video";
    if (t.startsWith("audio/")) return "audio";
    const name = (src as File).name;
    if (name) return kindOf(name);
  }
  return kindOf(url);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    if (!/^(data|blob):/i.test(url)) img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => res(img);
    img.onerror = () => rej(new Error(`the picture at ${url.slice(0, 80)} did not load (from another site it needs CORS)`));
    img.src = url;
  });
}

function loadVideo(url: string): Promise<HTMLVideoElement> {
  return new Promise((res, rej) => {
    const v = document.createElement("video");
    if (!/^(data|blob):/i.test(url)) v.crossOrigin = "anonymous";
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.onloadeddata = () => res(v);
    v.onerror = () => rej(new Error(`the footage at ${url.slice(0, 80)} did not load (a format this browser plays; from another site it needs CORS)`));
    v.src = url;
  });
}

function audioLength(url: string): Promise<number> {
  return new Promise((res, rej) => {
    const a = new Audio();
    a.preload = "metadata";
    a.onloadedmetadata = () => res(Number.isFinite(a.duration) ? a.duration : 0);
    a.onerror = () => rej(new Error(`the audio at ${url.slice(0, 80)} did not load`));
    a.src = url;
  });
}

/** Whether footage has a sound track, where the browser says; true when it cannot tell (silence costs nothing). */
function hasSound(v: HTMLVideoElement): boolean {
  const x = v as HTMLVideoElement & { mozHasAudio?: boolean; audioTracks?: { length: number } };
  if (typeof x.mozHasAudio === "boolean") return x.mozHasAudio;
  if (x.audioTracks && typeof x.audioTracks.length === "number") return x.audioTracks.length > 0;
  return true;
}

function seek(v: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((res) => {
    if (Math.abs(v.currentTime - t) < 1e-4 && v.readyState >= 2) return res();
    const done = () => {
      clearTimeout(timer);
      v.removeEventListener("seeked", done);
      res();
    };
    const timer = setTimeout(done, 3000);
    v.addEventListener("seeked", done);
    v.currentTime = t;
  });
}

/** The pixel size a picture is drawn at: what the frame shows of it (a little over), in steps of √2, never past its own. */
function targetSize(info: MediaInfo, ref: PictureRef, scale: number): [number, number] {
  const iw = info.width || 1, ih = info.height || 1;
  const want = Math.max(ref.w * scale * 1.15, ref.h * scale * 1.15 * (iw / ih), 32);
  const step = Math.pow(2, Math.ceil(Math.log2(Math.max(1, want)) * 2) / 2);
  const w = Math.min(iw, step);
  return [Math.max(1, Math.round(w)), Math.max(1, Math.round((w * ih) / iw))];
}

/** One playback heard at one frame (a frame's mark, or a soundtrack at that moment). */
interface Heard {
  key: string;
  id: string;
  t: number;
  volume: number;
  rate: number;
  reverse: boolean;
}

interface Voice {
  el: HTMLAudioElement;
  node: MediaElementAudioSourceNode | null;
  gain: GainNode | null;
  /** When it may next be asked to start (a browser that blocks sound until the reader clicks says no each time). */
  retry: number;
}

/** Sound played live: one media element per playback, levelled through Web Audio where it may be (above 1 too). */
class LiveSound {
  private ctx: AudioContext | null = null;
  private readonly voices = new Map<string, Voice>();

  constructor(private readonly url: (id: string) => string | null) {}

  hear(list: Heard[], master: number): void {
    const now = new Set<string>();
    if (this.ctx?.state === "suspended") void this.ctx.resume().catch(() => {});
    const at = performance.now();
    for (const h of list) {
      if (h.reverse) continue;
      const url = this.url(h.id);
      if (!url) continue;
      now.add(h.key);
      let v = this.voices.get(h.key);
      if (!v) {
        v = this.voice(url);
        this.voices.set(h.key, v);
      }
      const level = Math.max(0, h.volume * master);
      if (v.gain) v.gain.gain.value = level;
      else v.el.volume = Math.min(1, level);
      const rate = Math.max(0.0625, Math.min(16, h.rate));
      if (v.el.paused) {
        if (Math.abs(v.el.playbackRate - rate) > 1e-3) v.el.playbackRate = rate;
        if (at < v.retry) continue;
        v.el.currentTime = h.t;
        const voice = v;
        void v.el.play().then(
          () => (voice.retry = 0),
          () => (voice.retry = performance.now() + 750),
        );
        continue;
      }
      // Kept in step with the picture: a few per cent faster or slower (its pitch kept) while it is off by more than
      // a hundredth of a second (a sound starts a little late), seeked when it is far off.
      const off = h.t - v.el.currentTime;
      if (Math.abs(off) > 0.25 * Math.max(1, rate)) v.el.currentTime = h.t;
      const want = Math.abs(off) < 0.01 ? rate : rate * (1 + Math.max(-0.06, Math.min(0.06, off / 0.5)));
      if (Math.abs(v.el.playbackRate - want) > (want === rate ? 1e-3 : 0.01 * rate)) v.el.playbackRate = Math.max(0.0625, Math.min(16, want));
    }
    // A playback the frame no longer asks for has stopped: let it go.
    for (const [key, v] of this.voices) {
      if (now.has(key)) continue;
      this.drop(v);
      this.voices.delete(key);
    }
  }

  pause(): void {
    for (const v of this.voices.values()) v.el.pause();
  }

  close(): void {
    for (const v of this.voices.values()) this.drop(v);
    this.voices.clear();
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  private drop(v: Voice): void {
    v.el.pause();
    v.node?.disconnect();
    v.gain?.disconnect();
    v.el.removeAttribute("src");
    v.el.load();
  }

  private voice(url: string): Voice {
    const el = new Audio();
    el.preload = "auto";
    (el as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
    let node: MediaElementAudioSourceNode | null = null;
    let gain: GainNode | null = null;
    // Levels above 1 need Web Audio; media from another site without CORS would play silent through it.
    if (sameOrigin(url) && typeof AudioContext !== "undefined") {
      try {
        this.ctx ??= new AudioContext();
        node = this.ctx.createMediaElementSource(el);
        gain = this.ctx.createGain();
        node.connect(gain).connect(this.ctx.destination);
      } catch {
        node = gain = null;
      }
    }
    el.src = url;
    return { el, node, gain, retry: 0 };
  }
}

export interface BrowserMediaOptions {
  /** Soundtracks under the whole graphic (files, URLs or media names, or tracks with their level and timing). */
  audio?: Array<string | AudioTrack>;
}

/** A graphic's media in the browser: measured, drawn into frames, heard. */
export class BrowserMedia {
  readonly warnings: string[] = [];
  private readonly sources = new Map<string, Source>();
  private readonly pictures = new Map<string, string>();
  private readonly tracks: Array<{ track: AudioTrack; id: string; segs?: AudioSegment[]; for?: string }> = [];
  private readonly sound: LiveSound;
  private canvas: HTMLCanvasElement | null = null;
  private small: HTMLCanvasElement | null = null;

  private constructor() {
    this.sound = new LiveSound((id) => this.sources.get(id)?.url ?? null);
  }

  /**
   * Read and measure every piece of media by name, and the soundtracks. A piece that does not load is left out with
   * a warning (the graphic plays without it); a bad name or too many pieces throws.
   */
  static async load(media: Record<string, MediaInput>, opts: BrowserMediaOptions = {}): Promise<BrowserMedia> {
    const m = new BrowserMedia();
    const names = Object.keys(media);
    if (names.length > MEDIA_LIMIT) throw new Error(`${names.length} pieces of media: a graphic takes ${MEDIA_LIMIT}`);
    for (const id of names) if (!NAME.test(id)) throw new Error(`media name "${id}": use letters, digits, - _ . : (up to 80)`);
    await Promise.all(names.map((id) => m.add(id, media[id]!)));
    const tracks = await Promise.all(
      (opts.audio ?? []).map(async (t, i) => {
        const track: AudioTrack = typeof t === "string" ? { src: t } : t;
        let id = track.src;
        if (!(id in media)) {
          id = `__track${i}`;
          await m.add(id, track.src);
        }
        return m.sources.has(id) ? { track, id } : null;
      }),
    );
    for (const t of tracks) if (t) m.tracks.push(t);
    return m;
  }

  private async add(id: string, src: MediaInput): Promise<void> {
    const owned = typeof src !== "string";
    const url = typeof src === "string" ? src.trim() : URL.createObjectURL(src);
    const kind = kindFor(src, url);
    const base = { id, url, owned };
    const name = id.startsWith("__track") ? "soundtrack" : `media "${id}"`;
    try {
      if (kind === "lut") {
        const res = typeof src === "string" ? await fetch(url) : null;
        if (res && !res.ok) throw new Error(`the LUT at ${url.slice(0, 80)}: HTTP ${res.status}`);
        const lut = parseCube(res ? await res.text() : await (src as Blob).text());
        this.sources.set(id, { ...base, kind, lut, info: { kind, width: 0, height: 0, duration: 0, fps: 0, audio: false, alpha: false, lutSize: lut.size } });
      } else if (kind === "video") {
        const video = await loadVideo(url);
        const alpha = /\.(webm|mov)(?:[?#]|$)/i.test(url) || (typeof src !== "string" && /webm|quicktime/.test(src.type));
        this.sources.set(id, { ...base, kind, video, info: { kind, width: video.videoWidth, height: video.videoHeight, duration: Number.isFinite(video.duration) ? video.duration : 0, fps: 30, audio: hasSound(video), alpha } });
      } else if (kind === "audio") {
        const duration = await audioLength(url);
        this.sources.set(id, { ...base, kind, info: { kind, width: 0, height: 0, duration, fps: 0, audio: true, alpha: false } });
      } else {
        // A picture (or a name that says nothing: tried as one).
        const img = await loadImage(url);
        const alpha = !/^data:image\/jpe?g/i.test(url) && !/\.(jpe?g)(?:[?#]|$)/i.test(url) && !(typeof src !== "string" && /jpe?g/.test(src.type));
        this.sources.set(id, { ...base, kind: "image", img, info: { kind: "image", width: img.naturalWidth, height: img.naturalHeight, duration: 0, fps: 0, audio: false, alpha } });
      }
    } catch (err) {
      if (owned) URL.revokeObjectURL(url);
      this.warn(`${name}: ${err instanceof Error ? err.message : String(err)} — the graphic plays without it`);
    }
  }

  /** What each piece is, for the build (mediaInfo): soundtracks given only as files are not the graphic's. */
  info(): Record<string, MediaInfo> {
    const out: Record<string, MediaInfo> = {};
    for (const [id, s] of this.sources) if (!id.startsWith("__track")) out[id] = s.info;
    return out;
  }

  /** The graphic's media for the build: names only (the pixels are filled into each frame here). */
  names(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [id, s] of this.sources) if (!id.startsWith("__track")) out[id] = `volito:${s.kind}`;
    return out;
  }

  /** Seconds a piece of footage or audio lasts (0 for a picture or a name not given). */
  length(id: string): number {
    return this.sources.get(id)?.info.duration ?? 0;
  }

  get timed(): boolean {
    for (const s of this.sources.values()) if (s.kind === "video" || s.kind === "audio") return true;
    return false;
  }

  /**
   * A frame with its pictures filled in. `scale` is device pixels per canvas pixel. `playing` lets footage run along
   * instead of seeking to every frame; `clock` is the graphic's time of the frame and the speed it is played at.
   */
  async resolve<T extends { svg: string; defs: string }>(frame: T, scale: number, playing: boolean, clock?: { t: number; rate?: number }): Promise<T> {
    if (!frame.svg.includes("data-volito-media") && !frame.defs.includes("data-volito-media")) return frame;
    const refs = [...pictureRefs(frame.svg), ...pictureRefs(frame.defs)];
    const urls = new Map<string, string | null>();
    const keyOf = (r: PictureRef) => `${r.id}|${r.t ?? ""}|${r.w}x${r.h}|${r.lut ?? ""}|${r.lutMix ?? ""}|${r.px?.join("x") ?? ""}|${r.matte ? 1 : 0}`;
    // One at a time: a piece of footage shown at two moments in one frame is seeked twice, in turn.
    for (const r of refs) {
      const k = keyOf(r);
      if (!urls.has(k)) urls.set(k, await this.href(r, scale, playing, clock));
    }
    const fill = (m: string) => fillPictures(m, (r) => urls.get(keyOf(r)) ?? null);
    return { ...frame, svg: fill(frame.svg), defs: fill(frame.defs) };
  }

  /**
   * The sound at time `t` of the graphic: the frame's marks and the soundtracks, played live while `playing` (else
   * stopped). `rate` is the speed the frames are being played at (1).
   */
  hear(marks: readonly AudioMark[], t: number, duration: number, fps: number, playing: boolean, opts: { mute?: boolean; volume?: number; rate?: number } = {}): void {
    if (!playing || opts.mute) return this.sound.pause();
    const k = opts.rate && opts.rate > 0 ? opts.rate : 1;
    const list: Heard[] = marks.map((m) => ({ key: `${m.key}|${m.pitch}`, id: m.id, t: m.t, volume: m.volume, rate: m.rate * k, reverse: m.reverse }));
    this.tracks.forEach((tr, i) => {
      const at = `${duration}|${fps}`;
      if (tr.for !== at) {
        tr.segs = trackSegments(tr.track, tr.id, this.length(tr.id), duration, fps);
        tr.for = at;
      }
      const id = tr.id;
      for (const seg of tr.segs!) {
        if (t < seg.start || t >= seg.start + seg.length) continue;
        const f = (t - seg.levelsAt) * fps, top = seg.volumes.length - 1;
        const i0 = Math.max(0, Math.min(top, Math.floor(f))), i1 = Math.min(top, i0 + 1), u = Math.max(0, Math.min(1, f - i0));
        list.push({ key: `track:${i}`, id, t: seg.srcStart + (t - seg.start) * seg.rate, volume: seg.volumes[i0]! + (seg.volumes[i1]! - seg.volumes[i0]!) * u, rate: seg.rate * k, reverse: false });
      }
    });
    this.sound.hear(list, Math.max(0, opts.volume ?? 1));
  }

  /** Stop the sound now (it starts again with the next frame heard while playing). */
  hush(): void {
    this.sound.pause();
  }

  /** Stop every sound and running footage (the player paused, seeked or went away). */
  pause(): void {
    this.sound.pause();
    for (const s of this.sources.values()) {
      s.last = undefined;
      if (s.video && !s.video.paused) s.video.pause();
    }
  }

  close(): void {
    this.pause();
    this.sound.close();
    for (const s of this.sources.values()) {
      if (s.video) s.video.removeAttribute("src");
      if (s.owned) URL.revokeObjectURL(s.url);
    }
    this.sources.clear();
    this.pictures.clear();
  }

  private warn(w: string): void {
    if (!this.warnings.includes(w)) this.warnings.push(w);
  }

  private async href(ref: PictureRef, scale: number, playing: boolean, clock?: { t: number; rate?: number }): Promise<string | null> {
    const s = this.sources.get(ref.id);
    if (!s) return null;
    if (ref.matte) {
      // Finding the subject is a render's (Apple Vision, in Node): here the cutout layer shows nothing.
      this.warn("the subject cutout is found when the graphic renders (volito render, on macOS); the player shows what is under it");
      return BLACK;
    }
    if (s.kind === "image" && s.img) return this.picture(s, ref, scale);
    if (s.kind === "video" && s.video) return this.footage(s, ref, scale, playing, clock);
    return null;
  }

  private surface(w: number, h: number): CanvasRenderingContext2D {
    this.canvas ??= document.createElement("canvas");
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    const ctx = this.canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, w, h);
    return ctx;
  }

  /** Pixels drawn at w × h, through the LUT the picture asks for, as a data: URL. */
  private encode(draw: (ctx: CanvasRenderingContext2D) => void, w: number, h: number, ref: PictureRef, alpha: boolean): string | null {
    try {
      const ctx = this.surface(w, h);
      draw(ctx);
      const lut = ref.lut ? this.sources.get(ref.lut)?.lut : undefined;
      if (ref.lut && !lut) this.warn(`lut: "${ref.lut}" is not a .cube among this graphic's media`);
      if (lut) {
        const img = ctx.getImageData(0, 0, w, h);
        applyLut(img.data, lut, ref.lutMix ?? 1);
        ctx.putImageData(img, 0, 0);
      }
      // PNG where there is alpha, and for pixel blocks (hard edges, and small); JPEG for the rest.
      return this.canvas!.toDataURL(alpha || ref.px ? "image/png" : "image/jpeg", 0.88);
    } catch {
      this.warn("media from another site can only be drawn when it is served with CORS");
      return null;
    }
  }

  /**
   * Draws `src` into a w × h surface: as it is, or pixelated — drawn at the block count first, then scaled up with no
   * smoothing (a browser smooths a small picture an SVG scales up, whatever its image-rendering says).
   */
  private drawer(src: CanvasImageSource, ref: PictureRef, w: number, h: number): (ctx: CanvasRenderingContext2D) => void {
    if (!ref.px) return (ctx) => ctx.drawImage(src, 0, 0, w, h);
    const [cols, rows] = ref.px;
    return (ctx) => {
      this.small ??= document.createElement("canvas");
      const sm = this.small;
      sm.width = cols;
      sm.height = rows;
      const sctx = sm.getContext("2d")!;
      sctx.imageSmoothingEnabled = true;
      sctx.imageSmoothingQuality = "high";
      sctx.clearRect(0, 0, cols, rows);
      sctx.drawImage(src, 0, 0, cols, rows);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sm, 0, 0, w, h);
    };
  }

  private picture(s: Source, ref: PictureRef, scale: number): string | null {
    const [w, h] = targetSize(s.info, ref, scale);
    const key = `${s.id}|${w}x${h}|${ref.px?.join("x") ?? ""}|${ref.lut ?? ""}|${ref.lutMix ?? 1}`;
    const hit = this.pictures.get(key);
    if (hit) return hit;
    // As it is, when nothing about it changes and it is already a data: URL.
    const url = !ref.px && !ref.lut && w >= s.info.width && s.url.startsWith("data:") ? s.url : this.encode(this.drawer(s.img!, ref, w, h), w, h, ref, s.info.alpha);
    if (url) this.pictures.set(key, url);
    return url;
  }

  private async footage(s: Source, ref: PictureRef, scale: number, playing: boolean, clock?: { t: number; rate?: number }): Promise<string | null> {
    const v = s.video!;
    const end = Math.max(0, s.info.duration - 0.001);
    // A hair past the frame's start, so the browser shows that frame and not the one before it.
    const t = Math.max(0, Math.min(end, (ref.t ?? 0) + 1e-3));
    let running = false;
    if (playing) {
      // The speed it plays at: source seconds per second of the graphic (its rate in the program), times the speed
      // the graphic is played at. Measured between frames; a jump (a loop, a seek) keeps the last one.
      const T = clock?.t ?? performance.now() / 1000, last = s.last;
      let rate = s.rate ?? 1;
      if (last && T > last.T + 1e-6 && T - last.T < 0.5) {
        const r = ((t - last.t) / (T - last.T)) * (clock?.rate ?? 1);
        if (r >= 0 && Math.abs(t - last.t) < 1) rate = Math.round(r * 1000) / 1000;
      }
      s.last = { t, T };
      s.rate = rate;
      running = rate > 0.06 && rate <= 16;
      if (running) {
        // Running along, pulled into step: up to a quarter faster or slower while it is off (a frame behind, a sixth
        // faster), seeked when it is far off. The speed is changed only by a step worth it (each change costs the
        // browser a moment).
        if (v.paused || Math.abs(t - v.currentTime) > 0.25) {
          await seek(v, t);
          void v.play().catch(() => {});
        }
        const want = Math.max(0.0625, Math.min(16, rate * (1 + Math.max(-0.25, Math.min(0.25, (t - v.currentTime) / 0.2)))));
        if (Math.abs(v.playbackRate - want) > 0.02 * rate) v.playbackRate = want;
      }
    } else s.last = undefined;
    if (!running) {
      // A still, a scrub, footage played backwards or held: the exact frame.
      if (!v.paused) v.pause();
      if (Math.abs(v.currentTime - t) > 0.25 / (s.info.fps || 30)) await seek(v, t);
    }
    const [w, h] = targetSize(s.info, ref, scale);
    return this.encode(this.drawer(v, ref, w, h), w, h, ref, s.info.alpha);
  }
}
