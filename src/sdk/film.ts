/**
 * Editing a film: scenes on one timeline, the brand they share, their transitions and timing. Every scene gets a
 * stable id when the film is opened, so edits name scenes, never positions, and a scene keeps its id however the
 * list is reordered.
 *
 *   const film = editFilm(json, { library });
 *   film.setProps("hook", { question: "Still editing by hand?" });
 *   film.setTransition("turn", { kind: "push", direction: "left" });
 *   film.undo();
 *   const saved = film.serialize();
 */
import { type FilmScene, type FilmSpec, type FilmTransition, type SceneFacts, type Timeline, FILM_SCHEMA_URL, FilmSceneSchema, FilmSpecSchema, MIX_KINDS, parseFilm, resolveTimeline } from "../film.js";
import type { GraphicSpec } from "../spec.js";
import { type DocumentOptions, VolitoDocument } from "./document.js";
import { type Issue, EditError, diffOverrides, isPlainObject, mergeField, nextMotion, setDeep, setField } from "./fields.js";
import { type PatchOp, pointer } from "./patch.js";
import { checkItemUse, checkStyleName } from "./checks.js";
import { SCENE_ID, renameInStart, startTarget, uniqueId } from "./refs.js";

export type { FilmScene, FilmSpec, FilmTransition, Timeline };

/** The film's own fields an edit can set (scenes are edited with the scene operations). */
export const FILM_FIELDS = Object.keys(FilmSpecSchema.shape).filter((k) => k !== "scenes" && k !== "volito") as Array<Exclude<keyof FilmSpec, "scenes" | "volito">>;
/** A scene's fields (its id is changed with renameScene). */
export const SCENE_FIELDS = Object.keys(FilmSceneSchema.shape).filter((k) => k !== "id") as Array<Exclude<keyof FilmScene, "id">>;
const TIMING_FIELDS = ["start", "duration", "from", "rate", "track", "hold"] as const;

type Nullable<T> = { [K in keyof T]?: T[K] | null };

/** Where a scene goes in the list: a position, or beside another scene. */
export interface ScenePlace {
  index?: number;
  after?: string;
  before?: string;
}

export type FilmTiming = Nullable<Pick<FilmScene, (typeof TIMING_FIELDS)[number]>>;

/** Every edit a film takes, as data: what dispatch(), can() and batch() work with. */
export type FilmEditOp =
  | { type: "setFilm"; set: Nullable<Omit<FilmSpec, "scenes" | "volito">> }
  | ({ type: "addScene"; scene: FilmScene } & ScenePlace)
  | { type: "removeScene"; scene: string }
  | ({ type: "moveScene"; scene: string } & ScenePlace)
  | { type: "duplicateScene"; scene: string; id?: string }
  | { type: "renameScene"; scene: string; to: string }
  | { type: "setScene"; scene: string; set: Nullable<Omit<FilmScene, "id">> }
  | { type: "setItem"; scene: string; item: string; props?: Record<string, unknown> }
  | { type: "setCode"; scene: string; code: string; placement?: "overlay" | "full" }
  | { type: "setProps"; scene: string; props: Record<string, unknown>; replace?: boolean }
  | ({ type: "setTiming"; scene: string } & FilmTiming)
  | { type: "setTransition"; scene?: string; transition: FilmTransition | null }
  | { type: "setMotion"; scene: string; part: string; motion: Record<string, unknown> | null; replace?: boolean }
  | { type: "setStyle"; scene?: string; style: string | null }
  | { type: "setColors"; scene?: string; colors: Record<string, string | null>; replace?: boolean };

const STRUCTURAL = new Set(["addScene", "removeScene", "moveScene", "duplicateScene", "renameScene"]);

