/**
 * Volito in the browser: play any item (or your own program) live on a canvas — the same
 * sandboxed worker and SVG → image → canvas path MONARC PRO's player uses, so a web page
 * shows exactly what a render will be.
 *
 *   import { loadRegistry, findItem, createPlayer } from "volito/browser";
 *   const reg = await loadRegistry();
 *   const player = await createPlayer(canvas, findItem(reg, "essentials/lower-third"), { props: { name: "Priya" }, style: "ember" });
 *   player.play();
 *
 * Media plays here as it renders: pictures, footage, audio and .cube LUTs by name (URLs or Files), graded and with
 * effects, the sound played live in step with the picture.
 *
 *   const player = await createPlayer(canvas, code, { media: { clip: "/talk.mp4", logo: file }, audio: ["/music.mp3"] });
 *
 * Fonts and the registry load from `base` (the package's folder on jsDelivr by default); serve the
 * package's fonts/ and dist/registry.json yourself and pass their folder to keep it offline.
 */
import { MG_STD_DEFS, type ProgramEnv, type TitleProgram, parseFontSpec, programEnv, programWorkerSource } from "../engine.js";
import { type PartDraft, draftMarkup } from "./draft.js";
import { type BuildOptions, type BuiltProgram, type MotionItem, type MotionPack, MotionError, buildProgram, customItem, glyphFaces, libraryCode, registerLibrary, resolveStyle } from "../pack.js";
import { TrueTypeFace, glyphFaceFile, glyphTable, setGlyphSource } from "../glyphs.js";
import { type Face, type FontPayload, facesFor, fontWants, wideCodepoints } from "./fonts.js";
import { type PlacedCut, scenesLength, scenesOf, soloOf } from "../cuts.js";
import { type AudioMark, type AudioTrack, audioMarks, withoutAudioMarks } from "../media.js";
import { BrowserMedia, type MediaInput } from "./media.js";

declare const __MOTION_VERSION__: string;
declare const __MOTION_NAME__: string;

export { ASPECTS, ASPECT_NAMES, CATEGORIES, MAX_CUES, MotionError, buildProgram, cueData, customItem, describeItem, parseAspect, resolveProps, resolveStyle } from "../pack.js";
export type { Aspect, BuildOptions, CaptionCue, ItemManifest, MotionItem, MotionPack, PropSpec } from "../pack.js";
export { BUILTIN_STYLES, MG_API_REFERENCE } from "../engine.js";
export { PATTERN_NAMES } from "../patterns.js";
export { type MotionConfig, type MotionInput, type MotionOverrides, type MotionSpec, DIRECTIONS, EASES, HITS, IDLES, MOODS, MOTION_KIT_CODE, MOVES, MOVE_NOTES, ORDERS, ORIGINS, SPLITS, parseMotionArgs } from "../kit.js";

export { type CutKind, type PlacedCut, CUT_DIRECTIONS, CUT_KINDS, CUT_NOTES, scenesLength, scenesOf, scenesText, soloOf } from "../cuts.js";
export { BrowserMedia, type BrowserMediaOptions, type MediaInput } from "./media.js";
export { type AudioMark, type AudioTrack, type MediaInfo, type MediaKind, MEDIA_LIMIT, audioMarks, kindOf, parseCube } from "../media.js";
export { type EffectName, EFFECTS, GRADE_NOTES, GRADE_PRESETS } from "../media-runtime.js";
export { type PartDraft, draftMarkup, partAttr } from "./draft.js";

export const VERSION = __MOTION_VERSION__;
/** Where fonts/ and dist/registry.json are fetched from unless told otherwise. */
export const CDN_BASE = `https://cdn.jsdelivr.net/npm/${__MOTION_NAME__}@${__MOTION_VERSION__}/`;

export interface Registry {
  format: number;
  package: string;
  version: string;
  packs: MotionPack[];
  /** Libraries that ship as files ("world"): name → code. */
  libs?: Record<string, string>;
  /** Big libraries ("three"): name → path under the base, fetched when a program uses them. */
  libFiles?: Record<string, string>;
}

const registries = new Map<string, Promise<Registry>>();

const libraryFiles = new Map<string, string>();
const libraryLoads = new Map<string, Promise<void>>();

/** Fetch the big libraries an item's program uses (three) before it is built; small ones came with the registry. */
async function preloadLibraries(item: MotionItem, base: string): Promise<void> {
  await Promise.all(
    item.libs
      .filter((name) => libraryCode(name) === undefined)
      .map((name) => {
        let p = libraryLoads.get(name);
        if (!p) {
          const url = libraryFiles.get(name) ?? new URL(`dist/libs/${name}.js`, base).href;
          p = fetch(url).then(async (r) => {
            if (!r.ok) throw new MotionError(`${url}: HTTP ${r.status}`);
            registerLibrary(name, await r.text());
          });
          libraryLoads.set(name, p);
          p.catch(() => libraryLoads.delete(name));
        }
        return p.catch(() => undefined);
      }),
  );
}

