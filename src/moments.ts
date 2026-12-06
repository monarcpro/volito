/**
 * Moments: Volito's library of timed passages. An item is one graphic; a Moment is a passage of a film that
 * already works — a hook that stops the scroll, a turn that brings the product in, a proof, a call to
 * action — written as a composed scene with named slots for the creator's own subject, beats a creator can
 * move, and a sentence on what it buys. A moment is an item with a `moment` block, so everything that takes
 * an item (render, still, sheet, check, review, specs, films, the player) takes a moment.
 *
 * This module is pure: finding moments, describing them and the manifest's shape. Measuring one from its
 * frames and writing its clips is Node's side (src/node/moments.ts).
 */
import { type Aspect, ASPECT_NAMES, type MomentInfo, type MomentMechanic, type MomentPosition, type MomentProof, type MomentRole, type MotionItem, type SlotKind, MOMENT_ROLES } from "./pack.js";
import { type SearchHit, rankItems } from "./search.js";

export const MOMENTS_FORMAT = "volito-moments/1";

/** A moment: an item that has its moment block. */
export type Moment = MotionItem & { moment: MomentInfo };

export const isMoment = (item: MotionItem): item is Moment => !!item.moment;

export function momentsOf(items: readonly MotionItem[]): Moment[] {
  return items.filter(isMoment);
}

export interface MomentQuery {
  role?: MomentRole;
  position?: MomentPosition;
  proof?: MomentProof;
  /** Moments that move this way. */
  mechanic?: MomentMechanic;
  /** Moments with a slot of this kind ("logo", "stat", "screenshot" …). */
  slot?: SlotKind;
  /** Moments laid out for this aspect. */
  aspect?: Aspect;
  /** Words, ranked (see search.ts): "someone typing a question", "a number counting up". */
  search?: string;
  limit?: number;
}

/** Moments that fit a query, the closest first when it has words, else in the library's order. */
export function queryMoments(items: readonly MotionItem[], q: MomentQuery = {}): SearchHit<Moment>[] {
  const pool = momentsOf(items).filter((m) => {
    const mo = m.moment;
    if (q.role && mo.role !== q.role) return false;
    if (q.position && (mo.position ?? "floating") !== q.position) return false;
    if (q.proof && mo.proof !== q.proof) return false;
    if (q.mechanic && !mo.mechanics.includes(q.mechanic)) return false;
    if (q.slot && !Object.values(mo.slots).includes(q.slot)) return false;
    if (q.aspect && m.aspects?.length && !m.aspects.includes(q.aspect)) return false;
    return true;
  });
  const words = q.search?.trim();
  const hits = words ? rankItems(pool, words) : pool.map((item) => ({ item, score: 0, matched: [] as string[] }));
  return q.limit ? hits.slice(0, q.limit) : hits;
}

/** One line for a list: ref, role, length, how it moves, what it is. */
export function momentLine(m: Moment): string {
  const mo = m.moment;
  const slots = Object.keys(mo.slots);
  return `${m.ref} · ${mo.role}${mo.proof ? ` (${mo.proof})` : ""} · ${m.duration.default}s · ${mo.mechanics.slice(0, 3).join(", ")} — ${m.name}${slots.length ? ` [slots: ${slots.join(", ")}]` : ""}`;
}

/** A moment as measured from its own frames (see momentSpec in src/node/moments.ts). */
export interface MomentMeasure {
  aspect: string;
  fps: number;
  /** When anything first shows, s. */
  visibleAt: number;
  /** When the picture stops changing after its last arrival, s; null when it never holds still. */
  settledAt: number | null;
  /** Seconds it then holds to the cut. */
  hold: number;
  /** What moves and when, read from the program's motion: [kind, seconds, how many at once]. */
  events: Array<{ kind: string; at: number; count: number }>;
}