/** What find() matches scenes on; every field given must match. */
export interface SceneQuery {
  /** The item, by ref ("essentials/lower-third") or id ("lower-third"). */
  item?: string;
  /** The pack the scene's item comes from. */
  pack?: string;
  /** Words anywhere in the scene's props, any case. */
  text?: string;
  /** The track it plays on (0 is the picture; overlays ride on 1 unless they name one). */
  track?: number;
  /** Full-frame scenes or overlays (needs a library for items). */
  placement?: "full" | "overlay";
  /** Scenes that come in with this transition: a kind ("push") or a transitions item. */
  transition?: string;
  /** Scenes drawn by your own code (true) or by an item (false). */
  code?: boolean;
}

export interface SceneInfo {
  id: string;
  index: number;
  scene: FilmScene;
}

export interface ValidationReport {
  ok: boolean;
  errors: Issue[];
  warnings: Issue[];
}

export interface FilmOptions extends DocumentOptions<FilmSpec> {
  /** Seconds to assume for a scene whose length the library cannot tell (4). */
  defaultDuration?: number;
}

/** Open a film for editing: a film object or its JSON text. */
export function editFilm(input: FilmSpec | string | Record<string, unknown>, options: FilmOptions = {}): FilmDocument {
  return new FilmDocument(input, options);
}

export class FilmDocument extends VolitoDocument<FilmSpec, FilmEditOp> {
  private readonly defaultDuration: number;

  constructor(input: FilmSpec | string | Record<string, unknown>, options: FilmOptions = {}) {
    super(stampIds(readFilm(input)), options, "film.json");
    this.defaultDuration = options.defaultDuration && options.defaultDuration > 0 ? options.defaultDuration : 4;
  }

  // ------------------------------------------------------------------------------------------
  // Reading
  // ------------------------------------------------------------------------------------------

  /** The scenes in list order, each with its id and position. */
  scenes(): SceneInfo[] {
    return this.state.scenes.map((scene, index) => ({ id: scene.id!, index, scene }));
  }

  /** A scene by id (any case), or undefined. */
  scene(id: string): FilmScene | undefined {
    const i = this.indexOf(id);
    return i < 0 ? undefined : this.state.scenes[i];
  }

  /** A scene's position in the list, or -1. */
  indexOf(id: string): number {
    const key = String(id).toLowerCase();
    return this.state.scenes.findIndex((s) => s.id?.toLowerCase() === key);
  }

  /** The ids of the scenes that match every field of the query, in list order. */
  find(query: SceneQuery = {}): string[] {
    const tl = query.track !== undefined ? this.timeline() : null;
    return this.state.scenes
      .filter((s, i) => {
        const facts = s.item ? this.library?.item(s.item) : undefined;
        if (query.item !== undefined) {
          const want = query.item.trim();
          if (!s.item) return false;
          const refOf = (n: string) => this.library?.item(n)?.ref ?? n;
          if (s.item !== want && s.item.split("/").pop() !== want && refOf(s.item) !== refOf(want)) return false;
        }
        if (query.pack !== undefined && (facts?.pack ?? s.item?.split("/")[0]) !== query.pack) return false;
        if (query.code !== undefined && (!!(s.code ?? s.program) !== query.code)) return false;
        if (query.placement !== undefined && (facts?.placement ?? (s.item ? undefined : (s.placement ?? "overlay"))) !== query.placement) return false;
        if (query.transition !== undefined) {
          const t = s.transition;
          const name = typeof t === "string" ? t : t ? (t.item ?? t.kind ?? "fade") : undefined;
          if (name !== query.transition) return false;
        }
        if (query.text !== undefined && !textIn(s.props, query.text.toLowerCase())) return false;
        if (tl && tl.scenes[i]?.track !== query.track) return false;
        return true;
      })
      .map((s) => s.id!);
  }

  /** The scenes whose start names this one ("hook", "hook.start + 1"…). */
  referencesTo(id: string): string[] {
    const key = String(id).toLowerCase();
    return this.state.scenes.filter((s) => s.id?.toLowerCase() !== key && startTarget(s.start) === key).map((s) => s.id!);
  }

  /**
   * Where every scene sits: start, end and track in seconds, the transition into it and the film's length. Exact
   * with a library; without one, a scene with no duration of its own is taken to be `defaultDuration` long and
   * the report says so in its warnings.
   */
  timeline(): Timeline {
    return timelineOf(this.state, this.library, this.defaultDuration);
  }

