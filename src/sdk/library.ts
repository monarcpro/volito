/**
 * What the SDK knows about the graphics a document names: each item's length, placement, props, aspects and
 * parts. Edits work without it; with it the SDK places scenes exactly (an overlay rides on the scene before it,
 * a full-frame scene follows) and checks props, aspects and style names against the real library.
 *
 *   Browser or Worker: const library = await loadLibrary();          // the catalog of the matching volito release
 *   Node:              const library = libraryFromItems((await import("volito")).library().items);
 */

declare const __VOLITO_VERSION__: string;

/** A prop as the library describes it (a subset of an item's item.json). */
export interface PropFacts {
  type: string;
  label?: string;
  default?: unknown;
  options?: string[];
  min?: number;
  max?: number;
  maxLength?: number;
}

/** What the SDK needs to know about one graphic. */
export interface ItemFacts {
  /** "essentials/lower-third". */
  ref: string;
  id: string;
  pack: string;
  name: string;
  description?: string;
  category?: string;
  tags?: string[];
  placement: "full" | "overlay";
  /** Seconds. */
  duration: { default: number; min?: number; max?: number };
  /** The aspects it is laid out for; all of them when omitted. */
  aspects?: string[];
  props: Record<string, PropFacts>;
  /** The parts its motion can be set on, name → what it is. */
  parts?: Record<string, string>;
  /** The style it is shown in when none is asked for. */
  style?: string;
}

export interface Library {
  /** An item by ref ("essentials/lower-third") or by id when only one pack has it. */
  item(name: string): ItemFacts | undefined;
  /** Every item. */
  items(): readonly ItemFacts[];
  /** The built-in style names, when known. */
  styles(): readonly string[];
}

/** The catalog file a volito build writes (dist/catalog.json): every item's facts, no code. */
export interface Catalog {
  format: number;
  package?: string;
  version?: string;
  styles?: string[];
  packs: Array<{ id: string; entries: Array<Partial<ItemFacts> & { id: string }> }>;
}

const PLACEMENTS = new Set(["full", "overlay"]);

function factsOf(e: Partial<ItemFacts> & { id: string }, pack: string): ItemFacts | null {
  const d = e.duration;
  if (!d || typeof d.default !== "number" || !PLACEMENTS.has(String(e.placement))) return null;
  const props: Record<string, PropFacts> = {};
  for (const [k, p] of Object.entries(e.props ?? {})) {
    if (!p || typeof p !== "object") continue;
    const { type, label, default: def, options, min, max, maxLength } = p as PropFacts;
    props[k] = { type: String(type), ...(label ? { label } : {}), ...(def !== undefined ? { default: def } : {}), ...(options ? { options } : {}), ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}), ...(maxLength !== undefined ? { maxLength } : {}) };
  }
  return {
    ref: e.ref ?? `${pack}/${e.id}`,
    id: e.id,
    pack: e.pack ?? pack,
    name: e.name ?? e.id,
    ...(e.description ? { description: e.description } : {}),
    ...(e.category ? { category: e.category } : {}),
    ...(e.tags?.length ? { tags: e.tags } : {}),
    placement: e.placement as "full" | "overlay",
    duration: { default: d.default, ...(d.min !== undefined ? { min: d.min } : {}), ...(d.max !== undefined ? { max: d.max } : {}) },
    ...(e.aspects?.length ? { aspects: e.aspects } : {}),
    props,
    ...(e.parts && Object.keys(e.parts).length ? { parts: e.parts } : {}),
    ...(e.style ? { style: e.style } : {}),
  };
}

/** A library from item records: volito's `library().items` in Node, or any list of item.json-shaped objects. */
export function libraryFromItems(list: ReadonlyArray<Partial<ItemFacts> & { id: string; pack?: string }>, opts: { styles?: readonly string[] } = {}): Library {
  const all: ItemFacts[] = [];
  for (const e of list) {
    const f = factsOf(e, e.pack ?? "local");
    if (f) all.push(f);
  }
  const byRef = new Map(all.map((f) => [f.ref, f]));
  const byId = new Map<string, ItemFacts[]>();
  for (const f of all) byId.set(f.id, [...(byId.get(f.id) ?? []), f]);
  const styles = Object.freeze([...(opts.styles ?? [])]);
  return {
    item: (name) => {
      const n = name.trim();
      return byRef.get(n) ?? (byId.get(n)?.length === 1 ? byId.get(n)![0] : undefined);
    },
    items: () => all,
    styles: () => styles,
  };
}

/** A library from a catalog (dist/catalog.json) or a player registry (dist/registry.json): both list packs of entries. */
export function libraryFromCatalog(catalog: Catalog): Library {
  if (!catalog || !Array.isArray(catalog.packs)) throw new TypeError("a catalog lists packs: { packs: [{ id, entries: [...] }] }");
  const list = catalog.packs.flatMap((p) => (p.entries ?? []).map((e) => ({ ...e, pack: e.pack ?? p.id })));
  return libraryFromItems(list, { styles: catalog.styles ?? [] });
}

/** The volito release this SDK goes with; its files are where loadLibrary() looks by default. */
export const VOLITO_VERSION: string = typeof __VOLITO_VERSION__ === "string" ? __VOLITO_VERSION__ : "latest";
export const CATALOG_BASE = `https://cdn.jsdelivr.net/npm/volito@${VOLITO_VERSION}/`;

const loads = new Map<string, Promise<Library>>();

/**
 * Fetch the library's catalog: `dist/catalog.json` under `base` (the matching volito release on jsDelivr by
 * default; pass your own folder to stay offline, "/volito/" from a page), falling back to the larger
 * `dist/registry.json`.
 */
export function loadLibrary(base: string = CATALOG_BASE, fetchImpl: typeof fetch = globalThis.fetch): Promise<Library> {
  // A folder relative to the page or the Worker ("/volito/") is read from there; Node needs a full URL.
  const here = (globalThis as { location?: { href?: string } }).location?.href;
  if (here) {
    try {
      base = new URL(base, here).href;
    } catch {
      // Left as given: fetch reports it.
    }
  }
  const key = base;
  let p = loads.get(key);
  if (!p) {
    p = (async () => {
      if (typeof fetchImpl !== "function") throw new Error("loadLibrary needs fetch (Node 18+, a browser or a Worker); in Node you can also use libraryFromItems(library().items) from volito");
      let last = "";
      for (const file of ["dist/catalog.json", "dist/registry.json"]) {
        const url = new URL(file, base).href;
        const r = await fetchImpl(url);
        if (r.ok) return libraryFromCatalog((await r.json()) as Catalog);
        last = `${url}: HTTP ${r.status}`;
      }
      throw new Error(`could not load the library (${last})`);
    })();
    loads.set(key, p);
    p.catch(() => loads.delete(key));
  }
  return p;
}