/** A base given relative to the page ("/volito/", "../") as a full URL; a full URL as it is. */
export function absoluteBase(base: string): string {
  try {
    return new URL(base, typeof document !== "undefined" ? document.baseURI : undefined).href;
  } catch {
    return base;
  }
}

/** Every pack's items and code (dist/registry.json under `base`). */
export function loadRegistry(base = CDN_BASE): Promise<Registry> {
  const url = new URL("dist/registry.json", absoluteBase(base)).href;
  let p = registries.get(url);
  if (!p) {
    p = fetch(url).then(async (r) => {
      if (!r.ok) throw new MotionError(`${url}: HTTP ${r.status}`);
      const reg = (await r.json()) as Registry;
      for (const [name, code] of Object.entries(reg.libs ?? {})) registerLibrary(name, code);
      for (const [name, path] of Object.entries(reg.libFiles ?? {})) libraryFiles.set(name, new URL(path, base).href);
      return reg;
    });
    registries.set(url, p);
    p.catch(() => registries.delete(url));
  }
  return p;
}

/** An item from the registry by ref ("essentials/lower-third") or id. */
export function findItem(reg: Registry, name: string): MotionItem {
  const all = reg.packs.flatMap((p) => p.entries);
  const hit = all.find((i) => i.ref === name) ?? all.filter((i) => i.id === name)[0];
  if (!hit) throw new MotionError(`no item "${name}"`);
  return hit;
}

// ---------------------------------------------------------------------------------------------
// 3D text: glyph tables are read from the same font files the frames embed, before a build.
// ---------------------------------------------------------------------------------------------

const glyphTables = new Map<string, ReturnType<typeof glyphTable>>();
const glyphLoads = new Map<string, Promise<void>>();
setGlyphSource((key) => glyphTables.get(key));

