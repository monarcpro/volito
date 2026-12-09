/**
 * Editing one Graphic spec: the item (or your own program), its props, brand, shape, timing and motion, and
 * the media it uses (footage, pictures, audio, LUTs by name) with the soundtracks under it.
 *
 *   const g = editGraphic({ volito: 1, item: "essentials/lower-third", props: { name: "Priya Sharma" } });
 *   g.setProps({ role: "Product designer" }).setStyle("cobalt").set({ aspect: "9:16" });
 *   g.setMedia({ talk: "talk.mp4" }).setAudio([{ src: "music.mp3", volume: 0.5, fadeOut: 2 }]);
 */
import { type GraphicSpec, GraphicSpecSchema, SPEC_SCHEMA_URL, parseSpec } from "../spec.js";

/** A soundtrack as a spec holds it: a file, URL or media name, or the track with its level and timing. */
export type SpecAudioTrack = NonNullable<GraphicSpec["audio"]>[number];
import { kindOf } from "../media.js";
import { checkItemUse, checkStyleName } from "./checks.js";
import { type DocumentOptions, type ValidationReport, VolitoDocument } from "./document.js";
import { type Issue, EditError, isPlainObject, mergeField, nextMotion, setDeep, setField } from "./fields.js";
import type { ItemFacts, PropFacts } from "./library.js";
import { type PatchOp, parsePointer } from "./patch.js";

export type { GraphicSpec };

/** What a spec draws: a library item (with its facts when the document has the library), its own code, a program file, or nothing yet. */
export type GraphicSource =
  | { kind: "item"; item: string; facts?: ItemFacts }
  | { kind: "code"; code: string; placement?: "overlay" | "full" }
  | { kind: "program"; program: string }
  | { kind: "none" };

/** One prop as an inspector shows it: its value now (the default when unset) and, with the library, what it takes. */
export interface PropView extends Partial<PropFacts> {
  name: string;
  value: unknown;
  /** The spec sets it (otherwise the value is the item's default). */
  set: boolean;
  /** The item has it; absent when the document has no library to ask. */
  known?: boolean;
}

/** One part whose motion can be set: what it is, and the motion the spec gives it. */
export interface PartView {
  name: string;
  description?: string;
  /** The spec's motion for this part alone (not "*"). */
  motion?: Readonly<Record<string, unknown>>;
  /** The item (or your code) has it; false for motion the spec gives a part that is not there; absent when unknown. */
  known?: boolean;
}

/** One piece of the spec's media. */
export interface MediaView {
  name: string;
  src: string;
  kind: "image" | "video" | "audio" | "lut" | "unknown";
}

/** The part names a program gives its motion kit (const M = motion($, t); M.part("name", …), M.text("name", …)), in order. */
export function partsInCode(code: string): string[] {
  const kits = new Set<string>();
  const decl = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:\$\.)?motion\s*\(/g;
  let d: RegExpExecArray | null;
  while ((d = decl.exec(code))) kits.add(d[1]!);
  if (!kits.size) kits.add("M");
  const names = [...kits].map((k) => k.replace(/\$/g, "\\$")).join("|");
  const re = new RegExp(`(?:^|[^\\w$.])(?:${names})\\.(?:part|text|progress)\\(\\s*(["'])([^"'\\\\\\n]{1,80})\\1`, "g");
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(code))) if (!out.includes(m[2]!)) out.push(m[2]!);
  return out;
}

/** The spec's fields an edit can set. */
export const GRAPHIC_FIELDS = Object.keys(GraphicSpecSchema.shape).filter((k) => k !== "volito") as Array<Exclude<keyof GraphicSpec, "volito">>;

type Nullable<T> = { [K in keyof T]?: T[K] | null };

export type GraphicEditOp =
  | { type: "setGraphic"; set: Nullable<Omit<GraphicSpec, "volito">> }
  | { type: "setItem"; item: string; props?: Record<string, unknown> }
  | { type: "setCode"; code: string; placement?: "overlay" | "full" }
  | { type: "setProps"; props: Record<string, unknown>; replace?: boolean }
  | { type: "setMotion"; part: string; motion: Record<string, unknown> | null; replace?: boolean }
  | { type: "setStyle"; style: string | null }
  | { type: "setColors"; colors: Record<string, string | null>; replace?: boolean }
  | { type: "setMedia"; media: Record<string, string | null>; replace?: boolean }
  | { type: "setAudio"; audio: SpecAudioTrack[] | null };

const SOURCES = ["item", "program", "code"] as const;