  /** The film's length in seconds. */
  get duration(): number {
    return this.timeline().duration;
  }

  /**
   * Everything wrong with the film: its shape, its timeline and, with a library, items that do not exist, props
   * they do not have, aspects they are not laid out for and styles that are not built in.
   */
  validate(): ValidationReport {
    const r = checkFilm(this.state, this.library, this.defaultDuration);
    return { ok: !r.errors.length, ...r };
  }

  /** One scene as a Graphic spec of its own (the film's brand under its own, the film's aspect): to preview or render it alone. */
  sceneAsGraphic(id: string): GraphicSpec {
    const i = this.mustFind(id);
    const film = this.state, sc = film.scenes[i]!;
    const colors = { ...(film.colors ?? {}), ...(sc.colors ?? {}) };
    const out: Record<string, unknown> = { volito: 1 };
    for (const k of ["item", "program", "code", "props", "words", "offset", "beats", "motion", "mood", "seed", "speed"] as const) if (sc[k] !== undefined) out[k] = sc[k];
    if (sc.placement && !sc.item) out.placement = sc.placement;
    const style = sc.style ?? film.style;
    if (style) out.style = style;
    if (Object.keys(colors).length) out.colors = colors;
    if (film.aspect) out.aspect = film.aspect;
    if (sc.duration) out.duration = sc.duration;
    if (film.fps) out.fps = film.fps;
    return out as GraphicSpec;
  }

  // ------------------------------------------------------------------------------------------
  // Editing: the typed methods (each is one dispatch)
  // ------------------------------------------------------------------------------------------

  /** Set film fields (aspect, style, colors, transition, sound, fps, width, background, name, render…); null removes one. */
  set(fields: Nullable<Omit<FilmSpec, "scenes" | "volito">>): this {
    this.dispatch({ type: "setFilm", set: fields });
    return this;
  }

  /** Add a scene (at the end, or where `place` says); returns its id. */
  addScene(scene: FilmScene, place: ScenePlace = {}): string {
    const before = new Set(this.state.scenes.map((s) => s.id!));
    this.dispatch({ type: "addScene", scene, ...place });
    return this.state.scenes.find((s) => !before.has(s.id!))?.id ?? scene.id!;
  }

  removeScene(id: string): this {
    this.dispatch({ type: "removeScene", scene: id });
    return this;
  }

  moveScene(id: string, place: ScenePlace): this {
    this.dispatch({ type: "moveScene", scene: id, ...place });
    return this;
  }

  /** A copy of a scene right after it; returns the copy's id. */
  duplicateScene(id: string, newId?: string): string {
    const before = new Set(this.state.scenes.map((s) => s.id!));
    this.dispatch({ type: "duplicateScene", scene: id, ...(newId ? { id: newId } : {}) });
    return this.state.scenes.find((s) => !before.has(s.id!))!.id!;
  }

  /** Rename a scene; starts that name it are rewritten. */
  renameScene(id: string, to: string): this {
    this.dispatch({ type: "renameScene", scene: id, to });
    return this;
  }

  /** Set scene fields; null removes one. */
  setScene(id: string, fields: Nullable<Omit<FilmScene, "id">>): this {
    this.dispatch({ type: "setScene", scene: id, set: fields });
    return this;
  }

  /** Change the graphic a scene shows (its own code goes); `props` replaces its props when given. */
  setItem(id: string, item: string, props?: Record<string, unknown>): this {
    this.dispatch({ type: "setItem", scene: id, item, ...(props ? { props } : {}) });
    return this;
  }

  /** Draw a scene with your own `frame(t, $)` program instead of an item. */
  setCode(id: string, code: string, placement?: "overlay" | "full"): this {
    this.dispatch({ type: "setCode", scene: id, code, ...(placement ? { placement } : {}) });
    return this;
  }