/** Fetch and read the faces an item's 3D text needs (no-op for items without 3D). */
async function preloadGlyphs(item: MotionItem, opts: BuildOptions, base: string): Promise<void> {
  const faces = glyphFaces(item, resolveStyle(opts.style ?? item.style, opts.colors));
  await Promise.all(
    faces.map((face) => {
      const { key, file } = glyphFaceFile(face);
      if (glyphTables.has(key)) return Promise.resolve();
      const pending = glyphLoads.get(key);
      if (pending) return pending;
      const p: Promise<void> = fontBlob(new URL(`fonts/${file}`, base).href)
        .then((b) => b.arrayBuffer())
        .then((buf) => {
          glyphTables.set(key, glyphTable(new TrueTypeFace(new Uint8Array(buf)), key));
        })
        .catch(() => {
          // A face that cannot be fetched draws no 3D text; the build reports it.
          glyphLoads.delete(key);
        });
      glyphLoads.set(key, p);
      return p;
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Fonts. An SVG drawn as an image cannot reach the page's fonts, so each frame embeds the faces it
// draws with, and only those: every face of every family in every frame cost ~2 MB of base64 and
// most of the time a frame took. The worker measures text with the faces the program declares
// plus any its frames are seen drawing with. Each file is fetched once and shared.
// ---------------------------------------------------------------------------------------------

const faceLists = new Map<string, Promise<Face[]>>();
const fontBlobs = new Map<string, Promise<Blob>>();
const fontObjectUrls = new Map<string, Promise<string>>();
const fontDataUrls = new Map<string, Promise<string>>();

function facesAt(base: string): Promise<Face[]> {
  const url = new URL("fonts/faces.json", base).href;
  let p = faceLists.get(url);
  if (!p) {
    p = fetch(url).then(async (r) => {
      if (!r.ok) throw new MotionError(`${url}: HTTP ${r.status}`);
      return ((await r.json()) as { faces: Face[] }).faces;
    });
    faceLists.set(url, p);
    p.catch(() => faceLists.delete(url));
  }
  return p;
}

/** One fetch per font file, whoever asks: the worker, the frames, the 3D glyph reader. */
function fontBlob(url: string): Promise<Blob> {
  let p = fontBlobs.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new MotionError(`${url}: HTTP ${r.status}`);
      return r.blob();
    });
    fontBlobs.set(url, p);
    p.catch(() => fontBlobs.delete(url));
  }
  return p;
}

/** A blob: URL for the worker's FontFace (same origin as the page, so it loads without a refetch). */
function fontObjectUrl(url: string): Promise<string> {
  let p = fontObjectUrls.get(url);
  if (!p) {
    p = fontBlob(url).then((b) => URL.createObjectURL(b));
    fontObjectUrls.set(url, p);
    p.catch(() => fontObjectUrls.delete(url));
  }
  return p;
}

/** A data: URL for a frame's @font-face (an SVG image may only use what it carries). */
function fontDataUrl(url: string): Promise<string> {
  let p = fontDataUrls.get(url);
  if (!p) {
    p = fontBlob(url).then(
      (b) =>
        new Promise<string>((res, rej) => {
          const fr = new FileReader();
          fr.onload = () => res(String(fr.result));
          fr.onerror = () => rej(fr.error);
          fr.readAsDataURL(b);
        }),
    );
    fontDataUrls.set(url, p);
    p.catch(() => fontDataUrls.delete(url));
  }
  return p;
}

const faceUrl = (base: string, f: Face) => new URL(`fonts/${f.file}`, base).href;

async function payloadFor(faces: Face[], base: string, url: (u: string) => Promise<string>): Promise<FontPayload[]> {
  return Promise.all(faces.map(async (f) => ({ family: f.family, weight: f.weight, italic: f.italic, range: f.range, url: await url(faceUrl(base, f)) })));
}

const fontCss = (fonts: FontPayload[]) => fonts.map((f) => `@font-face{font-family:'${f.family}';font-weight:${f.weight};font-style:${f.italic ? "italic" : "normal"};${f.range ? `unicode-range:${f.range};` : ""}src:url(${f.url});}`).join("");

// ---------------------------------------------------------------------------------------------
// The program's worker
// ---------------------------------------------------------------------------------------------

interface WorkerFrame {
  svg: string;
  defs: string;
  warnings: string[];
}

class ProgramWorker {
  private readonly worker: Worker;
  private readonly url: string;
  private readonly codeLine: number;
  private seq = 0;
  private readonly pending = new Map<number, { res: (f: WorkerFrame) => void; rej: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  readonly ready: Promise<void>;
  private dead: Error | null = null;

  constructor(program: TitleProgram, env: ProgramEnv, fonts: FontPayload[], lineOffset = 0) {
    const { source, codeLine } = programWorkerSource(program.code);
    this.codeLine = codeLine + Math.max(0, lineOffset);
    this.url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    this.worker = new Worker(this.url);
    this.ready = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject((this.dead = new MotionError("the graphic did not start in time"))), 8000);
      this.worker.onerror = (ev) => {
        ev.preventDefault();
        clearTimeout(timer);
        this.dead = new MotionError(`${String(ev.message || "the program does not run").replace(/^Uncaught\s+/, "")}${this.line(ev.lineno)}`);
        reject(this.dead);
        this.fail(this.dead);
      };
      this.worker.onmessage = (e: MessageEvent) => {
        const m = e.data as { type: string; id?: number; svg?: string; defs?: string; warnings?: string[]; error?: string; line?: number };
        if (m.type === "ready") {
          clearTimeout(timer);
          if (m.error) reject((this.dead = new MotionError(`${m.error}${this.line(m.line)}`)));
          else resolve();
          return;
        }
        if (m.type === "frame" && m.id !== undefined) {
          const p = this.pending.get(m.id);
          if (!p) return;
          this.pending.delete(m.id);
          clearTimeout(p.timer);
          if (m.error) p.rej(new MotionError(`${m.error}${this.line(m.line)}`));
          else p.res({ svg: m.svg ?? "", defs: m.defs ?? "", warnings: m.warnings ?? [] });
        }
      };
    });
    this.ready.catch(() => {});
    this.worker.postMessage({ type: "init", env, fonts: fonts.map(({ family, weight, italic, url }) => ({ family, weight, italic, url })) });
  }

  private line(n: number | null | undefined): string {
    return n && n >= this.codeLine ? ` (line ${n - this.codeLine + 1})` : "";
  }

  private fail(err: Error): void {
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.rej(err);
    }
    this.pending.clear();
  }

  async frame(t: number, timeoutMs = 2000): Promise<WorkerFrame> {
    await this.ready;
    if (this.dead) throw this.dead;
    const id = ++this.seq;
    return new Promise<WorkerFrame>((res, rej) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        this.dead = new MotionError(`a frame took longer than ${(timeoutMs / 1000).toFixed(1)} s — an endless loop, or far too much drawing`);
        this.fail(this.dead);
        rej(this.dead);
        this.stop();
      }, timeoutMs);
      this.pending.set(id, { res, rej, timer });
      this.worker.postMessage({ type: "frame", id, t });
    });
  }

  stop(): void {
    this.worker.terminate();
    URL.revokeObjectURL(this.url);
  }
}