/** Open a Graphic spec for editing: a spec object or its JSON text. */
export function editGraphic(input: GraphicSpec | string | Record<string, unknown>, options: DocumentOptions<GraphicSpec> = {}): GraphicDocument {
  return new GraphicDocument(input, options);
}

export class GraphicDocument extends VolitoDocument<GraphicSpec, GraphicEditOp> {
  constructor(input: GraphicSpec | string | Record<string, unknown>, options: DocumentOptions<GraphicSpec> = {}) {
    super(readSpec(input), options, "graphic.json");
  }

  /** Everything wrong with the spec: its shape and, with a library, the item, its props, aspect and style. */
  validate(): ValidationReport {
    const r = checkGraphic(this.state, this.library);
    return { ok: !r.errors.length, ...r };
  }

  // ------------------------------------------------------------------------------------------
  // Reading
  // ------------------------------------------------------------------------------------------

  /** A value in the spec by JSON Pointer ("/props/name"), dot path ("props.name") or segments; undefined when there is none. */
  get(path: string | ReadonlyArray<string | number>): unknown {
    const segs = Array.isArray(path) ? path.map(String) : typeof path === "string" && (path === "" || path.startsWith("/")) ? parsePointer(path) : String(path).split(".").filter(Boolean);
    let cur: unknown = this.state;
    for (const k of segs) {
      if (Array.isArray(cur)) cur = /^(0|[1-9]\d*)$/.test(k) ? cur[Number(k)] : undefined;
      else if (isPlainObject(cur)) cur = Object.prototype.hasOwnProperty.call(cur, k) ? cur[k] : undefined;
      else return undefined;
      if (cur === undefined) return undefined;
    }
    return cur;
  }

  /** What the spec draws: the item (and its library facts), its own code, a program file, or nothing yet. */
  get source(): GraphicSource {
    const d = this.state;
    if (typeof d.item === "string" && d.item) {
      const facts = this.library?.item(d.item);
      return { kind: "item", item: d.item, ...(facts ? { facts } : {}) };
    }
    if (typeof d.code === "string" && d.code) return { kind: "code", code: d.code, ...(d.placement ? { placement: d.placement } : {}) };
    if (typeof d.program === "string" && d.program) return { kind: "program", program: d.program };
    return { kind: "none" };
  }

  /** The props as an inspector lists them: the item's own (with the library, in its order, defaults filled in), then any other the spec sets. */
  props(): PropView[] {
    const given = isPlainObject(this.state.props) ? this.state.props : {};
    const src = this.source;
    const facts = src.kind === "item" ? src.facts : undefined;
    const out: PropView[] = [];
    if (facts)
      for (const [name, f] of Object.entries(facts.props)) {
        const set = Object.prototype.hasOwnProperty.call(given, name);
        out.push({ ...f, name, value: set ? given[name] : f.default, set, known: true });
      }
    for (const [name, value] of Object.entries(given)) {
      if (facts && Object.prototype.hasOwnProperty.call(facts.props, name)) continue;
      out.push({ name, value, set: true, ...(facts ? { known: false } : {}) });
    }
    return out;
  }

  /**
   * The parts whose motion can be set (setMotion's names): an item's from the library, your code's from the names it
   * gives its kit, then any other the spec gives motion to. "*" (every part) is not listed: read get("motion.*").
   */
  parts(): PartView[] {
    const motion = isPlainObject(this.state.motion) ? (this.state.motion as Record<string, Record<string, unknown>>) : {};
    const src = this.source;
    const described: Record<string, string> | null = src.kind === "item" ? (src.facts ? (src.facts.parts ?? {}) : null) : src.kind === "code" ? Object.fromEntries(partsInCode(src.code).map((n) => [n, ""])) : null;
    const out: PartView[] = [];
    for (const [name, description] of Object.entries(described ?? {})) out.push({ name, ...(description ? { description } : {}), ...(motion[name] ? { motion: motion[name] } : {}), known: true });
    for (const [name, m] of Object.entries(motion)) {
      if (name === "*" || (described && Object.prototype.hasOwnProperty.call(described, name))) continue;
      out.push({ name, motion: m, ...(described ? { known: false } : {}) });
    }
    return out;
  }

  /** The motion a part gets from the spec: "*" with the part's own on top, field by field (as the kit reads it). */
  motionOf(part: string): Record<string, unknown> {
    const motion = isPlainObject(this.state.motion) ? (this.state.motion as Record<string, unknown>) : {};
    const all = isPlainObject(motion["*"]) ? motion["*"] : {};
    const mine = part !== "*" && isPlainObject(motion[part]) ? motion[part] : {};
    return { ...all, ...mine };
  }

