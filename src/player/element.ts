/**
 * <volito-player>: a Volito graphic or Graphic spec playing live in any web page, with optional
 * controls and aspect tabs. It wraps volito/browser's MotionPlayer (the same sandboxed engine a
 * render uses) and keeps its own clock, so it can play at any rate, inside a range, and stop with `ended`.
 *
 *   <script type="module" src="https://cdn.jsdelivr.net/npm/volito/dist/player.js"></script>
 *   <volito-player item="essentials/lower-third" props='{"name":"Ada Lovelace"}' aspects="all" controls autoplay loop></volito-player>
 *
 * It starts when it comes near the screen (loading="eager" to start at once), pauses off screen
 * and in a hidden tab, and does not autoplay for readers who prefer reduced motion.
 */
import { CDN_BASE, type AudioTrack, type MediaInput, type MotionPlayer, type PartDraft, type PlayerBuildOptions, type PlayerOptions, createPlayer, customItem, findItem, loadRegistry } from "../browser/index.js";
import { hiddenIn, hitFontName, hitFonts, inertFrame } from "./hits.js";
import { normalizeWords } from "../words.js";
import { type BuildOptions, type MotionItem, type StyleInput, type StyleOverrides, parseAspect } from "../pack.js";
import { advance, aspectSize, canvasSize, formatTime, groundOf, numberAttr, parseAspects, parseBeats, parseJsonObject, parseMotionAttr, playRange } from "./attrs.js";
import { type ResolvedState, type StateDef, type StateTrigger, initialState, parseStates, parseTriggers, reducedPlay, resolveState, triggerTarget } from "./states.js";
import { PAUSE_ICON, PLAYER_CSS, PLAY_ICON } from "./styles.js";

/**
 * A Graphic spec as the player reads it (the whole format: volito.dev/docs/specs). Its fields win over the
 * element's attributes.
 */
export interface PlayerSpec {
  volito?: 1;
  item?: string;
  code?: string;
  program?: string;
  placement?: "overlay" | "full";
  props?: Record<string, unknown>;
  style?: string;
  colors?: StyleOverrides;
  aspect?: string;
  /** Seconds, or the name of a piece of media to be as long as. */
  duration?: number | string;
  fps?: number;
  background?: string;
  words?: Array<{ w: string; s: number; e: number }> | string;
  offset?: number;
  beats?: Record<string, number>;
  motion?: Record<string, Record<string, unknown>>;
  mood?: string;
  seed?: number;
  speed?: number;
  /** The graphic's media by name: pictures, footage, audio, .cube LUTs (URLs, relative to the page; or Files). */
  media?: Record<string, MediaInput>;
  /** Pictures by name (older specs): the same as media. */
  images?: Record<string, string>;
  /** Sound under the whole graphic: URLs or media names, or tracks with their level and timing. */
  audio?: Array<string | AudioTrack>;
  /** Play no sound. */
  mute?: boolean;
  [field: string]: unknown;
}

/** A named part found at a point (partAt): its name, and the point in the graphic's own pixels. */
export interface PartHit {
  part: string;
  x: number;
  y: number;
}

/** Events a <volito-player> fires. None bubbles, like a media element's. */
export interface VolitoPlayerEventMap {
  /** The graphic loaded and drew its first frame. */
  ready: CustomEvent<{ duration: number; width: number; height: number; aspect: string }>;
  /** About ten times a second while playing, and on every seek. */
  timeupdate: CustomEvent<{ currentTime: number }>;
  play: CustomEvent<void>;
  pause: CustomEvent<void>;
  /** Playback reached the end of the range without `loop`. */
  ended: CustomEvent<void>;
  durationchange: CustomEvent<{ duration: number }>;
  /** The shown aspect changed (a tab, or the aspect attribute). */
  aspectchange: CustomEvent<{ aspect: string }>;
  /** The program's warnings changed: text off the frame, props that do not fit. */
  warnings: CustomEvent<{ warnings: string[] }>;
  /** The item could not load or a frame failed; `message` says why. */
  error: CustomEvent<{ message: string; error: unknown }>;
  /** The interactive state changed (a page event, `state = …` or a `next`). */
  statechange: CustomEvent<{ from: string | null; to: string }>;
}

// Attributes that change what is built (a reload of the program) and those that only change the UI.
const BUILD_ATTRS = ["props", "brand", "accent", "accent2", "ink", "paper", "mode", "duration", "fps", "speed", "mood", "seed", "motion", "beats", "background"];
const UI_ATTRS = ["aspects", "controls", "loop", "playback-rate", "range-start", "range-end", "poster", "posters", "ground", "resolution", "autoplay", "muted", "volume"];