export interface MomentSpec {
  ref: string;
  id: string;
  name: string;
  description: string;
  role: MomentRole;
  position: MomentPosition;
  proof?: MomentProof;
  mechanics: MomentMechanic[];
  why: string;
  duration: { default: number; min?: number; max?: number };
  aspects: Aspect[];
  style?: string;
  /** The creator's subject: prop → kind, the example it ships with and the most it holds. */
  slots: Array<{ prop: string; kind: SlotKind; example: unknown; maxLength?: number; maxItems?: number; description?: string }>;
  /** The other props: switches and choices that are fine as they are. */
  options: Array<{ prop: string; type: string; default: unknown; description?: string }>;
  /** Named beats in order: when, and what happens there. */
  labels: Array<{ name: string; at: number; what?: string }>;
  parts: Record<string, string>;
  notes: string[];
  /** Present when it was measured. */
  measure?: MomentMeasure;
}

/** What is known about a moment without running it. */
export function momentOutline(m: Moment): MomentSpec {
  const mo = m.moment;
  const dur = m.duration.default;
  const at = (v: number) => Math.round(Math.max(0, Math.min(dur, v < 0 ? dur + v : v)) * 1000) / 1000;
  const slots = Object.entries(mo.slots).map(([prop, kind]) => {
    const p = m.props[prop]!;
    return { prop, kind, example: p.default, ...(p.maxLength ? { maxLength: p.maxLength } : {}), ...(p.maxItems ? { maxItems: p.maxItems } : {}), ...(p.description || p.label ? { description: p.description ?? p.label } : {}) };
  });
  const options = Object.entries(m.props)
    .filter(([prop]) => !(prop in mo.slots))
    .map(([prop, p]) => ({ prop, type: p.type === "choice" ? `choice (${(p.options ?? []).join(" | ")})` : p.type, default: p.default, ...(p.description || p.label ? { description: p.description ?? p.label } : {}) }));
  const labels = Object.entries(m.beats ?? {})
    // A beat set past the end only says "hold to the cut": it is not a moment on the timeline.
    .filter(([, v]) => v < dur)
    .map(([name, v]) => ({ name, at: at(v), ...(mo.labels?.[name] ? { what: mo.labels[name] } : {}) }))
    .sort((a, b) => a.at - b.at);
  return {
    ref: m.ref,
    id: m.id,
    name: m.name,
    description: m.description,
    role: mo.role,
    position: mo.position ?? "floating",
    ...(mo.proof ? { proof: mo.proof } : {}),
    mechanics: mo.mechanics,
    why: mo.why,
    duration: m.duration,
    aspects: m.aspects ?? [...ASPECT_NAMES],
    ...(m.style ? { style: m.style } : {}),
    slots,
    options,
    labels,
    parts: m.parts ?? {},
    notes: mo.notes ?? [],
  };
}

const show = (v: unknown): string => (typeof v === "string" ? JSON.stringify(v) : JSON.stringify(v));
const sec = (n: number) => `${n.toFixed(2)} s`;