  /** The spec's media by name (and the pictures of older specs), with what each one is. */
  media(): MediaView[] {
    const out: MediaView[] = [];
    for (const field of ["media", "images"] as const) {
      const m = this.state[field];
      if (!isPlainObject(m)) continue;
      for (const [name, src] of Object.entries(m)) if (typeof src === "string" && !out.some((x) => x.name === name)) out.push({ name, src, kind: kindOf(src) ?? "unknown" });
    }
    return out;
  }

  /** Set spec fields (aspect, duration, fps, width, background, words, beats, mood, seed, speed, mute, render…); null removes one. */
  set(fields: Nullable<Omit<GraphicSpec, "volito">>): this {
    this.dispatch({ type: "setGraphic", set: fields });
    return this;
  }

  /** Show another item (your own code goes); `props` replaces the props when given. */
  setItem(item: string, props?: Record<string, unknown>): this {
    this.dispatch({ type: "setItem", item, ...(props ? { props } : {}) });
    return this;
  }

  /** Draw your own `frame(t, $)` program instead of an item. */
  setCode(code: string, placement?: "overlay" | "full"): this {
    this.dispatch({ type: "setCode", code, ...(placement ? { placement } : {}) });
    return this;
  }

  /** Merge props (null removes one); `replace` sets exactly these. */
  setProps(props: Record<string, unknown>, opts: { replace?: boolean } = {}): this {
    this.dispatch({ type: "setProps", props, ...(opts.replace ? { replace: true } : {}) });
    return this;
  }

  /** How one part moves ("*" for every part): merged into what it has, or null to clear it. */
  setMotion(part: string, motion: Record<string, unknown> | null, opts: { replace?: boolean } = {}): this {
    this.dispatch({ type: "setMotion", part, motion, ...(opts.replace ? { replace: true } : {}) });
    return this;
  }

  setStyle(style: string | null): this {
    this.dispatch({ type: "setStyle", style });
    return this;
  }

  setColors(colors: Record<string, string | null>, opts: { replace?: boolean } = {}): this {
    this.dispatch({ type: "setColors", colors, ...(opts.replace ? { replace: true } : {}) });
    return this;
  }

  /** Footage, pictures, audio and LUTs by name (paths relative to the spec, or URLs); null removes one, `replace` sets exactly these. */
  setMedia(media: Record<string, string | null>, opts: { replace?: boolean } = {}): this {
    this.dispatch({ type: "setMedia", media, ...(opts.replace ? { replace: true } : {}) });
    return this;
  }

  /** The soundtracks under the graphic (files, URLs or media names, or tracks with their level and timing); null or [] removes them. */
  setAudio(audio: SpecAudioTrack[] | null): this {
    this.dispatch({ type: "setAudio", audio });
    return this;
  }

  protected structural(): boolean {
    return false;
  }

  protected errorsOf(doc: GraphicSpec): Issue[] {
    return checkGraphic(doc, this.library).errors;
  }

