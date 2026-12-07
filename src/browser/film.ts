/**
 * Films in the browser: every scene of a film on one timeline, mixed by its transitions and drawn on a canvas,
 * composed the way a render composes them (the timeline, the layers at a moment and the mixes are the same
 * functions the Node renderer uses). Each scene runs in its own sandboxed worker, started as the playhead nears
 * it and stopped when it has not been needed for a while. Films play silent here; a render carries the sound.
 *
 *   import { createFilmPlayer } from "volito/browser";
 *   const player = await createFilmPlayer(canvas, film);
 *   player.play();
 */
import type { FilmScene, FilmSpec } from "../film.js";
import { type PlacedScene, type Timeline, directMarkup, isDirected, layersAt, mixMarkup, namespaceIds, resolveTimeline, sceneCanvas, sceneDirection } from "../film-timeline.js";
import { type BuildOptions, type MotionItem, type StyleInput, type StyleOverrides, MotionError, canvasFor, customItem, parseAspect } from "../pack.js";
import { normalizeWords } from "../words.js";
import { CDN_BASE, type FrameMarkup, MotionPlayer, STD_DEFS, absoluteBase, findItem, loadRegistry } from "./index.js";

/**
 * A film as the player reads it. The whole format is at volito.dev/docs/films (and `volito schema film`); volito
 * and @monarcpro/volito-sdk check it in full, the player checks what playing needs.
 */
export interface FilmDoc {
  volito: 1;
  name?: string;
  aspect?: string;
  fps?: number;
  background?: string;
  style?: string;
  colors?: Record<string, string>;
  transition?: unknown;
  scenes: Array<{ id?: string; item?: string; code?: string; program?: string; [field: string]: unknown }>;
  [field: string]: unknown;
}

export interface FilmPlayerOptions {
  /** Where fonts/ and dist/registry.json live: the package on jsDelivr by default. */
  base?: string;
  /** The film file's address: program files, DESIGN.md styles, transcripts and pictures named in it are fetched from beside it. */
  url?: string;
  /** Lay the whole film out at another aspect (each scene is laid out again, not cropped). */
  aspect?: string;
  /** Every scene in this style, over what the film says. */
  style?: StyleInput;
  /** Colour overrides over the film's and its scenes'. */
  colors?: StyleOverrides;
  /** The colour under everything: the film's background, else black. */
  background?: string;
  fps?: number;
  /** For play(): start again at the end (true). */
  loop?: boolean;
  /** Scenes started at once at most (8); the least recently drawn stop first. */
  maxScenes?: number;
  onWarnings?: (warnings: string[]) => void;
  onError?: (err: Error) => void;
  onFrame?: (t: number) => void;
}

interface Entry {
  /** Same graphic, same options → same key: a player is reused across updates. */
  key: string;
  placed: PlacedScene;
  item: MotionItem;
  options: BuildOptions;
  /** The scene in the film; null for a transitions-pack item laid over a cut. */
  scene: FilmScene | null;
}

interface Live {
  player: Promise<MotionPlayer>;
  used: number;
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const isUrlLike = (s: string) => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(s);

/** A film playing on a canvas. */
export class FilmPlayer {
  readonly canvas: HTMLCanvasElement;
  private film!: FilmSpec;
  private opts: FilmPlayerOptions;
  private tl!: Timeline;
  private entries: Entry[] = [];
  private byIndex = new Map<number, Entry>();
  private readonly live = new Map<string, Live>();
  private size = { width: 1920, height: 1080 };
  private warnings = new Map<string, string[]>();
  private warned = "";
  private gone = false;
  private drawSeq = 0;
  private lastDoc = "";
  // play() / pause() for callers without a clock of their own.
  private playing = false;
  private started = 0;
  private offset = 0;
  private raf = 0;
  private drawing = false;

  private constructor(canvas: HTMLCanvasElement, opts: FilmPlayerOptions) {
    this.canvas = canvas;
    this.opts = opts;
  }

  static async create(canvas: HTMLCanvasElement, film: FilmDoc | string | object, opts: FilmPlayerOptions = {}): Promise<FilmPlayer> {
    const p = new FilmPlayer(canvas, opts);
    await p.open(film);
    await p.draw(0);
    return p;
  }

