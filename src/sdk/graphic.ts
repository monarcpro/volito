/**
 * Editing one Graphic spec: the item (or your own program), its props, brand, shape, timing and motion.
 *
 *   const g = editGraphic({ volito: 1, item: "essentials/lower-third", props: { name: "Priya Sharma" } });
 *   g.setProps({ role: "Product designer" }).setStyle("cobalt").set({ aspect: "9:16" });
 */
import { type GraphicSpec, GraphicSpecSchema, SPEC_SCHEMA_URL, parseSpec } from "../spec.js";
import { checkItemUse, checkStyleName } from "./checks.js";
import { type DocumentOptions, type ValidationReport, VolitoDocument } from "./document.js";
import { type Issue, EditError, isPlainObject, mergeField, nextMotion, setDeep, setField } from "./fields.js";
import type { PatchOp } from "./patch.js";

export type { GraphicSpec };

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
  | { type: "setColors"; colors: Record<string, string | null>; replace?: boolean };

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

  /** Set spec fields (aspect, duration, fps, width, background, words, beats, mood, seed, speed, sound, render…); null removes one. */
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
  // A top-level path has no leading dot.
  for (const i of [...errors, ...warnings]) if (i.path.startsWith(".")) i.path = i.path.slice(1);
  return { errors, warnings };
}

export { SPEC_SCHEMA_URL };