const Base = (typeof HTMLElement === "undefined" ? class {} : HTMLElement) as typeof HTMLElement;

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export class VolitoPlayer extends Base {
  static get observedAttributes(): string[] {
    return ["item", "aspect", "base", "loading", "states", "state", "on", ...BUILD_ATTRS, ...UI_ATTRS];
  }

  private readonly shadow: ShadowRoot;
  private readonly el: {
    bar: HTMLElement;
    tabs: HTMLElement;
    frame: HTMLElement;
    poster: HTMLImageElement;
    canvas: HTMLCanvasElement;
    hits: HTMLElement;
    picks: HTMLElement;
    status: HTMLElement;
    controls: HTMLElement;
    play: HTMLButtonElement;
    scrub: HTMLInputElement;
    time: HTMLElement;
  };

  private mp: MotionPlayer | null = null;
  private jsSpec: PlayerSpec | null = null;
  private itemName = "";
  private starting: Promise<void> | null = null;
  /** Bumped whenever a load is abandoned (a new item, disconnecting), so a late one throws itself away. */
  private gen = 0;
  private jsProps: Record<string, unknown> | undefined;
  private jsBrand: StyleInput = undefined;
  private jsProgram: string | null = null;
  private extra: Partial<PlayerBuildOptions> = {};
  private warn: string[] = [];

  // The clock: `t` is the time shown; while playing it runs from `anchorT` at `anchorWall`.
  private t = 0;
  private dur = 0;
  private playing = false;
  private atEnd = false;
  private anchorT = 0;
  private anchorWall = 0;
  private raf = 0;
  private lastEmit = 0;
  private inflight: Promise<void> | null = null;
  private busy = false;
  /** Someone wants it playing (autoplay or play()); off screen it waits, a pause() clears it. */
  private intent = false;
  private scrubResume = false;
  private onScreen = false;
  private shownAspect = "";
  private firstAspect = "";
  private queued = { build: false, item: false };

  // Interactive states: the item's or the states attribute's stretches, and the page events that switch them.
  private itemObj: MotionItem | null = null;
  private stateNow: ResolvedState | null = null;
  private reflecting = false;
  private triggers: StateTrigger[] = [];
  private readonly bound = new Map<string, (e: Event) => void>();

  // Editing on the canvas: the parts outlined, and the frame the hit layer was built from.
  private picked: string[] = [];
  private hitFor: { svg: string; width: number; height: number } | null = null;
  private probe: CanvasRenderingContext2D | null = null;

  private io: IntersectionObserver | null = null;
  private ro: ResizeObserver | null = null;
  private resizeTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly onVisibility = () => {
    if (document.hidden) this.stopClock(false);
    else this.resume();
  };

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: "open" });
    this.shadow.innerHTML = `<style>${PLAYER_CSS}</style>
<div class="bar" part="bar" hidden><div class="tabs" part="tabs" role="tablist" aria-label="Aspect"></div></div>
<div class="stage" part="stage">
  <div class="frame" part="frame" data-ground="footage">
    <img class="poster" part="poster" alt="" decoding="async">
    <canvas class="hide" part="canvas" role="img"></canvas>
    <div class="hits" aria-hidden="true"></div>
    <div class="picks" aria-hidden="true"></div>
    <div class="status" part="status" role="status" aria-live="polite"></div>
  </div>
</div>
<div class="controls" part="controls" hidden>
  <button class="play" part="play" type="button" aria-label="Play" disabled>${PLAY_ICON}</button>
  <input class="scrub" part="scrub" type="range" min="0" max="1" step="0.01" value="0" aria-label="Time" disabled>
  <span class="time" part="time">0.00 / 0.00 s</span>
</div>`;
    const q = <T extends Element>(s: string) => this.shadow.querySelector(s) as T;
    this.el = {
      bar: q(".bar"),
      tabs: q(".tabs"),
      frame: q(".frame"),
      poster: q(".poster"),
      canvas: q("canvas"),
      hits: q(".hits"),
      picks: q(".picks"),
      status: q(".status"),
      controls: q(".controls"),
      play: q(".play"),
      scrub: q(".scrub"),
      time: q(".time"),
    };
    this.el.play.addEventListener("click", () => (this.playing ? this.pause() : void this.play()));
    this.el.scrub.addEventListener("pointerdown", () => {
      this.scrubResume = this.playing;
      this.stopClock(true);
    });
    this.el.scrub.addEventListener("input", () => void this.seek(Number(this.el.scrub.value)));
    this.el.scrub.addEventListener("change", () => {
      if (this.scrubResume) void this.play();
      this.scrubResume = false;
    });
    this.el.frame.addEventListener("click", (e) => {
      // An editor that handles the click itself (selecting a part) calls preventDefault() in a capture listener.
      if (e.defaultPrevented) return;
      if (this.hasAttribute("controls") && this.mp) this.playing ? this.pause() : void this.play();
    });
    this.el.frame.addEventListener("keydown", (e) => this.onKey(e));
    this.el.tabs.addEventListener("keydown", (e) => this.onTabKey(e));
  }

  // ------------------------------------------------------------------------------------------
  // Properties
  // ------------------------------------------------------------------------------------------

  /** The item: "pack/id" or an id. */
  get item(): string {
    return this.getAttribute("item") ?? "";
  }
  set item(v: string) {
    this.setAttribute("item", v);
  }

  /** Your own program instead of an item: `function frame(t, $) { … }` (see `volito api`). */
  get program(): string | null {
    return this.jsProgram;
  }
  set program(code: string | null) {
    this.jsProgram = code;
    this.queue("item");
  }

  /** Where fonts/ and dist/registry.json live (the base attribute): the package on jsDelivr when unset. */
  get base(): string {
    return this.getAttribute("base") ?? "";
  }
  set base(v: string) {
    if (v) this.setAttribute("base", v);
    else this.removeAttribute("base");
  }

  /**
   * A Graphic spec to play: { volito: 1, item | code, props, style, colors, aspect, duration, motion, … }. Its
   * fields win over the attributes; changing only its options keeps the graphic and rebuilds it in place.
   */
  get spec(): PlayerSpec | null {
    return this.jsSpec;
  }
  set spec(v: PlayerSpec | null) {
    const before = this.jsSpec;
    this.jsSpec = v && typeof v === "object" ? v : null;
    const same = !!before && !!this.jsSpec && before.item === this.jsSpec.item && before.code === this.jsSpec.code && before.placement === this.jsSpec.placement;
    // Another graphic starts over; the same one is rebuilt in place, laid out again if its aspect changed.
    if (!same || !this.mp) {
      this.queue("item");
      return;
    }
    const aspect = this.jsSpec?.aspect?.trim().toLowerCase();
    if (aspect && !this.hasAttribute("aspect") && aspect !== this.shownAspect) void this.showAspect(aspect);
    else this.queue("build");
  }

  /** Props as an object; setting it overrides the props attribute. */
  get props(): Record<string, unknown> | undefined {
    return this.jsProps ?? this.safe(() => parseJsonObject(this.getAttribute("props"), "props"));
  }
  set props(v: Record<string, unknown> | string | undefined) {
    // A framework may hand over the attribute's JSON text as the property.
    this.jsProps = typeof v === "string" ? this.safe(() => parseJsonObject(v, "props")) : v;
    this.queue("build");
  }

  /** A built-in style name, DESIGN.md text, or style tokens; a name also sets the brand attribute. */
  get brand(): StyleInput {
    return this.jsBrand ?? this.getAttribute("brand") ?? undefined;
  }
  set brand(v: StyleInput) {
    if (typeof v === "string" && /^[a-z0-9-]{1,64}$/i.test(v.trim())) {
      this.jsBrand = undefined;
      this.setAttribute("brand", v);
    } else {
      this.jsBrand = v;
      this.queue("build");
    }
  }

  /**
   * Anything else a build takes (words, beats, motion…), under the attributes — and media: { media: { clip: file },
   * audio: ["/music.mp3"] } (URLs relative to the page, or Files).
   */
  get options(): Partial<PlayerBuildOptions> {
    return this.extra;
  }
  set options(v: Partial<PlayerBuildOptions>) {
    this.extra = v ?? {};
    this.queue("build");
  }

  /** Whether sound is off (the muted attribute). Sound plays only after the reader has clicked or tapped the page. */
  get muted(): boolean {
    return this.hasAttribute("muted");
  }
  set muted(v: boolean) {
    this.toggleAttribute("muted", !!v);
  }

  /** How loud, 0–1 (the volume attribute; 1). */
  get volume(): number {
    const v = numberAttr(this.getAttribute("volume"));
    return v == null ? 1 : Math.max(0, Math.min(1, v));
  }
  set volume(v: number) {
    this.setAttribute("volume", String(Math.max(0, Math.min(1, Number(v)))));
  }

  /** The aspect shown: 16:9, 9:16, 1:1, 4:5 or WIDTHxHEIGHT. */
  get aspect(): string {
    return this.shownAspect || this.initialAspect();
  }
  set aspect(v: string) {
    this.setAttribute("aspect", v);
  }

  get currentTime(): number {
    return this.t;
  }
  set currentTime(v: number) {
    void this.seek(v);
  }
  get duration(): number {
    return this.dur;
  }
  get paused(): boolean {
    return !this.playing;
  }
  get ended(): boolean {
    return this.atEnd;
  }
  get ready(): boolean {
    return !!this.mp;
  }
  get loop(): boolean {
    return this.hasAttribute("loop");
  }
  set loop(v: boolean) {
    this.toggleAttribute("loop", !!v);
  }
  get playbackRate(): number {
    const r = numberAttr(this.getAttribute("playback-rate"));
    return r && r > 0 ? r : 1;
  }
  set playbackRate(v: number) {
    this.setAttribute("playback-rate", String(v));
  }
  /** The program's current warnings. */
  get warnings(): string[] {
    return this.warn;
  }
  /** The underlying volito/browser player, once ready. */
  get player(): MotionPlayer | null {
    return this.mp;
  }

  // ------------------------------------------------------------------------------------------
  // Editing on the canvas: points, parts, drafts, a selection
  // ------------------------------------------------------------------------------------------

  /** The graphic's own size in px (what part positions and drafts are measured in); null before it loads. */
  get graphicSize(): { width: number; height: number } | null {
    const p = this.mp?.program;
    return p ? { width: p.width, height: p.height } : null;
  }

  /**
   * A point on the page (clientX, clientY) in the graphic's own pixels; null before it loads, and outside the picture
   * unless `outside` (a drag that leaves the frame still has a point).
   */
  toGraphicPoint(clientX: number, clientY: number, opts: { outside?: boolean } = {}): { x: number; y: number } | null {
    const size = this.graphicSize;
    const r = this.el.canvas.getBoundingClientRect();
    if (!size || !r.width || !r.height) return null;
    const x = ((clientX - r.left) / r.width) * size.width, y = ((clientY - r.top) / r.height) * size.height;
    return opts.outside || (x >= 0 && y >= 0 && x <= size.width && y <= size.height) ? { x, y } : null;
  }

  /**
   * Whether nothing of the graphic is drawn at a point on the page: the canvas is clear there (a 3×3 patch), or the
   * point is off the picture. False when unsure: before the first frame, with a background, on a canvas the browser
   * will not read back. An overlay over your own content uses it to let a click through to what is under it.
   */
  isProvablyEmptyAt(clientX: number, clientY: number): boolean {
    const c = this.el.canvas;
    if (!this.mp || c.classList.contains("hide") || !c.width || !c.height) return false;
    const r = c.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const px = Math.floor(((clientX - r.left) / r.width) * c.width), py = Math.floor(((clientY - r.top) / r.height) * c.height);
    if (px < 0 || py < 0 || px >= c.width || py >= c.height) return true;
    try {
      // Read through a small canvas of its own, made for reading back, so the frame's canvas stays fast to draw on.
      const x0 = Math.max(0, px - 1), y0 = Math.max(0, py - 1), w = Math.min(3, c.width - x0), h = Math.min(3, c.height - y0);
      if (!this.probe) {
        const pc = this.ownerDocument.createElement("canvas");
        pc.width = pc.height = 3;
        this.probe = pc.getContext("2d", { willReadFrequently: true });
      }
      const ctx = this.probe;
      if (!ctx) return false;
      ctx.clearRect(0, 0, 3, 3);
      ctx.drawImage(c, x0, y0, w, h, 0, 0, w, h);
      const d = ctx.getImageData(0, 0, w, h).data;
      for (let i = 3; i < d.length; i += 4) if (d[i]! > 8) return false;
      return true;
    } catch {
      return false;
    }
  }

  /**
   * The named part at a point on the page (clientX, clientY), topmost first, in the frame now shown; null when no
   * part is drawn there. Parts are what an item names for its motion (the kit's M.part and M.text), the names
   * setMotion takes. A near miss within `tolerance` css px (4) counts, so a thin line or a small word is easy to hit.
   */
  partAt(clientX: number, clientY: number, opts: { tolerance?: number } = {}): PartHit | null {
    const pt = this.toGraphicPoint(clientX, clientY);
    const layer = pt ? this.hitLayer() : null;
    const root = this.shadow as ShadowRoot & { elementsFromPoint?: (x: number, y: number) => Element[] };
    if (!pt || !layer || typeof root.elementsFromPoint !== "function") return null;
    const tol = Math.max(0, Number(opts.tolerance ?? 4) || 0);
    const tries: Array<[number, number]> = [[0, 0]];
    if (tol)
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]] as const) tries.push([dx * tol, dy * tol]);
    layer.classList.add("on");
    try {
      for (const [dx, dy] of tries) {
        for (const el of root.elementsFromPoint(clientX + dx, clientY + dy)) {
          if (!layer.contains(el) || hiddenIn(el, layer)) continue;
          const g = el.closest("[data-part]");
          if (g && layer.contains(g)) return { part: g.getAttribute("data-part") ?? "", x: pt.x, y: pt.y };
        }
      }
    } finally {
      layer.classList.remove("on");
    }
    return null;
  }

  /** The parts drawn in the frame now shown, by name, outermost first. */
  partsShown(): string[] {
    const layer = this.hitLayer();
    if (!layer) return [];
    return [...new Set(Array.from(layer.querySelectorAll("[data-part]"), (g) => g.getAttribute("data-part") ?? ""))].filter(Boolean);
  }

  /** Where a part is drawn on the page now (its box in client px, a draft included), or null when it is not in the frame. */
  partRect(name: string): DOMRect | null {
    const layer = this.hitLayer();
    const size = this.graphicSize;
    if (!layer || !size) return null;
    const draft = this.mp?.shownDraft ?? null;
    const scale = this.el.canvas.getBoundingClientRect().width / size.width || 0;
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (const g of Array.from(layer.querySelectorAll("[data-part]"))) {
      if (g.getAttribute("data-part") !== name) continue;
      const box = g.getBoundingClientRect();
      if (!box.width && !box.height) continue;
      // The layer is the frame as drawn before the draft: a part moved by it (or inside one moved) is moved here too.
      let mx = 0, my = 0;
      if (draft) for (let e: Element | null = g; e && e !== layer; e = e.parentElement) if (e.getAttribute("data-part") === draft.part) { mx = draft.dx * scale; my = draft.dy * scale; break; }
      l = Math.min(l, box.left + mx);
      t = Math.min(t, box.top + my);
      r = Math.max(r, box.right + mx);
      b = Math.max(b, box.bottom + my);
    }
    return isFinite(l) ? new DOMRect(l, t, r - l, b - t) : null;
  }

  /** The parts outlined. */
  get selection(): string[] {
    return [...this.picked];
  }

  /** Outline these parts (names) on the frame, [] for none; the outlines follow the frame. Style them with ::part(selection). */
  setSelection(parts: readonly string[]): void {
    this.picked = [...new Set((parts ?? []).filter((p): p is string => typeof p === "string" && !!p))];
    this.drawSelection();
  }

  /**
   * Show a part moved by (dx, dy) graphic px on the frame now shown, without changing the graphic; null shows it as
   * it is. With `untilRebuild` the move stays until the graphic is rebuilt (set it as you commit the move). The
   * SDK's canvasPreview drives this; the frame is drawn again at once, without asking the program for it.
   */
  async setDraft(d: PartDraft | null, opts: { untilRebuild?: boolean } = {}): Promise<void> {
    if (!this.mp) return;
    await this.mp.setDraft(d, opts);
    if (this.picked.length) this.drawSelection();
  }

  /** The inert copy of the frame now shown, laid over the canvas (invisible), for finding parts; rebuilt when the frame changes. */
  private hitLayer(): HTMLElement | null {
    const f = this.mp?.shownFrame;
    if (!f) return null;
    const layer = this.el.hits;
    const was = this.hitFor;
    if (!was || was.svg !== f.svg || was.width !== f.width || was.height !== f.height) {
      // The copy's text is set in the frame's own faces (registered under private names), so words are hit where drawn.
      const families = new Set(f.fonts.map((x) => x.family.toLowerCase()));
      const svg = inertFrame(f.svg, f.defs, f.width, f.height, this.ownerDocument, (family) => (families.has(family.toLowerCase()) ? hitFontName(family) : null));
      layer.replaceChildren(...(svg ? [svg] : []));
      this.hitFor = { svg: f.svg, width: f.width, height: f.height };
      void hitFonts(f.fonts, this.ownerDocument).then((fresh) => {
        if (fresh && this.picked.length) this.drawSelection();
      });
    }
    return layer;
  }

  private drawSelection(): void {
    const box = this.el.picks;
    if (!this.picked.length || !this.mp) {
      box.replaceChildren();
      return;
    }
    const fr = this.el.frame.getBoundingClientRect();
    const out: HTMLElement[] = [];
    for (const name of this.picked) {
      const r = this.partRect(name);
      if (!r) continue;
      const d = this.ownerDocument.createElement("div");
      d.className = "pick";
      d.setAttribute("part", "selection");
      d.dataset.part = name;
      d.style.cssText = `left:${(r.left - fr.left).toFixed(1)}px;top:${(r.top - fr.top).toFixed(1)}px;width:${r.width.toFixed(1)}px;height:${r.height.toFixed(1)}px`;
      out.push(d);
    }
    box.replaceChildren(...out);
  }

  // ------------------------------------------------------------------------------------------
  // Lifecycle
  // ------------------------------------------------------------------------------------------

  connectedCallback(): void {
    this.firstAspect = this.initialAspect();
    this.shownAspect = this.firstAspect;
    this.renderUI();
    this.io = new IntersectionObserver(
      (entries) => {
        this.onScreen = entries.some((e) => e.isIntersecting);
        if (this.onScreen) {
          if (!this.starting) void this.load();
          else this.resume();
        } else this.stopClock(false);
      },
      { rootMargin: "200px 0px" },
    );
    this.io.observe(this);
    this.ro = new ResizeObserver(() => {
      if (this.resizeTimer) clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => void this.fitCanvas(), 150);
    });
    this.ro.observe(this.el.frame);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.bindTriggers();
    if (this.getAttribute("loading") === "eager") void this.load();
  }

  disconnectedCallback(): void {
    this.stopClock(false);
    this.io?.disconnect();
    this.ro?.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.unbindTriggers();
    this.mp?.destroy();
    this.mp = null;
    this.starting = null;
    this.gen++;
    this.showPoster(this.posterFor(this.shownAspect));
  }

  attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    if (old === value || !this.isConnected) return;
    if (name === "state") {
      if (!this.reflecting && value && this.mp) void this.setState(value).catch((e) => this.fail(e));
      return;
    }
    if (name === "states" || name === "on") {
      this.bindTriggers();
      if (name === "states" && this.mp) this.enterInitialState();
      return;
    }
    if (name === "item") this.queue("item");
    else if (name === "base") this.queue("item");
    else if (name === "aspect") void this.showAspect(this.initialAspect());
    else if (name === "loading") {
      if (value === "eager") void this.load();
    } else if (BUILD_ATTRS.includes(name)) this.queue("build");
    else {
      if ((name === "muted" || name === "volume") && this.mp) {
        this.mp.muted = this.muted || !!this.jsSpec?.mute;
        this.mp.volume = this.volume;
      }
      this.renderUI();
      if (name === "autoplay" && value != null && this.mp) {
        if (!reducedMotion()) void this.play();
      }
      if ((name === "range-start" || name === "range-end") && this.mp && !this.playing) void this.seek(playRange(this.dur, this.rangeStart(), this.rangeEnd()).start);
    }
  }

  // ------------------------------------------------------------------------------------------
  // Playback
  // ------------------------------------------------------------------------------------------

  /** Load the graphic now (it otherwise waits until it is near the screen). */
  load(): Promise<void> {
    if (!this.starting) this.starting = this.start(++this.gen);
    return this.starting;
  }

  /** Play from the current time (or from the start after the end); off screen it starts when shown. */
  async play(): Promise<void> {
    this.intent = true;
    await this.load();
    this.resume();
  }

  pause(): void {
    this.intent = false;
    this.stopClock(true);
  }

  /** Show the frame at `t` seconds. */
  async seek(t: number): Promise<void> {
    const range = playRange(this.dur, this.rangeStart(), this.rangeEnd());
    this.t = Math.max(0, Math.min(Number.isFinite(t) ? t : 0, Math.max(0, this.dur - 1e-3)));
    this.atEnd = false;
    if (this.t < range.start) this.t = range.start;
    if (this.playing) {
      this.anchorT = this.t;
      this.anchorWall = performance.now();
    } else await this.paint(this.t, true);
    this.updateTime();
    this.emit("timeupdate", { currentTime: this.t });
  }

  private async start(gen: number): Promise<void> {
    this.status("");
    // Nothing to play yet (a page or an editor sets it later): wait quietly; setting one starts it.
    if (!this.jsSpec && !this.jsProgram && !this.item.trim()) return;
    try {
      const item = await this.resolveItem();
      if (gen !== this.gen) return;
      this.itemName = item.name;
      this.itemObj = item;
      this.stateNow = null;
      if (this.jsSpec?.aspect && !this.hasAttribute("aspect") && !this.aspects().length) this.shownAspect = this.firstAspect = this.jsSpec.aspect.trim().toLowerCase();
      this.setSize(this.shownAspect);
      const mp = await createPlayer(this.el.canvas, item, this.playerOptions());
      if (gen !== this.gen || !this.isConnected) return mp.destroy();
      this.mp = mp;
      this.dur = mp.duration;
      this.queued.build = false;
      this.t = playRange(this.dur, this.rangeStart(), this.rangeEnd()).start;
      if (this.t > 0) await this.paint(this.t, true);
      this.showCanvas();
      this.renderUI();
      const { width, height } = this.el.canvas;
      this.emit("ready", { duration: this.dur, width, height, aspect: this.shownAspect });
      this.emit("durationchange", { duration: this.dur });
      this.bindTriggers();
      if (this.stateDefs()) {
        this.enterInitialState();
        return;
      }
      if (this.hasAttribute("autoplay") && !reducedMotion()) this.intent = true;
      this.resume();
    } catch (err) {
      if (gen === this.gen) this.fail(err);
    }
  }

  private resume(): void {
    if (!this.intent || !this.mp || !this.onScreen || document.hidden || this.playing || this.busy) return;
    const range = playRange(this.dur, this.rangeStart(), this.rangeEnd());
    if (this.atEnd || this.t >= range.end - 1e-3 || this.t < range.start) this.t = range.start;
    this.atEnd = false;
    this.playing = true;
    this.anchorT = this.t;
    this.anchorWall = performance.now();
    this.updatePlay();
    this.emit("play");
    const tick = () => {
      if (!this.playing) return;
      const now = performance.now();
      const fps = numberAttr(this.getAttribute("fps")) ?? 30;
      const r = advance(this.anchorT, (now - this.anchorWall) / 1000, this.playbackRate, playRange(this.dur, this.rangeStart(), this.rangeEnd()), this.stateNow ? this.stateNow.play === "loop" : this.loop, fps);
      if (r.t < this.t) {
        this.anchorT = r.t;
        this.anchorWall = now;
      }
      this.t = r.t;
      void this.paint(r.t, false);
      this.updateTime();
      if (now - this.lastEmit >= 100) {
        this.lastEmit = now;
        this.emit("timeupdate", { currentTime: r.t });
      }
      if (r.ended) {
        const next = this.stateNow?.next;
        if (next) {
          this.playing = false;
          cancelAnimationFrame(this.raf);
          this.mp?.pause();
          void this.setState(next).catch((e) => this.fail(e));
          return;
        }
        this.intent = false;
        this.stopClock(true);
        this.atEnd = true;
        this.emit("ended");
        return;
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  /** Stop the clock; `announce` fires pause (a pause by someone, not the page going off screen). */
  private stopClock(announce: boolean): void {
    if (!this.playing) return;
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.mp?.pause();
    this.updatePlay();
    if (announce) this.emit("pause");
  }

  /** Draw a frame unless one is still drawing (while playing) — `wait` draws after it instead. */
  private async paint(t: number, wait: boolean): Promise<void> {
    if (!this.mp) return;
    if (this.inflight) {
      if (!wait) return;
      await this.inflight;
    }
    if (this.busy && !wait) return;
    const p = this.mp.draw(t, { playing: this.playing && !wait, rate: this.playbackRate }).finally(() => {
      if (this.inflight === p) this.inflight = null;
    });
    this.inflight = p;
    await p;
  }

  // ------------------------------------------------------------------------------------------
  // Changes after load
  // ------------------------------------------------------------------------------------------

  private queue(kind: "build" | "item"): void {
    if (!this.mp) {
      // Still loading: a new item or base starts over; other changes are read when the build starts,
      // and one that lands mid-load is applied once it is ready.
      if (kind === "item" && this.starting) {
        this.starting = null;
        this.gen++;
        if (this.onScreen || this.getAttribute("loading") === "eager") void this.load();
      } else if (this.starting) this.queued.build = true;
      return;
    }
    this.queued[kind] = true;
    queueMicrotask(() => void this.flush());
  }

  private async flush(): Promise<void> {
    if (!this.mp || this.busy) return;
    const { item, build } = this.queued;
    this.queued = { build: false, item: false };
    if (item) {
      // A new item starts over: a fresh player, from its start, with its own duration.
      const wanted = this.playing || this.intent;
      this.stopClock(false);
      this.mp.destroy();
      this.mp = null;
      this.starting = null;
      this.intent = wanted;
      this.renderUI();
      this.showPoster(this.posterFor(this.shownAspect));
      await this.load();
    } else if (build) await this.reload(false);
  }

  /** Rebuild the program with the current options, keeping the time shown; `resize` for a new aspect. */
  private async reload(resize: boolean): Promise<void> {
    if (!this.mp) return;
    this.busy = true;
    try {
      if (this.inflight) await this.inflight;
      await this.mp.seek(this.t);
      if (resize) this.setSize(this.shownAspect);
      // All the options, not changes: a field taken out of the spec (an undo) is unset in the player too.
      await this.mp.update(this.playerOptions(), { replace: true });
      if (this.mp.duration !== this.dur) {
        this.dur = this.mp.duration;
        this.t = Math.min(this.t, this.dur);
        this.emit("durationchange", { duration: this.dur });
      }
      this.status("");
    } catch (err) {
      this.fail(err);
    } finally {
      this.busy = false;
    }
    this.renderUI();
    this.resume();
    if (this.queued.build || this.queued.item) queueMicrotask(() => void this.flush());
  }

  private async showAspect(a: string): Promise<void> {
    try {
      parseAspect(a);
    } catch (err) {
      return this.fail(err);
    }
    if (a === this.shownAspect) return;
    this.shownAspect = a;
    const poster = this.posterFor(a);
    if (poster) this.showPoster(poster);
    this.renderUI();
    if (this.mp) {
      this.stopClock(false);
      await this.reload(true);
      this.showCanvas();
    }
    this.emit("aspectchange", { aspect: a });
  }

  /** Match the canvas to the frame's size on screen; a big change redraws at the new size. */
  private async fitCanvas(): Promise<void> {
    if (!this.mp || this.busy) return;
    const want = this.sizeFor(this.shownAspect);
    const { width, height } = this.el.canvas;
    if (Math.abs(want.width - width) / width < 0.12 && Math.abs(want.height - height) / height < 0.12) return;
    if (this.inflight) await this.inflight;
    this.el.canvas.width = want.width;
    this.el.canvas.height = want.height;
    if (!this.playing) await this.paint(this.t, true);
  }

  // ------------------------------------------------------------------------------------------
  // Building blocks
  // ------------------------------------------------------------------------------------------

  private initialAspect(): string {
    const a = (this.getAttribute("aspect") ?? "").trim().toLowerCase();
    if (a) return a;
    const own = this.jsSpec?.aspect;
    return this.aspects()[0] ?? own?.trim().toLowerCase() ?? "16:9";
  }

  private aspects(): string[] {
    return this.safe(() => parseAspects(this.getAttribute("aspects"))) ?? [];
  }

  private rangeStart(): number | undefined {
    return this.stateNow ? this.stateNow.start : numberAttr(this.getAttribute("range-start"));
  }

  private rangeEnd(): number | undefined {
    return this.stateNow ? Math.max(this.stateNow.end, this.stateNow.start + 1e-3) : numberAttr(this.getAttribute("range-end"));
  }

  // ------------------------------------------------------------------------------------------
  // Interactive states
  // ------------------------------------------------------------------------------------------

  /** The current interactive state, or "" when the graphic has none. Setting it switches state. */
  get state(): string {
    return this.stateNow?.name ?? "";
  }
  set state(v: string) {
    void this.setState(v).catch((e) => this.fail(e));
  }

  /** The states this graphic has: the states attribute, else the item's own. */
  stateDefs(): Record<string, StateDef> | undefined {
    const attr = this.getAttribute("states");
    return attr ? parseStates(attr) : parseStates((this.itemObj as { states?: unknown } | null)?.states, `${this.itemObj?.ref ?? "item"} states`);
  }

  /** Switch to a state: play its stretch once, loop it, or hold its first frame. */
  async setState(name: string): Promise<void> {
    await this.load();
    const defs = this.stateDefs();
    if (!defs) throw new Error("this graphic has no states — set a states attribute, or use an item that declares them");
    const s = resolveState(name, defs, this.dur, this.beatTimes());
    const from = this.stateNow?.name ?? null;
    this.stateNow = s;
    this.reflecting = true;
    this.setAttribute("state", name);
    this.reflecting = false;
    this.atEnd = false;
    if (from !== name) this.emit("statechange", { from, to: name });
    if (s.play === "hold" || reducedMotion()) {
      const r = reducedMotion() ? reducedPlay(s) : { show: s.start, thenNext: false };
      this.intent = false;
      this.stopClock(false);
      this.t = r.show;
      await this.paint(this.t, true);
      this.updateTime();
      if (r.thenNext && s.next) await this.setState(s.next);
      return;
    }
    this.intent = true;
    this.t = s.start;
    if (this.playing) {
      this.anchorT = s.start;
      this.anchorWall = performance.now();
    } else this.resume();
  }

  private enterInitialState(): void {
    const defs = this.safe(() => this.stateDefs());
    if (!defs) {
      this.stateNow = null;
      return;
    }
    void this.setState(initialState(defs, this.getAttribute("state"))).catch((e) => this.fail(e));
  }

  /** Beat times for state stretches: the item's beats, moved by the beats attribute. */
  private beatTimes(): Record<string, number> {
    const own = ((this.itemObj as { beats?: Record<string, number> } | null)?.beats ?? {}) as Record<string, number>;
    return { ...own, ...(this.safe(() => parseBeats(this.getAttribute("beats"))) ?? {}) };
  }

  /** Listen for the page events in the on attribute (else the item's "on") and switch state on them. */
  private bindTriggers(): void {
    this.unbindTriggers();
    const defs = this.safe(() => this.stateDefs());
    if (!defs) return;
    const spec = this.getAttribute("on") ?? (this.itemObj as { on?: string } | null)?.on;
    let triggers: StateTrigger[] = [];
    try {
      triggers = parseTriggers(spec, defs);
    } catch (e) {
      this.fail(e);
      return;
    }
    this.triggers = triggers;
    for (const ev of new Set(triggers.map((t) => t.event))) {
      const fn = () => {
        const to = triggerTarget(this.triggers, ev, this.stateNow?.name ?? null);
        if (to && to !== this.stateNow?.name) void this.setState(to).catch((e) => this.fail(e));
      };
      this.addEventListener(ev, fn);
      this.bound.set(ev, fn);
    }
  }

  private unbindTriggers(): void {
    for (const [ev, fn] of this.bound) this.removeEventListener(ev, fn);
    this.bound.clear();
    this.triggers = [];
  }

  /** Where fonts/ and dist/registry.json are fetched from, as a full URL. */
  private assetBase(): string {
    const b = this.getAttribute("base");
    return b ? new URL(b, document.baseURI).href : CDN_BASE;
  }

  private async resolveItem(): Promise<MotionItem> {
    const spec = this.jsSpec;
    if (spec) {
      if (typeof spec.code === "string" && spec.code.trim()) return customItem(spec.code, { placement: spec.placement, duration: typeof spec.duration === "number" ? spec.duration : undefined });
      if (typeof spec.item === "string" && spec.item.trim()) return findItem(await loadRegistry(this.assetBase()), spec.item.trim());
      throw new Error(spec.program ? "the player cannot read a program file: put the program in the spec's code" : "the spec names no item and no code");
    }
    if (this.jsProgram) return customItem(this.jsProgram);
    const name = this.item.trim();
    if (!name) throw new Error('set item="pack/id" (or the program property) to choose a graphic');
    return findItem(await loadRegistry(this.assetBase()), name);
  }

  private buildOptions(): PlayerBuildOptions {
    const colors: StyleOverrides = {};
    for (const k of ["accent", "accent2", "ink", "paper"] as const) {
      const v = this.getAttribute(k);
      if (v) colors[k] = v;
    }
    const mode = this.getAttribute("mode");
    if (mode === "dark" || mode === "light") colors.mode = mode;
    const o: PlayerBuildOptions = { ...this.extra };
    const props = this.jsProps ?? parseJsonObject(this.getAttribute("props"), "props");
    if (props) o.props = props;
    const brand = this.brand;
    if (brand) o.style = brand;
    if (Object.keys(colors).length) o.colors = { ...(this.extra.colors ?? {}), ...colors };
    o.aspect = parseAspect(this.shownAspect || this.initialAspect());
    const duration = numberAttr(this.getAttribute("duration"));
    if (duration) o.duration = duration;
    const motion = parseMotionAttr(this.getAttribute("motion"));
    if (motion) o.motion = motion;
    const mood = this.getAttribute("mood");
    if (mood) o.mood = mood;
    const seed = numberAttr(this.getAttribute("seed"));
    if (seed != null) o.seed = seed;
    const speed = numberAttr(this.getAttribute("speed"));
    if (speed) o.speed = speed;
    const beats = parseBeats(this.getAttribute("beats"));
    if (beats) o.beats = { ...(this.extra.beats ?? {}), ...beats };
    const s = this.jsSpec;
    if (s) {
      if (s.props) o.props = s.props;
      if (s.style) o.style = s.style;
      if (s.colors) o.colors = { ...(o.colors ?? {}), ...(s.colors as StyleOverrides) };
      if (typeof s.duration === "number" && s.duration > 0) o.duration = s.duration;
      else if (typeof s.duration === "string" && s.duration.trim()) {
        delete o.duration;
        o.durationFrom = s.duration.trim();
      }
      if (s.images || s.media) o.media = { ...(o.media ?? {}), ...(s.images ?? {}), ...(s.media ?? {}) };
      if (Array.isArray(s.audio)) o.audio = s.audio;
      if (s.beats) o.beats = { ...(o.beats ?? {}), ...s.beats };
      if (s.motion) o.motion = s.motion as BuildOptions["motion"];
      if (s.mood) o.mood = s.mood;
      if (s.seed !== undefined) o.seed = s.seed;
      if (s.speed) o.speed = s.speed;
      if (Array.isArray(s.words)) o.words = normalizeWords(s.words, s.offset ?? 0);
    }
    return o;
  }

  private playerOptions(): PlayerOptions {
    return {
      ...this.buildOptions(),
      base: this.assetBase(),
      fps: this.jsSpec?.fps ?? numberAttr(this.getAttribute("fps")) ?? 30,
      background: (this.jsSpec?.background && this.jsSpec.background !== "transparent" ? this.jsSpec.background : undefined) ?? this.getAttribute("background") ?? undefined,
      mute: this.muted || !!this.jsSpec?.mute || !!this.extra.mute,
      volume: this.volume,
      onWarnings: (w) => {
        this.warn = w;
        this.emit("warnings", { warnings: w });
      },
      onError: (err) => this.fail(err),
      // Outlined parts follow the frame.
      onFrame: () => {
        if (this.picked.length) this.drawSelection();
      },
    };
  }

  private sizeFor(a: string): { width: number; height: number } {
    const { width, height } = aspectSize(a);
    this.el.frame.style.setProperty("--ar", String(width / height));
    const css = this.el.frame.getBoundingClientRect().width || this.getBoundingClientRect().width || 960;
    const cap = numberAttr(this.getAttribute("resolution")) ?? 1920;
    return canvasSize(a, css, Math.min(window.devicePixelRatio || 1, 2), cap);
  }

  private setSize(a: string): void {
    const s = this.sizeFor(a);
    this.el.canvas.width = s.width;
    this.el.canvas.height = s.height;
  }

  /** The live canvas on top; the poster (a still with the graphic baked in) out of the way. */
  private showCanvas(): void {
    this.el.canvas.classList.remove("hide");
    this.el.poster.classList.add("hide");
    this.el.canvas.setAttribute("aria-label", `${this.itemName || "Graphic"} at ${this.shownAspect}`);
  }

  /** The still for this aspect, if there is one, in place of the canvas until a frame is drawn. */
  private showPoster(src: string | null): void {
    if (src) {
      if (this.el.poster.getAttribute("src") !== src) this.el.poster.src = src;
      this.el.poster.alt = this.itemName || this.item;
      this.el.poster.classList.remove("hide");
      this.el.canvas.classList.add("hide");
    } else {
      this.el.poster.removeAttribute("src");
      this.el.poster.classList.add("hide");
    }
  }

  private posterFor(a: string): string | null {
    const map = this.safe(() => parseJsonObject(this.getAttribute("posters"), "posters"));
    const p = map?.[a];
    if (typeof p === "string") return p;
    return a === this.firstAspect ? this.getAttribute("poster") : null;
  }

  private renderUI(): void {
    const { width, height } = this.safe(() => aspectSize(this.shownAspect || this.initialAspect())) ?? { width: 16, height: 9 };
    this.el.frame.style.setProperty("--ar", String(width / height));
    const ground = groundOf(this.getAttribute("ground"));
    this.el.frame.dataset.ground = ground.kind;
    this.el.frame.style.background = ground.kind === "color" ? ground.color! : "";
    if (!this.mp && this.el.canvas.classList.contains("hide")) this.showPoster(this.posterFor(this.shownAspect || this.initialAspect()));

    const aspects = this.aspects();
    this.el.bar.hidden = aspects.length < 2;
    const now = this.shownAspect || this.initialAspect();
    if (this.el.tabs.dataset.list !== aspects.join(",") || this.el.tabs.dataset.now !== now) {
      this.el.tabs.dataset.list = aspects.join(",");
      this.el.tabs.dataset.now = now;
      this.el.tabs.innerHTML = aspects
        .map((a) => {
          const s = aspectSize(a);
          const on = a === now;
          return `<button class="tab" part="tab" type="button" role="tab" data-aspect="${a}" aria-selected="${on}" tabindex="${on ? 0 : -1}"><i class="shape" style="aspect-ratio:${s.width}/${s.height}" aria-hidden="true"></i>${a}</button>`;
        })
        .join("");
      for (const b of this.el.tabs.querySelectorAll<HTMLButtonElement>(".tab")) b.addEventListener("click", () => this.chooseTab(b.dataset.aspect!));
    }

    const controls = this.hasAttribute("controls");
    this.el.controls.hidden = !controls;
    this.el.frame.classList.toggle("clickable", controls);
    this.el.frame.tabIndex = controls ? 0 : -1;
    const ready = !!this.mp;
    this.el.play.disabled = !ready;
    this.el.scrub.disabled = !ready;
    this.el.scrub.max = String(this.dur || 1);
    this.updatePlay();
    this.updateTime();
  }

  private chooseTab(a: string): void {
    if (a === this.shownAspect) return;
    this.setAttribute("aspect", a);
  }

  private onTabKey(e: KeyboardEvent): void {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const list = this.aspects();
    const i = list.indexOf(this.shownAspect);
    const next = list[(i + d + list.length) % list.length];
    if (!next) return;
    this.chooseTab(next);
    requestAnimationFrame(() => this.el.tabs.querySelector<HTMLButtonElement>(`[data-aspect="${next}"]`)?.focus());
  }

  private onKey(e: KeyboardEvent): void {
    if (!this.mp || !this.hasAttribute("controls")) return;
    const step = e.shiftKey ? 1 : 1 / (numberAttr(this.getAttribute("fps")) ?? 30);
    if (e.key === " " || e.key === "k") {
      e.preventDefault();
      this.playing ? this.pause() : void this.play();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      this.pause();
      void this.seek(this.t + (e.key === "ArrowRight" ? step : -step));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      this.pause();
      const r = playRange(this.dur, this.rangeStart(), this.rangeEnd());
      void this.seek(e.key === "Home" ? r.start : r.end - 1e-3);
    }
  }

  private updatePlay(): void {
    this.el.play.innerHTML = this.playing ? PAUSE_ICON : PLAY_ICON;
    this.el.play.setAttribute("aria-label", this.playing ? "Pause" : "Play");
  }

  private updateTime(): void {
    const t = Math.min(this.t, this.dur);
    this.el.time.textContent = formatTime(t, this.dur);
    this.el.scrub.value = String(t);
    this.el.scrub.style.setProperty("--p", `${this.dur ? (t / this.dur) * 100 : 0}%`);
    this.el.scrub.setAttribute("aria-valuetext", `${t.toFixed(2)} of ${this.dur.toFixed(2)} seconds`);
  }

  private status(text: string): void {
    this.el.status.textContent = text;
  }

  private fail(err: unknown): void {
    const message = err instanceof Error ? err.message : String(err);
    this.stopClock(true);
    this.intent = false;
    this.status(message);
    const poster = this.posterFor(this.shownAspect);
    if (poster) this.showPoster(poster);
    this.emit("error", { message, error: err });
  }

  private safe<T>(fn: () => T): T | undefined {
    try {
      return fn();
    } catch (err) {
      this.status(err instanceof Error ? err.message : String(err));
      return undefined;
    }
  }

  private emit(type: keyof VolitoPlayerEventMap, detail?: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }
}

/** Register the element (done on import as <volito-player>); call with another tag to use your own. */
export function defineVolitoPlayer(tag = "volito-player"): void {
  if (typeof customElements === "undefined" || customElements.get(tag)) return;
  customElements.define(tag, tag === "volito-player" ? VolitoPlayer : class extends VolitoPlayer {});
}