// ---------------------------------------------------------------------------------------------
// The player
// ---------------------------------------------------------------------------------------------

/** A player's media: read and measured in the page when the graphic loads. */
export interface PlayerMedia {
  /**
   * The graphic's media by name — pictures, footage, audio and .cube LUTs — each a URL (http(s), data: or blob:,
   * relative to the page) or a File / Blob. Programs draw them with $.image(name) and $.video(name), play them with
   * $.audio(name) and grade with { lut: name }; an image prop's picture is its value, or given here by the prop's
   * name. Media from another site needs CORS. A piece that does not load is a warning, not a failure.
   */
  media?: Record<string, MediaInput>;
  /** Sound under the whole graphic: URLs or media names, or tracks with their level and timing (as a render takes them). */
  audio?: Array<string | AudioTrack>;
  /** Play no sound (also the muted property). */
  mute?: boolean;
  /** How loud the player is, 0–1 (1; also the volume property). */
  volume?: number;
  /** Make the graphic as long as this piece of media (its name in `media`), when no duration is given. */
  durationFrom?: string;
}

/** What a player builds from: a build's options, with media the page reads. */
export type PlayerBuildOptions = Omit<BuildOptions, "media" | "mediaInfo"> & PlayerMedia;

export interface PlayerOptions extends PlayerBuildOptions {
  /** Where fonts/ (and dist/registry.json) live — the package on jsDelivr by default. */
  base?: string;
  fps?: number;
  /** Play again from the start at the end (true). */
  loop?: boolean;
  /** A colour drawn under the graphic; transparent by default. */
  background?: string;
  /** Called with the program's warnings (text off the frame, props that do not fit) whenever they change. */
  onWarnings?: (warnings: string[]) => void;
  /** Called with a failure (the program threw, a frame did not parse). */
  onError?: (err: Error) => void;
  /** Called on every drawn frame with its time. */
  onFrame?: (t: number) => void;
  /**
   * Run the graphic without drawing on the canvas: read its frames with markup(t) and compose them yourself
   * (several graphics layered in one picture, a frame handed to another renderer).
   */
  offscreen?: boolean;
}

/** One frame as SVG parts, for composing frames yourself. */
export interface FrameMarkup {
  /** The frame's drawing: SVG elements for a viewBox of width × height. */
  svg: string;
  /** What the drawing refers to (gradients, clips, filters). The runtime's standard shadows are not in it: see STD_DEFS. */
  defs: string;
  /** @font-face rules for the faces this frame's text uses, as data: URLs. */
  css: string;
  width: number;
  height: number;
  /** The style's accent colour. */
  accent: string;
  warnings: string[];
  /** The sound this frame asks for (play it yourself, or let a playing player play it): media, source time, level. */
  audio: AudioMark[];
}

/** How a frame is drawn by a clock of your own (draw(t, …)). */
export interface DrawOptions {
  /** The frame is one of a playback: its sound plays and footage runs along (false: a still, its sound stopped). */
  playing?: boolean;
  /** The speed that clock plays at (1): sound is played this much faster. */
  rate?: number;
}

/** Definitions every frame may refer to (the runtime's standard shadows); put them once in a composed frame. */
export const STD_DEFS = MG_STD_DEFS;

function frameDocument(p: TitleProgram, f: WorkerFrame, css: string, w: number, h: number, bg?: string): string {
  const body = p.region ? `<clipPath id="__mm_region"><rect x="${p.region.x}" y="${p.region.y}" width="${p.region.w}" height="${p.region.h}"/></clipPath>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${p.width} ${p.height}">${css ? `<style>${css}</style>` : ""}<defs>${MG_STD_DEFS}${f.defs}${body}</defs>${bg ? `<rect width="${p.width}" height="${p.height}" fill="${bg}"/>` : ""}${p.region ? `<g clip-path="url(#__mm_region)">${f.svg}</g>` : f.svg}</svg>`;
}

/** The frame drawn last, as the program made it (before any draft): what an editor hit-tests. */
export interface ShownFrame {
  /** Seconds. */
  t: number;
  svg: string;
  defs: string;
  /** The graphic's own size (the viewBox), px. */
  width: number;
  height: number;
  /** The faces its text is set in (data: URLs). */
  fonts: ReadonlyArray<{ family: string; weight: number | string; italic?: boolean; range?: string; url: string }>;
}