  /** Seconds the film runs. */
  get duration(): number {
    return this.tl.duration;
  }

  /** Where every scene sits. */
  get timeline(): Timeline {
    return this.tl;
  }

  /** The film's frame size (its aspect's canvas). */
  get width(): number {
    return this.size.width;
  }
  get height(): number {
    return this.size.height;
  }

  /** The film being played. */
  get spec(): FilmDoc {
    return this.film as unknown as FilmDoc;
  }

  get time(): number {
    if (!this.playing) return this.offset;
    const t = (performance.now() - this.started) / 1000;
    return this.opts.loop === false ? Math.min(t, this.duration) : t % this.duration;
  }

  private get base(): string {
    return absoluteBase(this.opts.base ?? CDN_BASE);
  }

  /**
   * Change the film or the options. Scenes whose graphic and options did not change keep their workers, so an
   * edit to one scene restarts only that scene.
   */
  async update(next: Partial<FilmPlayerOptions> & { film?: FilmDoc | string | object } = {}): Promise<void> {
    const { film, ...opts } = next;
    this.opts = { ...this.opts, ...opts };
    await this.open(film ?? this.film);
    this.lastDoc = "";
    if (!this.playing) await this.draw(this.offset);
  }

  private async open(input: unknown): Promise<void> {
    const film = filmOf(input);
    const reg = await loadRegistry(this.base);
    const aspect = parseAspect(this.opts.aspect ?? film.aspect ?? "16:9");
    this.size = canvasFor(aspect);
    const styleOf = async (s: StyleInput): Promise<StyleInput> => (typeof s === "string" && /\.(md|markdown|txt)$/i.test(s.trim()) ? this.fetchText(s.trim(), "DESIGN.md") : s);
    const items: MotionItem[] = [];
    // The film's shared helpers go ahead of every scene program's own code, as a render gives them.
    const shared = film.shared ? `${(await this.fetchText(film.shared, "shared helpers")).trim()}\n\n` : "";
    for (const [i, sc] of film.scenes.entries()) {
      try {
        if (sc.item) items.push(findItem(reg, sc.item));
        else if (sc.code) items.push(customItem(shared + sc.code, { placement: sc.placement, duration: sc.duration, id: sc.id }));
        else if (sc.program) items.push(customItem(shared + (await this.fetchText(sc.program, "program")), { placement: sc.placement, duration: sc.duration, id: sc.id }));
        else throw new MotionError("give item, program or code");
      } catch (e) {
        throw new MotionError(`scene ${sc.id ?? i + 1}: ${(e as Error).message}`);
      }
    }
    const tl = resolveTimeline(
      // A scene the film draws in a box is a layer over the picture, whatever its item is.
      film.scenes.map((sc, i) => ({ id: sc.id, natural: items[i]!.duration.default, placement: sc.box ? "overlay" : items[i]!.placement, start: sc.start, duration: sc.duration, track: sc.track, from: sc.from, rate: sc.rate, transition: sc.transition, hold: sc.hold })),
      film.transition,
    );
    if (tl.errors.length) throw new MotionError(`the film's timeline does not work: ${tl.errors.map((e) => `${e.path}: ${e.message}`).join("; ")}`);
    const entries: Entry[] = [];
    const baseStyle = this.opts.style;
    for (const placed of tl.scenes) {
      const sc = film.scenes[placed.index]!, item = items[placed.index]!;
      const style = await styleOf(baseStyle ?? sc.style ?? film.style);
      const colors = { ...(film.colors ?? {}), ...(sc.colors ?? {}), ...(this.opts.colors ?? {}) } as StyleOverrides;
      // A scene that holds to its cut never plays its exit: its "out" moment is put past its end.
      const beats = placed.hold ? { ...(sc.beats ?? {}), out: 600 } : sc.beats;
      const options: BuildOptions = {
        props: { ...(sc.props ?? {}) },
        ...(style ? { style } : {}),
        ...(Object.keys(colors).length ? { colors } : {}),
        // A scene drawn in a box is laid out for that box: its program's canvas is the box.
        aspect: sc.box ? sceneCanvas(sc, this.size.width, this.size.height) : aspect,
        duration: placed.programDuration,
        ...(beats ? { beats } : {}),
        ...(sc.bare ? { bare: true } : {}),
        ...(sc.motion ? { motion: sc.motion as BuildOptions["motion"] } : {}),
        ...(sc.mood ? { mood: sc.mood } : {}),
        ...(sc.seed !== undefined ? { seed: sc.seed } : {}),
        ...(sc.speed ? { speed: sc.speed } : {}),
      };
      const words = sc.words === undefined ? undefined : typeof sc.words === "string" ? normalizeWords(JSON.parse(await this.fetchText(sc.words, "transcript")), sc.offset ?? 0) : normalizeWords(sc.words, sc.offset ?? 0);
      if (words?.length) options.words = words;
      const media = await this.mediaOf(item, sc.props ?? {});
      // A scene program's pictures: the film's own, then the scene's.
      if (!sc.item) for (const [name, src] of Object.entries({ ...(film.images ?? {}), ...(sc.images ?? {}) })) media[name] = await this.dataUrl(src);
      if (Object.keys(media).length) options.media = media;
      entries.push({ key: keyOf(item, options), placed, item, options, scene: sc });
    }
    // A transitions-pack item named on a scene is laid over the cut, its middle on the cut.
    for (const placed of tl.scenes) {
      const tr = placed.transition;
      if (!tr || tr.kind !== "item" || !tr.item) continue;
      let item: MotionItem;
      try {
        item = findItem(reg, tr.item);
      } catch (e) {
        throw new MotionError(`scene ${placed.id}: transition ${(e as Error).message}`);
      }
      const d = Math.max(item.duration.min ?? 0.2, Math.min(item.duration.max ?? 4, tr.duration));
      const start = Math.max(0, placed.start - d / 2);
      const over: PlacedScene = { index: -1, id: `${placed.id}-transition`, start, end: Math.min(tl.duration, start + d), track: 99, placement: "overlay", from: 0, rate: 1, programDuration: d, hold: false, transition: null, over: null };
      const style = await styleOf(baseStyle ?? film.style);
      const colors = { ...(film.colors ?? {}), ...(this.opts.colors ?? {}) } as StyleOverrides;
      const options: BuildOptions = { ...(tr.props ? { props: tr.props } : {}), ...(style ? { style } : {}), ...(Object.keys(colors).length ? { colors } : {}), aspect, duration: d };
      entries.push({ key: keyOf(item, options), placed: over, item, options, scene: null });
    }
    this.film = film;
    this.tl = tl;
    this.entries = entries;
    this.byIndex = new Map(entries.filter((e) => e.scene).map((e) => [e.placed.index, e]));
    // Players for graphics the film no longer has stop now.
    const keys = new Set(entries.map((e) => e.key));
    for (const [key, live] of this.live) {
      if (keys.has(key)) continue;
      this.live.delete(key);
      this.warnings.delete(key);
      void live.player.then((p) => p.destroy(), () => undefined);
    }
    this.report();
  }

