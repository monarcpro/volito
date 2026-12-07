/**
 * JSON Patch (RFC 6902: add, remove, replace) over immutable documents. Applying a patch copies only the
 * objects on its path and freezes the copies, so every earlier snapshot stays valid and nothing a caller holds
 * can be changed under it. Each apply also returns the patch that undoes it, which is how the SDK's undo,
 * redo and change events work.
 */

/** One JSON Patch operation. Paths are JSON Pointers: "/scenes/2/props/name". */
export type PatchOp = { op: "add"; path: string; value: unknown } | { op: "remove"; path: string } | { op: "replace"; path: string; value: unknown };

export class PatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PatchError";
  }
}

/** "/a/b~1c" → ["a", "b/c"]. */
export function parsePointer(path: string): string[] {
  if (path === "") return [];
  if (!path.startsWith("/")) throw new PatchError(`"${path}" is not a JSON Pointer: it must start with "/"`);
  return path
    .slice(1)
    .split("/")
    .map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~"));
}

/** ["a", "b/c"] → "/a/b~1c". */
export function pointer(...segments: Array<string | number>): string {
  return segments.map((s) => `/${String(s).replace(/~/g, "~0").replace(/\//g, "~1")}`).join("");
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * A deep copy of a JSON value, frozen. Anything JSON cannot hold (a function, a class instance, NaN or
 * Infinity, a cycle) is refused rather than silently changed, so what is saved is what was set.
 */
export function freezeJson<T>(value: T, where = "value"): T {
  const seen = new Set<unknown>();
  const copy = (v: unknown, at: string): unknown => {
    if (v === null || typeof v === "string" || typeof v === "boolean") return v;
    if (typeof v === "number") {
      if (!Number.isFinite(v)) throw new TypeError(`${at} is ${v}: only finite numbers are JSON`);
      return v;
    }
    if (typeof v !== "object") throw new TypeError(`${at} is a ${typeof v}: only JSON values can be set`);
    if (seen.has(v)) throw new TypeError(`${at} refers to itself`);
    seen.add(v);
    let out: unknown;
    if (Array.isArray(v)) out = Object.freeze(v.map((x, i) => (x === undefined ? null : copy(x, `${at}[${i}]`))));
    else {
      const proto = Object.getPrototypeOf(v);
      if (proto !== Object.prototype && proto !== null) throw new TypeError(`${at} is not a plain object`);
      const o: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) if (x !== undefined) o[k] = copy(x, `${at}.${k}`);
      out = Object.freeze(o);
    }
    seen.delete(v);
    return out;
  };
  return copy(value, where) as T;
}

/** Deep equality of two JSON values (key order does not matter). */
export function jsonEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => jsonEqual(x, b[i]));
  if (isObject(a) && isObject(b)) {
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && jsonEqual(a[k], b[k]));
  }
  return false;
}

/** The value at a pointer, or undefined when there is none. */
export function getAt(doc: unknown, path: string): unknown {
  let cur = doc;
  for (const key of parsePointer(path)) {
    if (Array.isArray(cur)) {
      const i = arrayIndex(key, cur.length, false);
      cur = cur[i];
    } else if (isObject(cur)) cur = Object.prototype.hasOwnProperty.call(cur, key) ? cur[key] : undefined;
    else return undefined;
    if (cur === undefined) return undefined;
  }
  return cur;
}

function arrayIndex(key: string, length: number, adding: boolean): number {
  if (adding && key === "-") return length;
  if (!/^(0|[1-9]\d*)$/.test(key)) throw new PatchError(`"${key}" is not an array index`);
  const i = Number(key);
  if (i > length || (!adding && i === length)) throw new PatchError(`index ${i} is past the end of the list (${length} long)`);
  return i;
}

/**
 * Apply patches to a document without changing it: the result shares everything the patches did not touch.
 * Returns the new document and the patches that turn it back into the old one (in the order to apply them).
 */
export function applyPatch<T>(doc: T, patches: readonly PatchOp[]): { doc: T; inverse: PatchOp[] } {
  let root: unknown = doc;
  const inverse: PatchOp[] = [];
  for (const p of patches) {
    const r = applyOne(root, p);
    root = r.doc;
    inverse.unshift(r.inverse);
  }
  return { doc: root as T, inverse };
}

function applyOne(root: unknown, p: PatchOp): { doc: unknown; inverse: PatchOp } {
  if (!p || typeof p !== "object" || typeof p.path !== "string") throw new PatchError("a patch needs an op and a path");
  if (p.op !== "add" && p.op !== "remove" && p.op !== "replace") throw new PatchError(`patch op "${(p as { op?: string }).op}" is not supported (add, remove, replace)`);
  const keys = parsePointer(p.path);
  if (!keys.length) {
    // The whole document.
    if (p.op === "remove") throw new PatchError("the document itself cannot be removed");
    return { doc: freezeJson(p.value, "the document"), inverse: { op: "replace", path: "", value: root } };
  }
  let inverse!: PatchOp;
  const walk = (node: unknown, depth: number): unknown => {
    const key = keys[depth]!;
    const last = depth === keys.length - 1;
    const here = pointer(...keys.slice(0, depth + 1));
    if (Array.isArray(node)) {
      const next = node.slice();
      if (last) {
        if (p.op === "add") {
          const i = arrayIndex(key, node.length, true);
          next.splice(i, 0, freezeJson(p.value, here));
          inverse = { op: "remove", path: pointer(...keys.slice(0, depth), i) };
        } else {
          const i = arrayIndex(key, node.length, false);
          const old = node[i];
          if (p.op === "remove") {
            next.splice(i, 1);
            inverse = { op: "add", path: p.path, value: old };
          } else {
            next[i] = freezeJson(p.value, here);
            inverse = { op: "replace", path: p.path, value: old };
          }
        }
      } else {
        const i = arrayIndex(key, node.length, false);
        next[i] = walk(node[i], depth + 1);
      }
      return Object.freeze(next);
    }
    if (isObject(node)) {
      const has = Object.prototype.hasOwnProperty.call(node, key);
      const next: Record<string, unknown> = { ...node };
      if (last) {
        if (p.op === "remove" || p.op === "replace") {
          if (!has) throw new PatchError(`nothing at ${here} to ${p.op}`);
          const old = node[key];
          if (p.op === "remove") {
            delete next[key];
            inverse = { op: "add", path: p.path, value: old };
          } else {
            next[key] = freezeJson(p.value, here);
            inverse = { op: "replace", path: p.path, value: old };
          }
        } else {
          next[key] = freezeJson(p.value, here);
          inverse = has ? { op: "replace", path: p.path, value: node[key] } : { op: "remove", path: p.path };
        }
      } else {
        if (!has) throw new PatchError(`nothing at ${here}`);
        next[key] = walk(node[key], depth + 1);
      }
      return Object.freeze(next);
    }
    throw new PatchError(`${pointer(...keys.slice(0, depth))} is not an object or a list`);
  };
  return { doc: walk(root, 0), inverse };
}