/** The written spec of a moment: what it is, why it works, what is yours to fill, and when everything happens. */
export function describeMoment(spec: MomentSpec): string {
  const d = spec.duration;
  const lines = [
    `${spec.ref} — ${spec.name}`,
    `${spec.role}${spec.proof ? ` (${spec.proof})` : ""} · ${spec.position === "floating" ? "anywhere in a film" : spec.position === "opener" ? "opens a film" : "closes a film"} · ${d.default} s${d.min !== undefined || d.max !== undefined ? ` (${d.min ?? "…"}–${d.max ?? "…"})` : ""} · ${spec.aspects.join(", ")}${spec.style ? ` · shown in ${spec.style}` : ""}`,
    "",
    spec.description,
    `Why it works: ${spec.why}`,
    `Moves by: ${spec.mechanics.join(", ")}`,
  ];
  if (spec.slots.length) {
    lines.push("", "Yours to fill (a film that leaves one on its example shows someone else's subject):");
    for (const s of spec.slots) lines.push(`  ${s.prop} — ${s.kind}${s.maxLength ? `, up to ${s.maxLength} characters` : ""}${s.maxItems ? `, up to ${s.maxItems} rows` : ""}${s.description ? ` · ${s.description}` : ""}\n      example: ${show(s.example)}`);
  }
  if (spec.options.length) {
    lines.push("", "Options (fine as they are):");
    for (const o of spec.options) lines.push(`  ${o.prop}: ${o.type} = ${show(o.default)}${o.description ? ` — ${o.description}` : ""}`);
  }
  if (spec.labels.length) {
    lines.push("", "Timeline (move a label with --beat name=seconds):");
    for (const l of spec.labels) lines.push(`  ${sec(l.at).padStart(7)}  ${l.name.padEnd(10)}${l.what ? ` ${l.what}` : ""}`);
  }
  const m = spec.measure;
  if (m) {
    lines.push("", `Measured at ${m.aspect}, ${m.fps} fps: first picture at ${sec(m.visibleAt)} · ${m.settledAt === null ? "never holds still" : `settled by ${sec(m.settledAt)}, then holds ${sec(m.hold)} to the cut`}`);
    if (m.events.length) lines.push(`  ${m.events.map((e) => `${e.kind}${e.count > 1 ? `×${e.count}` : ""} ${e.at.toFixed(2)}`).join(" · ")}`);
  }
  const parts = Object.entries(spec.parts);
  if (parts.length) lines.push("", `Parts (each takes any move with --motion part.in=…): ${parts.map(([k, v]) => `${k} (${v})`).join(", ")}`);
  if (spec.notes.length) {
    lines.push("", "Before you use it:");
    for (const n of spec.notes) lines.push(`  - ${n}`);
  }
  const fill = spec.slots.filter((s) => typeof s.example === "string").slice(0, 2).map((s) => `--prop ${s.prop}="…"`).join(" ");
  lines.push("", "Use it:", `  volito render ${spec.ref}${fill ? ` ${fill}` : ""} --style <name|DESIGN.md> --format mp4`, `  in a film: { "item": "${spec.ref}", "props": { ${spec.slots.map((s) => `"${s.prop}": …`).join(", ")} } }`);
  return lines.join("\n");
}

/** One entry of the manifest a site or an agent reads to browse the library. */
export interface ManifestMoment {
  id: string;
  ref: string;
  name: string;
  description: string;
  role: MomentRole;
  position: MomentPosition;
  proof?: MomentProof;
  mechanics: MomentMechanic[];
  /** Slot kinds, each once: what a creator must bring. */
  needs: SlotKind[];
  slots: Record<string, SlotKind>;
  why: string;
  tags: string[];
  duration: number;
  aspects: Aspect[];
  style?: string;
  labels: Record<string, number>;
  /** The program a creator remixes: its size and fingerprint (same code, same frames). */
  code: { bytes: number; sha256: string };
  /** Present when clips were written beside the manifest: paths relative to it. */
  clip?: string;
  still?: string;
  sheet?: string;
  width?: number;
  height?: number;
}

export interface MomentsManifest {
  format: typeof MOMENTS_FORMAT;
  package: string;
  version: string;
  count: number;
  roles: Record<MomentRole, number>;
  moments: ManifestMoment[];
}

/** The manifest from its entries (the entries need a hash and, for clips, files: Node's side makes them). */
export function momentsManifest(pkg: { name: string; version: string }, entries: ManifestMoment[]): MomentsManifest {
  const roles = Object.fromEntries(MOMENT_ROLES.map((r) => [r, entries.filter((e) => e.role === r).length])) as Record<MomentRole, number>;
  return { format: MOMENTS_FORMAT, package: pkg.name, version: pkg.version, count: entries.length, roles, moments: entries };
}

/** A manifest entry without its fingerprint or files. */
export function manifestEntry(m: Moment): Omit<ManifestMoment, "code"> {
  const o = momentOutline(m);
  return {
    id: m.id,
    ref: m.ref,
    name: m.name,
    description: m.description,
    role: o.role,
    position: o.position,
    ...(o.proof ? { proof: o.proof } : {}),
    mechanics: o.mechanics,
    needs: [...new Set(Object.values(m.moment.slots))],
    slots: m.moment.slots,
    why: o.why,
    tags: m.tags ?? [],
    duration: m.duration.default,
    aspects: o.aspects,
    ...(m.style ? { style: m.style } : {}),
    labels: Object.fromEntries(o.labels.map((l) => [l.name, l.at])),
  };
}
