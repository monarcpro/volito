/**
 * The registry map: every entry of the HyperFrames registry (its blocks, components and examples, which are HTML
 * compositions) and what does the same job in Volito — a graphic, one look of a graphic (props), a film
 * transition, an example film, or something the motion kit does for every graphic. Someone who knows a
 * registry name can use it wherever an item goes: `volito render lt-clean-bar`.
 *
 * The data is registry/hyperframes.json. Nothing of the registry's own code or text ships here: an entry is a
 * name, its kind, its title and where to go in Volito.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { MotionItem } from "../pack.js";
import { packageRoot } from "./paths.js";

/** How Volito does an entry's job. */
export const REGISTRY_HOWS = ["new", "same", "preset", "transition", "film", "kit"] as const;
export type RegistryHow = (typeof REGISTRY_HOWS)[number];

export const REGISTRY_HOW_NOTES: Record<RegistryHow, string> = {
  new: "a graphic written for it",
  same: "a graphic Volito already had does this job",
  preset: "one look of a graphic: the props listed select it",
  transition: "a film transition (a film's \"transition\")",
  film: "an example film",
  kit: "what the motion kit or the renderer does for every graphic",
};

export interface RegistryEntry {
  /** The name in the HyperFrames registry. */
  name: string;
  kind: "block" | "component" | "example";
  title: string;
  how?: RegistryHow;
  /** The Volito graphic, as "pack/id". */
  item?: string;
  /** The props that make the graphic this entry's look. */
  props?: Record<string, unknown>;
  /** The brand style it is shown in. */
  style?: string;
  /** A film transition kind, or a transitions item ("transitions/whip"). */
  transition?: string;
  /** An example film, relative to the package. */
  film?: string;
  /** For "kit": the option, helper or move to use. */
  use?: string;
  note?: string;
}

export interface RegistryMap {
  about: string;
  source: { name: string; url: string; commit: string; license: string; entries: number };
  entries: RegistryEntry[];
}

let cached: RegistryMap | null = null;
let byName: Map<string, RegistryEntry> | null = null;

export const registryFile = (): string => join(packageRoot(), "registry", "hyperframes.json");

/** The whole map (empty when the package was installed without it). */
export function registryMap(): RegistryMap {
  if (cached) return cached;
  const file = registryFile();
  cached = existsSync(file)
    ? (JSON.parse(readFileSync(file, "utf8")) as RegistryMap)
    : { about: "", source: { name: "HyperFrames registry", url: "", commit: "", license: "Apache-2.0", entries: 0 }, entries: [] };
  return cached;
}

/** One entry by its registry name. */
export function registryEntry(name: string): RegistryEntry | undefined {
  if (!byName) byName = new Map(registryMap().entries.map((e) => [e.name, e]));
  return byName.get(name.trim().toLowerCase());
}

/** An item with an entry's props as its defaults: the graphic opens as that look, and every prop can still be set. */
export function withPreset(item: MotionItem, props: Record<string, unknown> | undefined): MotionItem {
  if (!props || !Object.keys(props).length) return item;
  const next = { ...item.props };
  for (const [k, v] of Object.entries(props)) if (next[k]) next[k] = { ...next[k]!, default: v };
  return { ...item, props: next };
}

/** The Volito graphic an entry names, looked up in a library's items; undefined when it is a transition, a film or a kit feature. */
export function registryItem(name: string, items: readonly MotionItem[]): MotionItem | undefined {
  const e = registryEntry(name);
  if (!e?.item) return undefined;
  const base = items.find((i) => i.ref === e.item);
  return base ? withPreset(base, e.props) : undefined;
}

export interface RegistryTally {
  entries: number;
  mapped: number;
  by: Record<RegistryHow, number>;
  /** Distinct Volito graphics the entries land on. */
  items: number;
  unmapped: string[];
}

export function registryTally(map: RegistryMap = registryMap()): RegistryTally {
  const by = Object.fromEntries(REGISTRY_HOWS.map((h) => [h, 0])) as Record<RegistryHow, number>;
  const items = new Set<string>(), unmapped: string[] = [];
  for (const e of map.entries) {
    if (!e.how) {
      unmapped.push(e.name);
      continue;
    }
    by[e.how]++;
    if (e.item) items.add(e.item);
  }
  return { entries: map.entries.length, mapped: map.entries.length - unmapped.length, by, items: items.size, unmapped };
}

/** One entry as a line: where it goes and how to use it. */
export function describeRegistryEntry(e: RegistryEntry): string {
  const props = e.props && Object.keys(e.props).length ? ` ${Object.entries(e.props).map(([k, v]) => `--prop ${k}=${typeof v === "string" ? v : JSON.stringify(v)}`).join(" ")}` : "";
  const to = !e.how
    ? "not in Volito yet"
    : e.how === "transition"
      ? e.transition?.includes("/")
        ? `${e.transition} (a transition laid over the cut)`
        : `film transition "${e.transition}"`
      : e.how === "film"
        ? `${e.film}`
        : e.how === "kit"
          ? `${e.use ?? ""}${e.item ? ` · see ${e.item}` : ""}`
          : `${e.item}${props}`;
  return `${e.name.padEnd(34)} ${to}${e.note ? `  — ${e.note}` : ""}`;
}

/** Problems in the map against a library: an entry that names a graphic or a prop that is not there. */
export function registryProblems(items: readonly MotionItem[], transitions: readonly string[], map: RegistryMap = registryMap()): string[] {
  const out: string[] = [], refs = new Map(items.map((i) => [i.ref, i]));
  const seen = new Set<string>();
  for (const e of map.entries) {
    if (seen.has(e.name)) out.push(`${e.name}: listed twice`);
    seen.add(e.name);
    if (!e.how) continue;
    if (!(REGISTRY_HOWS as readonly string[]).includes(e.how)) out.push(`${e.name}: how "${e.how}" is not one of ${REGISTRY_HOWS.join(", ")}`);
    if ((e.how === "new" || e.how === "same" || e.how === "preset") && !e.item) out.push(`${e.name}: a ${e.how} entry needs an item`);
    if (e.how === "preset" && !(e.props && Object.keys(e.props).length)) out.push(`${e.name}: a preset needs props`);
    if (e.how === "kit" && !e.use) out.push(`${e.name}: a kit entry says what to use`);
    if (e.how === "film" && !(e.film && existsSync(join(packageRoot(), e.film)))) out.push(`${e.name}: film ${e.film ?? "(none)"} is not in the package`);
    if (e.how === "transition") {
      const t = e.transition ?? "";
      if (!(t.includes("/") ? refs.has(t) : transitions.includes(t))) out.push(`${e.name}: no transition "${t}"`);
    }
    if (e.item) {
      const item = refs.get(e.item);
      if (!item) {
        out.push(`${e.name}: no graphic ${e.item}`);
        continue;
      }
      for (const [k, v] of Object.entries(e.props ?? {})) {
        const spec = item.props[k];
        if (!spec) out.push(`${e.name}: ${e.item} has no prop "${k}"`);
        else if (spec.type === "choice" && !(spec.options ?? []).includes(String(v))) out.push(`${e.name}: ${e.item} ${k} is one of ${(spec.options ?? []).join(", ")}, not "${String(v)}"`);
      }
    }
  }
  return out;
}