  protected plan(op: GraphicEditOp, doc: GraphicSpec): PatchOp[] {
    switch (op.type) {
      case "setGraphic": {
        if (!isPlainObject(op.set)) throw new EditError("setGraphic takes { set: { field: value } }", op);
        const out: PatchOp[] = [];
        const keys = Object.keys(op.set);
        // Choosing a source by setting it clears the other two, so the spec never names two.
        const source = SOURCES.find((k) => keys.includes(k) && op.set[k] !== null && op.set[k] !== undefined);
        for (const [k, v] of Object.entries(op.set)) {
          if (k === "volito") throw new EditError('"volito" is the format\'s version, not something to edit', op);
          if (!(GRAPHIC_FIELDS as string[]).includes(k)) throw new EditError(`unknown field "${k}" (fields: ${GRAPHIC_FIELDS.join(", ")})`, op);
          out.push(...setField(doc, [], k, v));
        }
        if (source) for (const k of SOURCES) if (k !== source && !keys.includes(k)) out.push(...setField(doc, [], k, null));
        return out;
      }
      case "setItem":
        if (typeof op.item !== "string" || !op.item.trim()) throw new EditError('setItem takes { item: "pack/id" }', op);
        return [
          ...setField(doc, [], "code", null),
          ...setField(doc, [], "program", null),
          ...setField(doc, [], "placement", null),
          // A program's pictures go with it: an item takes its own as props.
          ...setField(doc, [], "images", null),
          ...setField(doc, [], "item", op.item.trim()),
          ...(op.props !== undefined ? setField(doc, [], "props", isPlainObject(op.props) && Object.keys(op.props).length ? op.props : null) : []),
        ];
      case "setCode":
        if (typeof op.code !== "string" || !op.code.trim()) throw new EditError("setCode takes { code: \"function frame(t, $) { … }\" }", op);
        return [...setField(doc, [], "item", null), ...setField(doc, [], "program", null), ...setField(doc, [], "code", op.code), ...(op.placement ? setField(doc, [], "placement", op.placement) : [])];
      case "setProps":
        return mergeField(doc, [], "props", op.props, op.replace);
      case "setMotion":
        if (typeof op.part !== "string" || !op.part) throw new EditError('setMotion names a part ("*" for all of them)', op);
        if (op.motion !== null && !isPlainObject(op.motion)) throw new EditError("motion is an object of settings ({ in: \"rise\", ease: \"bouncy\" }) or null", op);
        return mergeField(doc, [], "motion", { [op.part]: nextMotion(doc.motion?.[op.part], op.motion, op.replace) });
      case "setStyle":
        if (op.style !== null && (typeof op.style !== "string" || !op.style.trim())) throw new EditError('setStyle takes a built-in style name ("cobalt"), a DESIGN.md path or null', op);
        return setField(doc, [], "style", op.style === null ? null : op.style.trim());
      case "setColors":
        return mergeField(doc, [], "colors", op.colors as Record<string, unknown>, op.replace);
      case "setMedia":
        if (!isPlainObject(op.media)) throw new EditError('setMedia takes { name: "path or URL" } (null removes one)', op);
        for (const [k, v] of Object.entries(op.media)) {
          if (!/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,79}$/.test(k)) throw new EditError(`media name "${k}": use letters, digits, - _ . : (up to 80)`, op);
          if (v !== null && (typeof v !== "string" || !v.trim())) throw new EditError(`media "${k}" is a path or URL (or null to remove it)`, op);
        }
        return mergeField(doc, [], "media", op.media as Record<string, unknown>, op.replace);
      case "setAudio":
        if (op.audio !== null && !Array.isArray(op.audio)) throw new EditError('setAudio takes a list of tracks ("music.mp3" or { src, volume, … }) or null', op);
        return setField(doc, [], "audio", op.audio?.length ? op.audio : null);
      default:
        throw new EditError(`unknown edit "${(op as { type: string }).type}"`, op);
    }
  }

  protected overridePatches(doc: GraphicSpec, key: string, value: unknown): PatchOp[] {
    const segs = key.split(".");
    if (!segs.every(Boolean)) throw new EditError(`override "${key}" is not a dot path`);
    if (segs[0] === "volito") throw new EditError('override "volito": the format\'s version is fixed');
    if (!(GRAPHIC_FIELDS as string[]).includes(segs[0]!)) throw new EditError(`override "${key}": unknown field "${segs[0]}"`);
    return setDeep(doc, segs, value);
  }
}

function readSpec(input: unknown): GraphicSpec {
  let v = input;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch (err) {
      throw new EditError(`the spec is not JSON: ${(err as Error).message}`);
    }
  }
  if (!isPlainObject(v)) throw new EditError('a Graphic spec is a JSON object: { "volito": 1, "item": "essentials/lower-third" }');
  if (Array.isArray(v.scenes)) throw new EditError("this is a film file (it has scenes): films were archived in Volito 0.9 — a long piece is one program now, kept as a Graphic spec");
  return v as unknown as GraphicSpec;
}

export function checkGraphic(spec: GraphicSpec, library: DocumentOptions["library"]): { errors: Issue[]; warnings: Issue[] } {
  const errors: Issue[] = [...parseSpec(spec).errors];
  const warnings: Issue[] = [];
  if (library) {
    if (typeof spec.item === "string" && spec.item) checkItemUse(library, spec.item, spec.props, spec.aspect, "", errors, warnings);
    if (typeof spec.style === "string") checkStyleName(library, spec.style, "style", warnings);
  }
  if (typeof spec.duration === "string" && spec.media?.[spec.duration] === undefined) errors.push({ path: "duration", message: `"${spec.duration}" is not one of the spec's media: give seconds, or the name of footage or audio in media` });
  if (spec.sound !== undefined && spec.sound !== false) warnings.push({ path: "sound", message: "ignored: Volito no longer synthesises sound (removed in 0.10) — give real audio in media and audio" });
  // A top-level path has no leading dot.
  for (const i of [...errors, ...warnings]) if (i.path.startsWith(".")) i.path = i.path.slice(1);
  return { errors, warnings };
}

export { SPEC_SCHEMA_URL };