  /** Merge props into a scene (null removes one); `replace` sets exactly these. */
  setProps(id: string, props: Record<string, unknown>, opts: { replace?: boolean } = {}): this {
    this.dispatch({ type: "setProps", scene: id, props, ...(opts.replace ? { replace: true } : {}) });
    return this;
  }

  /** Where and how long a scene plays: start (seconds or "hook - 0.4"), duration, from, rate, track, hold. */
  setTiming(id: string, timing: FilmTiming): this {
    this.dispatch({ type: "setTiming", scene: id, ...timing });
    return this;
  }

  /** How a scene comes in, or with no scene id (null) the film's default; null for a cut. */
  setTransition(id: string | null, transition: FilmTransition | null): this {
    this.dispatch({ type: "setTransition", ...(id ? { scene: id } : {}), transition });
    return this;
  }

  /** How one part of a scene moves ("*" for every part): merged into what it has, or null to clear it. */
  setMotion(id: string, part: string, motion: Record<string, unknown> | null, opts: { replace?: boolean } = {}): this {
    this.dispatch({ type: "setMotion", scene: id, part, motion, ...(opts.replace ? { replace: true } : {}) });
    return this;
  }

  /** The film's style, or one scene's when an id is given; null removes it. */
  setStyle(style: string | null, id?: string): this {
    this.dispatch({ type: "setStyle", style, ...(id ? { scene: id } : {}) });
    return this;
  }

  /** Colour overrides on the film's style, or one scene's: merged (null removes one), or exactly these with `replace`. */
  setColors(colors: Record<string, string | null>, id?: string, opts: { replace?: boolean } = {}): this {
    this.dispatch({ type: "setColors", colors, ...(id ? { scene: id } : {}), ...(opts.replace ? { replace: true } : {}) });
    return this;
  }

  // ------------------------------------------------------------------------------------------
  // Planning
  // ------------------------------------------------------------------------------------------

  protected structural(op: FilmEditOp): boolean {
    return STRUCTURAL.has(op.type) || (op.type === "setScene" && isPlainObject(op.set) && "id" in op.set);
  }

  protected errorsOf(doc: FilmSpec): Issue[] {
    return checkFilm(doc, this.library, this.defaultDuration ?? 4).errors;
  }

  private mustFind(id: unknown, doc: FilmSpec = this.state): number {
    if (typeof id !== "string" || !id) throw new EditError("name the scene by its id");
    const key = id.toLowerCase();
    const i = doc.scenes.findIndex((s) => s.id?.toLowerCase() === key);
    if (i < 0) throw new EditError(`no scene "${id}" (scenes: ${doc.scenes.map((s) => s.id).join(", ") || "none"})`);
    return i;
  }