function decode(svg: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const img = new Image();
  return new Promise<HTMLImageElement>((res, rej) => {
    img.onload = () => res(img);
    img.onerror = () => rej(new MotionError("the frame's SVG does not parse — escape text with $.esc() and close every tag"));
    img.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}

export class MotionPlayer {
  readonly canvas: HTMLCanvasElement;
  private item: MotionItem;
  private opts: PlayerOptions;
  private built!: BuiltProgram;
  private cuts: PlacedCut[] = [];
  private worker: ProgramWorker | null = null;
  private env!: ProgramEnv;
  /** Every face the package has (fonts/faces.json), and the files the worker has loaded. */
  private all: Face[] = [];
  private loaded = new Set<string>();
  private readonly css = new Map<string, Promise<{ css: string; fonts: FontPayload[] }>>();
  private widening: Promise<void> | null = null;
  private gone = false;
  private lastT = 0;
  private raf = 0;
  private started = 0;
  private offset = 0;
  private playing = false;
  private drawing = false;
  private lastSvg = "";
  /** Counts paints: a decode that finishes after a newer paint began is thrown away. */
  private paints = 0;
  /** What was drawn last (before the draft), to draw again or hit-test without asking the program. */
  private shown: { p: TitleProgram; f: WorkerFrame; css: string; fonts: FontPayload[]; w: number; h: number; t: number } | null = null;
  private draft: PartDraft | null = null;
  /** A kept draft: shown until the first build that starts after this many builds (it then shows the move itself). */
  private draftUntil: number | null = null;
  private builds = 0;
  private warned = "";
  /** The graphic's media, read in the page; null without any. Kept across update() while what was given stays. */
  private media: BrowserMedia | null = null;
  private mediaGiven: unknown[] | null = null;
  /** Counts pauses: a frame drawn across one does not start its sound again. */
  private quiets = 0;

  private constructor(canvas: HTMLCanvasElement, item: MotionItem, opts: PlayerOptions) {
    this.canvas = canvas;
    this.item = item;
    this.opts = opts;
  }

  static async create(canvas: HTMLCanvasElement, item: MotionItem, opts: PlayerOptions = {}): Promise<MotionPlayer> {
    const p = new MotionPlayer(canvas, item, opts);
    await p.load();
    return p;
  }

  /** Seconds the graphic runs. */
  get duration(): number {
    return this.built.duration;
  }

  /** The scenes of a program made of scenes (the director's kit: D.scenes), on its time; empty for any other graphic. */
  get scenes(): PlacedCut[] {
    return this.cuts;
  }

  /** The time shown now, seconds. */
  get time(): number {
    if (!this.playing) return this.offset;
    const t = (performance.now() - this.started) / 1000;
    return this.opts.loop === false ? Math.min(t, this.duration) : t % this.duration;
  }

  get program(): TitleProgram {
    return this.built.program;
  }

  private get base(): string {
    return absoluteBase(this.opts.base ?? CDN_BASE);
  }

  private get fps(): number {
    return this.opts.fps ?? 30;
  }

  /** Whether sound is off (the mute option). Footage still moves. */
  get muted(): boolean {
    return !!this.opts.mute;
  }
  set muted(v: boolean) {
    this.opts = { ...this.opts, mute: !!v };
    if (v) this.media?.hush();
  }

  /** How loud the player is, 0–1. */
  get volume(): number {
    return this.opts.volume ?? 1;
  }
  set volume(v: number) {
    this.opts = { ...this.opts, volume: Math.max(0, Math.min(1, Number.isFinite(v) ? v : 1)) };
  }

  /** What each piece of the graphic's media is, as measured in the page (kind, size, length, sound, alpha). */
  get mediaInfo(): Record<string, import("../media.js").MediaInfo> {
    return this.media?.info() ?? {};
  }

  /**
   * The media to read: `media` by name, image props given as a picture's URL, and the soundtracks. Read again only
   * when what was given changed.
   */
  private async loadMedia(): Promise<void> {
    const given: Record<string, MediaInput> = { ...(this.opts.media ?? {}) };
    const props = this.opts.props ?? {};
    for (const [name, spec] of Object.entries(this.item.props)) {
      if (spec.type !== "image" || given[name]) continue;
      const v = props[name] ?? spec.default;
      if (typeof v === "string" && v.trim()) given[name] = v.trim();
    }
    const audio = this.opts.audio ?? [];
    // Compared piece by piece (a picture given as a data: URL may be megabytes; a File by which one it is).
    const now: unknown[] = [...Object.entries(given).flat(), "|", ...audio.flatMap((t) => (typeof t === "string" ? [t] : [t.src, JSON.stringify({ ...t, src: "" })]))];
    const before = this.mediaGiven;
    if (before && before.length === now.length && before.every((v, i) => v === now[i])) return;
    this.media?.close();
    this.media = null;
    this.mediaGiven = now;
    if (Object.keys(given).length || audio.length) this.media = await BrowserMedia.load(given, { audio });
  }

  /** The build's options: the player's, with the media by name and as measured, and a length taken from media. */
  private buildOptions(): BuildOptions {
    const { media: _media, audio: _audio, mute: _mute, volume: _volume, durationFrom, ...rest } = this.opts;
    const o: BuildOptions = { ...rest };
    if (this.media) {
      o.media = this.media.names();
      o.mediaInfo = this.media.info();
    }
    if (o.duration === undefined && durationFrom) {
      const info = this.media?.info()[durationFrom];
      if (!info) throw new MotionError(`durationFrom: no media named "${durationFrom}" (${Object.keys(this.media?.info() ?? {}).join(", ") || "none given"})`);
      if (!(info.duration > 0)) throw new MotionError(`durationFrom: "${durationFrom}" has no length (it is ${info.kind === "image" ? "a picture" : info.kind})`);
      o.duration = Math.round(info.duration * 1000) / 1000;
    }
    return o;
  }

  private warningsWith(more: readonly string[] = []): string[] {
    return [...this.built.warnings, ...(this.media?.warnings ?? []), ...more];
  }

  private async load(): Promise<void> {
    const build = ++this.builds;
    const old = this.worker;
    this.worker = null;
    old?.stop();
    await this.loadMedia();
    const bopts = this.buildOptions();
    await Promise.all([preloadGlyphs(this.item, bopts, this.base), preloadLibraries(this.item, this.base)]);
    this.built = buildProgram(this.item, bopts);
    this.env = programEnv(this.built.program, this.built.duration, this.fps, this.built.media);
    this.all = await facesAt(this.base);
    this.lastSvg = "";
    this.report(this.warningsWith());
    // The worker measures text with the faces the program declares, in latin and the scripts its
    // props need (as a render does)...
    let faces = facesFor(this.all, this.built.program.fonts.map((f) => parseFontSpec(f)), wideCodepoints(JSON.stringify(this.built.props)));
    let worker = await this.startWorker(faces);
    // A program made of scenes (the director's kit: D.scenes) says how long it is, when nobody gave a length.
    let cuts: PlacedCut[] = [];
    if (/\.scenes\s*\(/.test(this.item.code)) {
      try {
        cuts = scenesOf((await worker.frame(0)).svg);
      } catch {
        cuts = [];
      }
      const total = scenesLength(cuts);
      if (cuts.length && bopts.duration === undefined && Math.abs(total - this.built.duration) > 0.01) {
        worker.stop();
        this.built = buildProgram({ ...this.item, duration: { ...this.item.duration, default: total, max: Math.max(this.item.duration.max ?? 0, total) } }, bopts);
        this.env = programEnv(this.built.program, this.built.duration, this.fps, this.built.media);
        worker = await this.startWorker(faces);
      }
    }
    this.cuts = cuts;
    // ...and any its frames draw with: a few frames across it (one in every scene, when it has scenes) find those
    // before the first is shown.
    const have = new Set(faces.map((f) => f.file));
    const more: Face[] = [];
    const looks = cuts.length ? cuts.slice(0, 24).map((_, i) => { const solo = soloOf(cuts, i); return (solo.from + (solo.to - solo.from) * 0.8) / this.built.duration; }) : [0.1, 0.35, 0.6, 0.85];
    try {
      for (const k of looks) for (const f of this.facesOf(await worker.frame(this.built.duration * k))) if (!have.has(f.file) && have.add(f.file)) more.push(f);
    } catch {
      // A frame that fails here fails again when drawn, and is reported there.
    }
    if (more.length) {
      worker.stop();
      faces = [...faces, ...more];
      worker = await this.startWorker(faces);
    }
    if (this.gone) return worker.stop();
    this.worker = worker;
    this.loaded = have;
    // A move kept with setDraft(…, { untilRebuild }) is in the graphic now: stop drawing it on top.
    if (this.draftUntil !== null && build > this.draftUntil) {
      this.draft = null;
      this.draftUntil = null;
    }
    if (!this.opts.offscreen) await this.draw(this.offset);
  }

  private async startWorker(faces: Face[]): Promise<ProgramWorker> {
    const fonts = await payloadFor(faces, this.base, fontObjectUrl);
    const w = new ProgramWorker(this.built.program, this.env, fonts, this.built.codeOffset);
    await w.ready;
    return w;
  }

  /** The faces a frame draws with. */
  private facesOf(f: WorkerFrame): Face[] {
    const svg = f.defs + f.svg;
    return facesFor(this.all, fontWants(svg), wideCodepoints(svg));
  }

  /** The faces of a set as data: URLs and as @font-face rules; made once per set. */
  private faceSet(faces: Face[]): Promise<{ css: string; fonts: FontPayload[] }> {
    const key = faces
      .map((f) => f.file)
      .sort()
      .join("|");
    let p = this.css.get(key);
    if (!p) {
      p = payloadFor(faces, this.base, fontDataUrl).then((fonts) => ({ css: fontCss(fonts), fonts }));
      this.css.set(key, p);
      p.catch(() => this.css.delete(key));
    }
    return p;
  }

  /** The @font-face rules for a set of faces, as data: URLs; one string per set, made once. */
  private async cssOf(faces: Face[]): Promise<string> {
    return (await this.faceSet(faces)).css;
  }

  /** A frame drew with a face the worker lacks (so measured without it): restart it with that face, then redraw. */
  private widen(faces: Face[]): Promise<void> {
    if (this.widening) return this.widening;
    const program = this.built.program;
    this.widening = (async () => {
      const files = new Set(this.loaded);
      for (const f of faces) files.add(f.file);
      try {
        const next = await this.startWorker(this.all.filter((f) => files.has(f.file)));
        const old = this.worker;
        if (this.gone || !old || this.built.program !== program) return next.stop();
        this.worker = next;
        this.loaded = files;
        // Frames already on their way finish on the old worker first.
        setTimeout(() => old.stop(), 2500);
        this.lastSvg = "";
        if (!this.playing) await this.draw(this.lastT);
      } catch {
        // Keep the worker there is; its text is measured with the nearest face it has.
      }
    })().finally(() => {
      this.widening = null;
    });
    return this.widening;
  }

  private report(w: string[]): void {
    const key = w.join("\n");
    if (key === this.warned) return;
    this.warned = key;
    this.opts.onWarnings?.(w);
  }

  /**
   * Change props, style, aspect or duration; the frame redraws. The options given are merged into the ones it has;
   * with `replace` they are all of them, so what they leave out is unset (a field taken out of a spec, an undo).
   */
  async update(opts: Partial<PlayerOptions>, how: { replace?: boolean } = {}): Promise<void> {
    this.opts = how.replace ? { ...opts } : { ...this.opts, ...opts };
    try {
      await this.load();
    } catch (err) {
      // The build that was to show a kept move failed: show the frame as it was.
      if (this.draftUntil !== null) {
        this.draft = null;
        this.draftUntil = null;
        void this.redraw().catch(() => {});
      }
      throw err;
    }
  }

  /** The frame drawn last, as the program made it (no draft on it); null before the first. */
  get shownFrame(): ShownFrame | null {
    const s = this.shown;
    return s ? { t: s.t, svg: s.f.svg, defs: MG_STD_DEFS + s.f.defs, width: s.p.width, height: s.p.height, fonts: s.fonts } : null;
  }

  /** The part shown moved, if any. */
  get shownDraft(): PartDraft | null {
    return this.draft ? { ...this.draft } : null;
  }

  /**
   * Show a part moved by (dx, dy) graphic pixels on the frame now shown, without changing the graphic (null: as it
   * is). The frame is drawn again from what was drawn last, so a drag runs at the screen's rate. With
   * `untilRebuild`, the draft stays until the next build is drawn: set it as you commit the move, and the moved
   * part never jumps back while the graphic is rebuilt with it.
   */
  async setDraft(d: PartDraft | null, opts: { untilRebuild?: boolean } = {}): Promise<void> {
    const next = d && typeof d.part === "string" && d.part ? { part: d.part, dx: Number(d.dx) || 0, dy: Number(d.dy) || 0 } : null;
    if (next && opts.untilRebuild) {
      this.draft = next;
      this.draftUntil = this.builds;
      return this.redraw();
    }
    this.draft = next;
    this.draftUntil = null;
    await this.redraw();
  }

  /** Draw the last frame again (after a draft changes), without asking the program for it. */
  async redraw(): Promise<void> {
    const s = this.shown;
    if (!s || this.gone) return;
    const doc = frameDocument(s.p, this.draft ? { ...s.f, svg: draftMarkup(s.f.svg, this.draft) } : s.f, s.css, s.w, s.h, this.opts.background);
    await this.paint(doc);
  }

  /** Put a frame document on the canvas, unless a newer paint began while this one decoded. */
  private async paint(doc: string): Promise<void> {
    if (doc === this.lastSvg) return;
    const id = ++this.paints;
    const img = await decode(doc);
    if (id !== this.paints || this.gone) return;
    const ctx = this.canvas.getContext("2d")!;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);
    this.lastSvg = doc;
  }

  /** Play another item (or program) with the current options. */
  async setItem(item: MotionItem | string): Promise<void> {
    this.item = typeof item === "string" ? customItem(item) : item;
    await this.load();
  }

  /**
   * The frame at `t` seconds as SVG parts, without drawing it: its pictures filled in (drawn for `scale` device
   * pixels per canvas pixel, 1), its sound as marks in `audio`.
   */
  async markup(t: number, opts: { scale?: number } = {}): Promise<FrameMarkup> {
    if (!this.worker) throw new MotionError("the graphic is not loaded yet");
    const p = this.built.program;
    const raw = await this.worker.frame(Math.max(0, Math.min(this.duration, t)));
    const faces = this.facesOf(raw);
    if (faces.some((x) => !this.loaded.has(x.file))) void this.widen(faces);
    const f = await this.withMedia(raw, Math.max(0.1, Math.min(4, opts.scale ?? 1)), false);
    this.report(this.warningsWith(f.warnings));
    return { svg: f.svg, defs: f.defs, css: await this.cssOf(faces), width: p.width, height: p.height, accent: this.built.style.colors.accent, warnings: f.warnings, audio: f.audio };
  }

  /** A frame with its pictures filled in and its sound marks taken out (into `audio`). */
  private async withMedia(f: WorkerFrame, scale: number, playing: boolean, clock?: { t: number; rate: number }): Promise<WorkerFrame & { audio: AudioMark[] }> {
    const audio = audioMarks(f.defs);
    const defs = audio.length ? withoutAudioMarks(f.defs) : f.defs;
    if (!this.media) return { ...f, defs, audio };
    const filled = await this.media.resolve({ svg: f.svg, defs }, scale, playing, clock);
    return { ...f, svg: filled.svg, defs: filled.defs, audio };
  }

  /**
   * Draw the frame at `t` seconds. Driving the player from a clock of your own, say whether it is playing: then the
   * frame's sound plays and footage runs along (pause() stops the sound when your clock stops).
   */
  async draw(t: number, opts: DrawOptions = {}): Promise<void> {
    if (!this.worker) return;
    const p = this.built.program;
    const w = this.canvas.width || p.width;
    const h = this.canvas.height || Math.round((w * p.height) / p.width);
    const quiet = this.quiets;
    const playing = () => (opts.playing ?? this.playing) && quiet === this.quiets;
    this.lastT = t;
    try {
      const raw = await this.worker.frame(Math.max(0, Math.min(this.duration, t)));
      const faces = this.facesOf(raw);
      if (faces.some((x) => !this.loaded.has(x.file))) void this.widen(faces);
      const f = await this.withMedia(raw, w / p.width, playing(), { t, rate: opts.rate ?? 1 });
      this.report(this.warningsWith(f.warnings));
      const set = await this.faceSet(faces);
      const css = set.css;
      this.shown = { p, f, css, fonts: set.fonts, w, h, t };
      await this.paint(frameDocument(p, this.draft ? { ...f, svg: draftMarkup(f.svg, this.draft) } : f, css, w, h, this.opts.background));
      // The sound of the frame now shown (a pause while it was drawn keeps it quiet).
      this.media?.hear(f.audio, t, this.duration, this.fps, playing(), { mute: this.opts.mute, volume: this.opts.volume, rate: opts.rate ?? 1 });
      this.opts.onFrame?.(t);
    } catch (err) {
      this.pause();
      this.opts.onError?.(err as Error);
      if (!this.opts.onError) throw err;
    }
  }

  play(): void {
    if (this.playing) return;
    this.playing = true;
    this.started = performance.now() - this.offset * 1000;
    const tick = () => {
      if (!this.playing) return;
      const t = this.time;
      if (!this.drawing) {
        this.drawing = true;
        void this.draw(t).finally(() => {
          this.drawing = false;
        });
      }
      if (this.opts.loop === false && t >= this.duration) {
        this.pause();
        return;
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  /** Stop playing (and any sound: also when you drive the player with a clock of your own). */
  pause(): void {
    this.quiets++;
    this.media?.pause();
    if (!this.playing) return;
    this.offset = this.time;
    this.playing = false;
    cancelAnimationFrame(this.raf);
  }

  async seek(t: number): Promise<void> {
    this.offset = Math.max(0, Math.min(this.duration, t));
    if (this.playing) this.started = performance.now() - this.offset * 1000;
    else await this.draw(this.offset);
  }

  destroy(): void {
    this.gone = true;
    this.pause();
    this.worker?.stop();
    this.worker = null;
    this.media?.close();
    this.media = null;
  }
}

/** A player on `canvas` for `item` (an item, or program code); its first frame is drawn when this resolves. */
export function createPlayer(canvas: HTMLCanvasElement, item: MotionItem | string, opts: PlayerOptions = {}): Promise<MotionPlayer> {
  return MotionPlayer.create(canvas, typeof item === "string" ? customItem(item) : item, opts);
}