  /** Pictures for image props, as data: URLs (an SVG drawn as an image can show nothing else); paths sit beside the film file. */
  private async mediaOf(item: MotionItem, props: Record<string, unknown>): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    for (const [name, p] of Object.entries(item.props)) {
      const v = props[name];
      if (p.type !== "image" || typeof v !== "string" || !v.trim()) continue;
      out[name] = await this.dataUrl(v.trim());
    }
    return out;
  }

  private readonly fetched = new Map<string, Promise<string>>();

  private resolve(path: string, what: string): string {
    if (isUrlLike(path)) return path;
    if (!this.opts.url) throw new MotionError(`the ${what} "${path}" is a path, and a film given as an object has no folder: give its url, or inline it`);
    return new URL(path, new URL(this.opts.url, typeof document !== "undefined" ? document.baseURI : undefined)).href;
  }

  private fetchText(path: string, what: string): Promise<string> {
    const url = this.resolve(path, what);
    let p = this.fetched.get(url);
    if (!p) {
      p = fetch(url).then(async (r) => {
        if (!r.ok) throw new MotionError(`${what} ${url}: HTTP ${r.status}`);
        return r.text();
      });
      this.fetched.set(url, p);
      p.catch(() => this.fetched.delete(url));
    }
    return p;
  }