  protected plan(op: FilmEditOp, doc: FilmSpec): PatchOp[] {
    const sc = (id: unknown) => {
      const i = this.mustFind(id, doc);
      return { i, base: ["scenes", String(i)], scene: doc.scenes[i]! };
    };
    switch (op.type) {
      case "setFilm": {
        if (!isPlainObject(op.set)) throw new EditError("setFilm takes { set: { field: value } }", op);
        const out: PatchOp[] = [];
        for (const [k, v] of Object.entries(op.set)) {
          if (k === "scenes") throw new EditError("scenes change with addScene, removeScene, moveScene and setScene", op);
          if (k === "volito") throw new EditError('"volito" is the format\'s version, not something to edit', op);
          if (!(FILM_FIELDS as string[]).includes(k)) throw new EditError(`unknown film field "${k}" (fields: ${FILM_FIELDS.join(", ")})`, op);
          out.push(...setField(doc, [], k, v));
        }
        return out;
      }
      case "addScene": {
        if (!isPlainObject(op.scene)) throw new EditError("addScene takes { scene: { item, props, … } }", op);
        const scene: Record<string, unknown> = { ...op.scene };
        const taken = doc.scenes.map((s) => s.id!);
        if (scene.id !== undefined) checkNewId(scene.id, taken, op);
        else scene.id = uniqueId(typeof scene.item === "string" ? scene.item.split("/").pop()! : scene.code || scene.program ? "code" : "scene", taken);
        // The id first: it reads better in the file.
        const ordered = { id: scene.id, ...scene };
        const at = placeIndex(doc, op, doc.scenes.length, (id) => this.mustFind(id, doc));
        return [{ op: "add", path: pointer("scenes", at), value: ordered }];
      }
      case "removeScene": {
        const { i, scene } = sc(op.scene);
        const refs = this.refsIn(doc, scene.id!);
        if (refs.length) throw new EditError(`"${scene.id}" places ${refs.map((r) => `"${r}"`).join(", ")} (${refs.length > 1 ? "their starts name" : "its start names"} it): change ${refs.length > 1 ? "those starts" : "that start"} first`, op);
        if (doc.scenes.length === 1) throw new EditError("a film needs at least one scene", op);
        return [{ op: "remove", path: pointer("scenes", i) }];
      }
      case "moveScene": {
        const { i, scene } = sc(op.scene);
        const without = { ...doc, scenes: doc.scenes.filter((_, j) => j !== i) };
        const to = placeIndex(without, op, without.scenes.length, (id) => {
          if (String(id).toLowerCase() === scene.id!.toLowerCase()) throw new EditError("a scene cannot be placed beside itself", op);
          return this.mustFind(id, without);
        });
        if (to === i) return [];
        return [
          { op: "remove", path: pointer("scenes", i) },
          { op: "add", path: pointer("scenes", to), value: scene },
        ];
      }
      case "duplicateScene": {
        const { i, scene } = sc(op.scene);
        const taken = doc.scenes.map((s) => s.id!);
        let id: string;
        if (op.id !== undefined) {
          checkNewId(op.id, taken, op);
          id = op.id;
        } else id = uniqueId(scene.id!, taken);
        return [{ op: "add", path: pointer("scenes", i + 1), value: { ...scene, id } }];
      }
      case "renameScene": {
        const { i, scene } = sc(op.scene);
        if (typeof op.to !== "string") throw new EditError("renameScene takes { to: \"new-id\" }", op);
        if (op.to === scene.id) return [];
        const others = doc.scenes.filter((_, j) => j !== i).map((s) => s.id!);
        checkNewId(op.to, others, op);
        const out: PatchOp[] = [{ op: "replace", path: pointer("scenes", i, "id"), value: op.to }];
        doc.scenes.forEach((s, j) => {
          if (j === i || s.start === undefined) return;
          const next = renameInStart(s.start, scene.id!, op.to);
          if (next !== s.start) out.push({ op: "replace", path: pointer("scenes", j, "start"), value: next });
        });
        return out;
      }
      case "setScene": {
        const { base } = sc(op.scene);
        if (!isPlainObject(op.set)) throw new EditError("setScene takes { set: { field: value } }", op);
        const out: PatchOp[] = [];
        for (const [k, v] of Object.entries(op.set)) {
          if (k === "id") throw new EditError("rename a scene with renameScene, so the starts that name it follow", op);
          if (!(SCENE_FIELDS as string[]).includes(k)) throw new EditError(`unknown scene field "${k}" (fields: ${SCENE_FIELDS.join(", ")})`, op);
          out.push(...setField(doc, base, k, v));
        }
        return out;
      }
      case "setItem": {
        const { base } = sc(op.scene);
        if (typeof op.item !== "string" || !op.item.trim()) throw new EditError('setItem takes { item: "pack/id" }', op);
        return [
          ...setField(doc, base, "code", null),
          ...setField(doc, base, "program", null),
          ...setField(doc, base, "placement", null),
          ...setField(doc, base, "item", op.item.trim()),
          ...(op.props !== undefined ? setField(doc, base, "props", isPlainObject(op.props) && Object.keys(op.props).length ? op.props : null) : []),
        ];
      }
      case "setCode": {
        const { base } = sc(op.scene);
        if (typeof op.code !== "string" || !op.code.trim()) throw new EditError("setCode takes { code: \"function frame(t, $) { … }\" }", op);
        return [...setField(doc, base, "item", null), ...setField(doc, base, "program", null), ...setField(doc, base, "code", op.code), ...(op.placement ? setField(doc, base, "placement", op.placement) : [])];
      }
      case "setProps": {
        const { base } = sc(op.scene);
        return mergeField(doc, base, "props", op.props, op.replace);
      }
      case "setTiming": {
        const { base } = sc(op.scene);
        const out: PatchOp[] = [];
        for (const k of TIMING_FIELDS) if (k in op) out.push(...setField(doc, base, k, (op as Record<string, unknown>)[k]));
        return out;
      }
      case "setTransition": {
        if (op.transition !== null && typeof op.transition !== "string" && !isPlainObject(op.transition)) throw new EditError(`a transition is a kind ("${MIX_KINDS.slice(1, 4).join('", "')}"…), { kind, duration, direction }, { item } or null`, op);
        return setField(doc, op.scene === undefined ? [] : sc(op.scene).base, "transition", op.transition);
      }
      case "setMotion": {
        const { base, scene } = sc(op.scene);
        if (typeof op.part !== "string" || !op.part) throw new EditError('setMotion names a part ("*" for all of them)', op);
        if (op.motion !== null && !isPlainObject(op.motion)) throw new EditError("motion is an object of settings ({ in: \"rise\", ease: \"bouncy\" }) or null", op);
        return mergeField(doc, base, "motion", { [op.part]: nextMotion(scene.motion?.[op.part], op.motion, op.replace) });
      }
      case "setStyle": {
        if (op.style !== null && (typeof op.style !== "string" || !op.style.trim())) throw new EditError('setStyle takes a built-in style name ("cobalt"), a DESIGN.md path or null', op);
        return setField(doc, op.scene === undefined ? [] : sc(op.scene).base, "style", op.style === null ? null : op.style.trim());
      }
      case "setColors": {
        return mergeField(doc, op.scene === undefined ? [] : sc(op.scene).base, "colors", op.colors as Record<string, unknown>, op.replace);
      }
      default:
        throw new EditError(`unknown edit "${(op as { type: string }).type}"`, op);
    }
  }

