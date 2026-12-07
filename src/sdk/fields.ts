/**
 * Small pieces the edit operations share: patches that set, merge or clear fields of an object at a path, and
 * the sparse overrides of template mode (dot paths such as "scenes.hook.props.title").
 */
import { type PatchOp, getAt, jsonEqual, pointer } from "./patch.js";

export interface Issue {
  /** Where, as a dot path ("scenes.2.props.title", "aspect"); "" for the whole document. */
  path: string;
  message: string;
}

export class EditError extends Error {
  /** The operation that was refused, when one was. */
  readonly op: unknown;
  /** What is wrong, one entry per problem. */
  readonly issues: Issue[];
  constructor(message: string, op?: unknown, issues: Issue[] = []) {
    super(issues.length && !message ? issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join("; ") : message);
    this.name = "EditError";
    this.op = op;
    this.issues = issues;
  }
}

export const isPlainObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v) && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);

/** Patches that make field `key` of the object at `base` equal `value`; null or undefined removes it. */
export function setField(doc: unknown, base: string[], key: string, value: unknown): PatchOp[] {
  const path = pointer(...base, key);
  const parent = getAt(doc, pointer(...base));
  if (!isPlainObject(parent)) throw new EditError(`${base.join(".") || "the document"} is not an object`);
  const has = Object.prototype.hasOwnProperty.call(parent, key);
  if (value === null || value === undefined) return has ? [{ op: "remove", path }] : [];
  if (has && jsonEqual(parent[key], value)) return [];
  return [{ op: has ? "replace" : "add", path, value }];
}

/**
 * Patches that merge `changes` into the object field `key` of the object at `base` (creating it when missing):
 * a null value removes that entry; with `replace` the field becomes exactly `changes` (nulls dropped). The field
 * itself is removed when nothing is left in it.
 */
export function mergeField(doc: unknown, base: string[], key: string, changes: Record<string, unknown>, replace = false): PatchOp[] {
  if (!isPlainObject(changes)) throw new EditError(`${key} must be an object`);
  const parent = getAt(doc, pointer(...base));
  if (!isPlainObject(parent)) throw new EditError(`${base.join(".") || "the document"} is not an object`);
  const current = parent[key];
  if (current !== undefined && !isPlainObject(current)) throw new EditError(`${[...base, key].join(".")} is not an object`);
  const next: Record<string, unknown> = replace ? {} : { ...(current ?? {}) };
  for (const [k, v] of Object.entries(changes)) {
    if (v === null || v === undefined) delete next[k];
    else next[k] = v;
  }
  if (!Object.keys(next).length) return setField(doc, base, key, null);
  if (current === undefined) return [{ op: "add", path: pointer(...base, key), value: next }];
  // Field by field, so a patch says what changed, not the whole object again.
  const out: PatchOp[] = [];
  for (const k of Object.keys(current)) if (!(k in next)) out.push({ op: "remove", path: pointer(...base, key, k) });
  for (const [k, v] of Object.entries(next)) {
    if (!(k in current)) out.push({ op: "add", path: pointer(...base, key, k), value: v });
    else if (!jsonEqual(current[k], v)) out.push({ op: "replace", path: pointer(...base, key, k), value: v });
  }
  return out;
}

/**
 * A part's motion settings after an edit: `changes` merged into what it had (a null setting removes it), or
 * exactly `changes` with `replace`; null when nothing is left, which removes the part's entry.
 */
export function nextMotion(had: unknown, changes: Record<string, unknown> | null, replace = false): Record<string, unknown> | null {
  if (changes === null) return null;
  const next: Record<string, unknown> = replace || !isPlainObject(had) ? {} : { ...had };
  for (const [k, v] of Object.entries(changes)) {
    if (v === null || v === undefined) delete next[k];
    else next[k] = v;
  }
  return Object.keys(next).length ? next : null;
}

/** Patches that set a value deep in the document, adding empty objects on the way where there are none. */
export function setDeep(doc: unknown, segments: string[], value: unknown): PatchOp[] {
  const out: PatchOp[] = [];
  let node = doc;
  for (let i = 0; i < segments.length - 1; i++) {
    const seg = segments[i]!;
    const next = Array.isArray(node) ? node[Number(seg)] : isPlainObject(node) ? node[seg] : undefined;
    if (next === undefined) {
      if (!isPlainObject(node)) throw new EditError(`nothing at ${segments.slice(0, i + 1).join(".")}`);
      // Build the rest of the path as one new object.
      let v: unknown = value;
      for (let j = segments.length - 1; j > i; j--) v = { [segments[j]!]: v };
      if (value === null || value === undefined) return out;
      out.push({ op: "add", path: pointer(...segments.slice(0, i + 1)), value: v });
      return out;
    }
    if (!Array.isArray(next) && !isPlainObject(next)) throw new EditError(`${segments.slice(0, i + 1).join(".")} is not an object`);
    node = next;
  }
  if (Array.isArray(node)) {
    if (value === null || value === undefined) throw new EditError(`${segments.join(".")}: a list entry cannot be removed by an override`);
    return [{ op: "replace", path: pointer(...segments), value }];
  }
  return [...out, ...setField(doc, segments.slice(0, -1), segments[segments.length - 1]!, value)];
}

/**
 * Leaf differences between two objects as dot-path overrides: changed and added values, and null for what was
 * removed. Objects are followed down to their leaves (an added object too, so an override names each field it
 * sets and a later template's other fields survive); lists and other values are compared as a whole.
 */
export function diffOverrides(a: unknown, b: unknown, prefix: string[], out: Record<string, unknown>): void {
  if (jsonEqual(a, b)) return;
  if (isPlainObject(b) && (a === undefined || isPlainObject(a)) && (a !== undefined || Object.keys(b).length)) {
    const from = (a ?? {}) as Record<string, unknown>;
    for (const k of Object.keys(from)) if (!(k in b)) out[[...prefix, k].join(".")] = null;
    for (const [k, v] of Object.entries(b)) diffOverrides(from[k], v, [...prefix, k], out);
    return;
  }
  out[prefix.join(".")] = b === undefined ? null : b;
}