  private dataUrl(path: string): Promise<string> {
    if (path.startsWith("data:")) return Promise.resolve(path);
    const url = this.resolve(path, "picture");
    const key = `data ${url}`;
    let p = this.fetched.get(key);
    if (!p) {
      p = fetch(url)
        .then(async (r) => {
          if (!r.ok) throw new MotionError(`picture ${url}: HTTP ${r.status}`);
          return r.blob();
        })
        .then(
          (b) =>
            new Promise<string>((res, rej) => {
              const fr = new FileReader();
              fr.onload = () => res(String(fr.result));
              fr.onerror = () => rej(fr.error);
              fr.readAsDataURL(b);
            }),
        );
      this.fetched.set(key, p);
      p.catch(() => this.fetched.delete(key));
    }
    return p;
  }

  /** The scene's player, started if it is not running. */
  private playerFor(e: Entry): Promise<MotionPlayer> {
    let live = this.live.get(e.key);
    if (!live) {
      const scratch = typeof document !== "undefined" ? document.createElement("canvas") : (null as unknown as HTMLCanvasElement);
      const player = MotionPlayer.create(scratch, e.item, {
        ...e.options,
        base: this.base,
        fps: this.opts.fps ?? this.film.fps ?? 30,
        loop: false,
        offscreen: true,
        onWarnings: (w) => {
          this.warnings.set(e.key, w.map((x) => `${e.placed.id}: ${x}`));
          this.report();
        },
      }).catch((err: unknown) => {
        this.live.delete(e.key);
        throw new MotionError(`scene ${e.placed.id}: ${(err as Error).message}`);
      });
      live = { player, used: performance.now() };
      this.live.set(e.key, live);
      this.trim(e.key);
    }
    live.used = performance.now();
    return live.player;
  }

  /** Stop the least recently drawn players past the limit (never the ones on screen now). */
  private trim(keep: string, now: Set<string> = new Set([keep])): void {
    const max = Math.max(2, this.opts.maxScenes ?? 8);
    if (this.live.size <= max) return;
    const old = [...this.live.entries()].filter(([k]) => !now.has(k)).sort((a, b) => a[1].used - b[1].used);
    for (const [key, live] of old.slice(0, this.live.size - max)) {
      this.live.delete(key);
      void live.player.then((p) => p.destroy(), () => undefined);
    }
  }

  private report(): void {
    const all = [...this.tl.warnings.map((w) => `${w.path}: ${w.message}`), ...[...this.warnings.values()].flat()];
    const key = all.join("\n");
    if (key === this.warned) return;
    this.warned = key;
    this.opts.onWarnings?.(all);
  }