  private refsIn(doc: FilmSpec, id: string): string[] {
    const key = id.toLowerCase();
    return doc.scenes.filter((s) => s.id?.toLowerCase() !== key && startTarget(s.start) === key).map((s) => s.id!);
  }

  // ------------------------------------------------------------------------------------------
  // Template overrides: "scenes.<id>.<field>…" for scenes, "<field>…" for the film
  // ------------------------------------------------------------------------------------------

  protected overridePatches(doc: FilmSpec, key: string, value: unknown): PatchOp[] {
    const segs = key.split(".");
    if (!segs.every(Boolean)) throw new EditError(`override "${key}" is not a dot path`);
    if (segs[0] === "scenes") {
      if (segs.length < 3) throw new EditError(`override "${key}" names a scene and a field: "scenes.<id>.<field>"`);
      const i = doc.scenes.findIndex((s) => s.id?.toLowerCase() === segs[1]!.toLowerCase());
      if (i < 0) throw new EditError(`override "${key}": no scene "${segs[1]}" in the template (scenes: ${doc.scenes.map((s) => s.id).join(", ")})`);
      if (segs[2] === "id") throw new EditError(`override "${key}": a template's scene ids are fixed`);
      if (!(SCENE_FIELDS as string[]).includes(segs[2]!)) throw new EditError(`override "${key}": unknown scene field "${segs[2]}"`);
      return setDeep(doc, ["scenes", String(i), ...segs.slice(2)], value);
    }
    if (segs[0] === "volito") throw new EditError('override "volito": the format\'s version is fixed');
    if (!(FILM_FIELDS as string[]).includes(segs[0]!)) throw new EditError(`override "${key}": unknown film field "${segs[0]}"`);
    return setDeep(doc, segs, value);
  }

  protected override overridesOf(base: FilmSpec, doc: FilmSpec): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    const { scenes: a, ...restA } = base;
    const { scenes: b, ...restB } = doc;
    diffOverrides(restA, restB, [], out);
    b.forEach((s, i) => diffOverrides(a[i] ?? {}, s, ["scenes", s.id!], out));
    return out;
  }
}

// ---------------------------------------------------------------------------------------------
// Opening
// ---------------------------------------------------------------------------------------------

function readFilm(input: unknown): FilmSpec {
  let v = input;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch (err) {
      throw new EditError(`the film is not JSON: ${(err as Error).message}`);
    }
  }
  if (!isPlainObject(v)) throw new EditError("a film is a JSON object: { \"volito\": 1, \"scenes\": [ … ] }");
  if (!Array.isArray(v.scenes)) throw new EditError("a film has a list of scenes (an empty one to start with: \"scenes\": [])");
  v.scenes.forEach((s: unknown, i: number) => {
    if (!isPlainObject(s)) throw new EditError(`scene ${i + 1} is not an object`);
  });
  return v as unknown as FilmSpec;
}

/** Every scene with an id: the one it has, else the one the timeline already calls it (s1, s2…) when that is free. */
function stampIds(film: FilmSpec): FilmSpec {
  if (film.scenes.every((s) => typeof s.id === "string" && s.id)) return film;
  const taken = film.scenes.map((s) => s.id).filter((x): x is string => typeof x === "string" && !!x);
  const scenes = film.scenes.map((s, i) => {
    if (typeof s.id === "string" && s.id) return s;
    const id = uniqueId(`s${i + 1}`, taken);
    taken.push(id);
    return { id, ...s };
  });
  return { ...film, scenes };
}

function checkNewId(id: unknown, taken: string[], op: unknown): void {
  if (typeof id !== "string" || !SCENE_ID.test(id)) throw new EditError(`"${String(id)}" is not a scene id: letters, digits, hyphens and underscores, up to 40 characters`, op);
  if (id.toLowerCase() === "prev") throw new EditError('"prev" is not a scene id: a start uses it for the scene listed before', op);
  if (taken.some((t) => t.toLowerCase() === id.toLowerCase())) throw new EditError(`there is already a scene "${id}"`, op);
}

function placeIndex(doc: FilmSpec, place: ScenePlace, end: number, find: (id: string) => number): number {
  const given = [place.index !== undefined, place.after !== undefined, place.before !== undefined].filter(Boolean).length;
  if (given > 1) throw new EditError("give one of index, after and before");
  if (place.after !== undefined) return find(place.after) + 1;
  if (place.before !== undefined) return find(place.before);
  if (place.index !== undefined) {
    if (!Number.isInteger(place.index) || place.index < 0 || place.index > doc.scenes.length) throw new EditError(`index ${place.index} is not a place in the list (0 to ${doc.scenes.length})`);
    return place.index;
  }
  return end;
}

function textIn(v: unknown, q: string): boolean {
  if (typeof v === "string") return v.toLowerCase().includes(q);
  if (Array.isArray(v)) return v.some((x) => textIn(x, q));
  if (isPlainObject(v)) return Object.values(v).some((x) => textIn(x, q));
  return false;
}

// ---------------------------------------------------------------------------------------------
// The timeline and the checks
// ---------------------------------------------------------------------------------------------

function factsOf(film: FilmSpec, library: FilmOptions["library"], fallback: number, guess: "full" | "overlay"): { list: SceneFacts[]; guessed: Issue[]; unsure: boolean } {
  const guessed: Issue[] = [];
  let unsure = false;
  const list = film.scenes.map((s, i): SceneFacts => {
    const facts = typeof s.item === "string" ? library?.item(s.item) : undefined;
    let natural = facts?.duration.default;
    if (natural === undefined) {
      natural = typeof s.duration === "number" && s.duration > 0 ? s.duration : fallback;
      if (s.item && !(typeof s.duration === "number" && s.duration > 0)) guessed.push({ path: `scenes.${i}.duration`, message: library ? `the library has no "${s.item}": taken as ${fallback} s` : `no library to tell how long "${s.item}" runs: taken as ${fallback} s` });
    }
    let placement: "full" | "overlay" = facts?.placement ?? (s.item ? guess : (s.placement ?? "overlay"));
    if (s.item && !facts) {
      unsure = true;
      placement = guess;
      if (s.start === undefined && s.track === undefined) guessed.push({ path: `scenes.${i}`, message: `placement of "${s.item}" unknown without ${library ? "it in the library" : "a library"}: placed as a full-frame scene` });
    }
    return { id: s.id, natural, placement, start: s.start, duration: s.duration, track: s.track, from: s.from, rate: s.rate, transition: s.transition, hold: s.hold };
  });
  return { list, guessed, unsure };
}