  /** The film's frame at `t` as one SVG document of `width` × `height` pixels. */
  async frameSvg(T: number, width = this.size.width, height = this.size.height): Promise<string> {
    const t = Math.max(0, Math.min(this.duration, T));
    const layers = layersAt(this.tl, t);
    const extra = this.entries.filter((e) => e.scene === null && t >= e.placed.start - 1e-9 && t < e.placed.end - 1e-9);
    const jobs = [
      ...layers.map((layer) => ({ layer, entry: this.byIndex.get(layer.scene.index)! })),
      ...extra.map((entry) => ({ layer: { scene: entry.placed, t: t - entry.placed.start } as ReturnType<typeof layersAt>[number], entry })),
    ];
    const onScreen = new Set(jobs.map((j) => j.entry.key));
    const drawn: Array<{ layer: ReturnType<typeof layersAt>[number]; entry: Entry; m: FrameMarkup }> = await Promise.all(
      jobs.map(async (j) => ({ ...j, m: await (await this.playerFor(j.entry)).markup(j.layer.t) })),
    );
    this.trim("", onScreen);
    // Start the scenes coming up in the next two seconds, so they are ready when the playhead reaches them.
    for (const e of this.entries) if (e.placed.start > t && e.placed.start - t < 2 && !this.live.has(e.key)) void this.playerFor(e).catch(() => undefined);

    const { width: W, height: H } = this.size;
    let svg = "", defs = "";
    const rules = new Set<string>();
    for (const d of drawn) for (const r of d.m.css.split("}")) if (r.trim()) rules.add(`${r}}`);
    const plain = drawn.length === 1 && !drawn[0]!.layer.mix && drawn[0]!.entry.scene?.opacity === undefined && !(drawn[0]!.entry.scene && isDirected(drawn[0]!.entry.scene));
    if (plain) {
      // One scene by itself is drawn exactly as it would be alone.
      svg = drawn[0]!.m.svg;
      defs = drawn[0]!.m.defs;
    } else {
      const parts = drawn.map((d, i) => {
        const own = namespaceIds({ svg: d.m.svg, defs: d.m.defs }, `f${i}-`);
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
        if (incoming?.layer.mix) {
          const m = mixMarkup(incoming.layer.mix.transition, incoming.layer.mix.p, part.svg, incoming.svg, W, H, `fmix${incoming.layer.scene.index}`, incoming.m.accent);
          defs += incoming.defs + m.defs;
          svg += wrap(m.svg);
          incoming.used = true;
        } else svg += wrap(part.svg);
        part.used = true;
      }
    }
    const bgAsked = (this.opts.background ?? this.film.background ?? "").trim();
    const bg = HEX.test(bgAsked) ? bgAsked : "#000000";
    const css = [...rules].join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${W} ${H}">${css ? `<style>${css}</style>` : ""}<defs>${STD_DEFS}${defs}</defs><rect width="${W}" height="${H}" fill="${bg}"/>${svg}</svg>`;
  }

  /** Draw the frame at `t` seconds. */
  async draw(t: number): Promise<void> {
    if (this.gone) return;
    const seq = ++this.drawSeq;
    try {
      const doc = await this.frameSvg(t, this.canvas.width || this.size.width, this.canvas.height || this.size.height);
      // A newer draw started while this one waited: it wins.
      if (seq !== this.drawSeq || this.gone) return;
      if (doc !== this.lastDoc) {
        const img = await decode(doc);
        if (seq !== this.drawSeq || this.gone) return;
        const ctx = this.canvas.getContext("2d")!;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);
        this.lastDoc = doc;
      }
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

  pause(): void {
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

  /** Stop playback and every scene's worker. */
  destroy(): void {
    this.gone = true;
    this.pause();
    for (const live of this.live.values()) void live.player.then((p) => p.destroy(), () => undefined);
    this.live.clear();
  }
}

/** A player on `canvas` for a film (the film object, or its JSON text); its first frame is drawn when this resolves. */
export function createFilmPlayer(canvas: HTMLCanvasElement, film: FilmDoc | string | object, opts: FilmPlayerOptions = {}): Promise<FilmPlayer> {
  return FilmPlayer.create(canvas, typeof film === "string" ? JSON.parse(film) : film, opts);
}

/**
 * The film's shape, checked without the format's full schema: that lives in volito and @monarcpro/volito-sdk (validate
 * there), and would triple the player's size. What is checked here is what playing needs.
 */
function filmOf(input: unknown): FilmSpec {
  const v = typeof input === "string" ? (JSON.parse(input) as unknown) : input;
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new MotionError("a film is a JSON object with a list of scenes");
  const f = v as Record<string, unknown>;
  if (f.volito !== 1) throw new MotionError(f.volito === undefined ? 'a film needs "volito": 1 (the format\'s version)' : `this player reads films of version 1; got ${JSON.stringify(f.volito)}`);
  if (!Array.isArray(f.scenes) || !f.scenes.length) throw new MotionError("a film needs at least one scene");
  f.scenes.forEach((s: unknown, i: number) => {
    if (!s || typeof s !== "object" || Array.isArray(s)) throw new MotionError(`scene ${i + 1} is not an object`);
    const sc = s as Record<string, unknown>;
    const sources = ["item", "program", "code"].filter((k) => typeof sc[k] === "string" && sc[k]).length;
    if (sources !== 1) throw new MotionError(`scene ${String(sc.id ?? i + 1)}: give one of item, program and code`);
  });
  return v as FilmSpec;
}

/** Pictures are named by their props already, so the key leaves their data out. */
function keyOf(item: MotionItem, options: BuildOptions): string {
  const { media: _media, ...rest } = options;
  return JSON.stringify([item.ref, item.ref.startsWith("local/") ? item.code : "", rest]);
}

function decode(svg: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const img = new Image();
  return new Promise<HTMLImageElement>((res, rej) => {
    img.onload = () => res(img);
    img.onerror = () => rej(new MotionError("a film frame's SVG does not parse"));
    img.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}