const CYCLE = /is placed by a scene that is placed by it$/;

/**
 * The film's timeline. Without a library an item's placement is a guess (full frame), and a scene with no start
 * follows the full-frame scene before it, so a wrong guess can make a circle that is not there (an overlay placed
 * by the scene after it). Circles are then judged on the starts alone: a scene placed by a scene that is placed
 * by it, through names written in starts.
 */
export function timelineOf(film: FilmSpec, library: FilmOptions["library"], fallback = 4): Timeline {
  const { list, guessed, unsure } = factsOf(film, library, fallback, "full");
  const tl = resolveTimeline(list, film.transition);
  let errors = tl.errors;
  if (unsure) errors = [...errors.filter((e) => !CYCLE.test(e.message)), ...namedCircles(film)];
  return { ...tl, errors, warnings: [...guessed, ...tl.warnings] };
}

/** Scenes whose starts, followed name by name, come back to themselves. */
function namedCircles(film: FilmSpec): Issue[] {
  const ids = film.scenes.map((s) => s.id?.toLowerCase() ?? "");
  const next = film.scenes.map((s, i) => {
    const t = startTarget(s.start);
    if (t === null) return -1;
    if (t === "prev") return i - 1;
    return ids.indexOf(t);
  });
  const out: Issue[] = [];
  film.scenes.forEach((s, i) => {
    const seen = new Set<number>();
    let j = next[i]!;
    while (j >= 0 && !seen.has(j)) {
      if (j === i) {
        out.push({ path: `scenes.${i}.start`, message: `"${s.id}" is placed by a scene that is placed by it` });
        break;
      }
      seen.add(j);
      j = next[j]!;
    }
  });
  return out;
}

/** The errors and warnings of a film, with what a library can tell when there is one. */
export function checkFilm(film: FilmSpec, library: FilmOptions["library"], fallback = 4): { errors: Issue[]; warnings: Issue[] } {
  const parsed = parseFilm(film);
  const errors: Issue[] = [...parsed.errors];
  const warnings: Issue[] = [];
  if (!Array.isArray(film.scenes)) return { errors, warnings };
  const scenesOk = film.scenes.every((s) => isPlainObject(s));
  if (scenesOk && film.scenes.length) {
    const tl = timelineOf(film, library, fallback);
    // The format check already reports a malformed start; the timeline adds names that do not exist and circles.
    for (const e of tl.errors) if (!errors.some((x) => x.path === e.path)) errors.push(e);
    warnings.push(...tl.warnings);
  }
  if (library && scenesOk) {
    film.scenes.forEach((s, i) => {
      if (typeof s.item === "string") checkItemUse(library, s.item, s.props, film.aspect, `scenes.${i}`, errors, warnings);
      const t = s.transition;
      if (isPlainObject(t) && typeof t.item === "string" && !library.item(t.item)) errors.push({ path: `scenes.${i}.transition.item`, message: `no transition "${t.item}" in the library` });
      if (typeof s.style === "string") checkStyleName(library, s.style, `scenes.${i}.style`, warnings);
    });
    if (typeof film.style === "string") checkStyleName(library, film.style, "style", warnings);
    if (isPlainObject(film.transition) && typeof film.transition.item === "string" && !library.item(film.transition.item)) errors.push({ path: "transition.item", message: `no transition "${film.transition.item}" in the library` });
  }
  return { errors, warnings };
}

export { FILM_SCHEMA_URL };
