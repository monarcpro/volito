/**
 * Moments in Node: a moment measured from its own frames (when the first picture shows, when it settles, how
 * long it holds, what moves when), its fingerprint, and the library written out as a manifest with a clip, a
 * still and a contact sheet per moment — what a site, a gallery or an agent browses.
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { type ManifestMoment, type Moment, type MomentMeasure, type MomentSpec, type MomentsManifest, manifestEntry, momentOutline, momentsManifest, momentsOf } from "../moments.js";
import { type Aspect, type MotionItem, MotionError, parseAspect } from "../pack.js";
import { type Library, library } from "./packs.js";
import { PACKAGE_NAME, packageVersion } from "./paths.js";
import { type RenderOptions, type VideoFormat, closeSession, framePixels, openSession, renderSheet, renderStill, renderVideo } from "./render.js";
import { frameChange, readTiming } from "./review.js";

/** The size and SHA-256 of a moment's program: the same fingerprint means the same frames. */
export function codeFingerprint(item: MotionItem): { bytes: number; sha256: string } {
  const buf = Buffer.from(item.code, "utf8");
  return { bytes: buf.length, sha256: createHash("sha256").update(buf).digest("hex") };
}

/** How specific a traced mark is: when several land together, the most specific names the moment. */
const RANK: Record<string, number> = { stamp: 9, shake: 8, burst: 7, flash: 7, enter: 6, reveal: 6, typed: 6, write: 6, ink: 6, press: 6, underline: 5, strike: 5, count: 5, bar: 5, pop: 4, bump: 3, letter: 2, word: 2, fade: 1 };

/**
 * What moves and when, from the program's motion trace: marks that land together are one event named by the
 * most specific of them, and a run of the same kind (letters arriving, bars growing) is one event with a count.
 */
export function traceEvents(marks: readonly unknown[], duration: number, limit = 18): MomentMeasure["events"] {
  const list = (marks as Array<[string, number, unknown, unknown, number?]>)
    .filter((m) => Array.isArray(m) && typeof m[0] === "string" && Number.isFinite(m[1]) && m[1] >= -0.01 && m[1] <= duration + 0.01 && m[0] in RANK)
    .map((m) => ({ kind: m[0], at: Math.max(0, m[1]) }))
    .sort((a, b) => a.at - b.at);
  const together: Array<{ kind: string; at: number; count: number }> = [];
  for (const m of list) {
    const last = together[together.length - 1];
    if (last && m.at - last.at < 0.04) {
      if ((RANK[m.kind] ?? 0) > (RANK[last.kind] ?? 0)) last.kind = m.kind;
      continue;
    }
    together.push({ kind: m.kind, at: m.at, count: 1 });
  }
  const runs: MomentMeasure["events"] = [];
  let end = 0;
  for (const m of together) {
    const last = runs[runs.length - 1];
    if (last && last.kind === m.kind && m.at - end < 0.3) {
      last.count++;
      end = m.at;
      continue;
    }
    runs.push({ kind: m.kind, at: Math.round(m.at * 100) / 100, count: 1 });
    end = m.at;
  }
  if (runs.length <= limit) return runs;
  // Too many to read: keep the most specific, in time order.
  return [...runs].sort((a, b) => (RANK[b.kind] ?? 0) - (RANK[a.kind] ?? 0) || a.at - b.at).slice(0, limit).sort((a, b) => a.at - b.at);
}

const MEASURE_FPS = 20;
const MEASURE_WIDTH = 270;

/** A moment's written spec with its measurements at one aspect (its first, or the one asked). */
export async function momentSpec(m: Moment, opts: RenderOptions = {}): Promise<MomentSpec> {
  const spec = momentOutline(m);
  const aspect = opts.aspect ?? spec.aspects[0] ?? "16:9";
  const s = await openSession(m, { ...opts, aspect, width: MEASURE_WIDTH });
  try {
    const duration = s.built.duration;
    const n = Math.max(2, Math.floor(duration * MEASURE_FPS) + 1);
    const visible: boolean[] = [];
    const changes: number[] = [0];
    let prev: Uint8Array | null = null;
    for (let i = 0; i < n; i++) {
      const f = await framePixels(s, Math.min(duration, i / MEASURE_FPS));
      let any = false;
      // A full-frame moment always paints its ground: "something shows" means the picture differs from frame 0's ground.
      for (let k = 3; k < f.data.length; k += 16) if (f.data[k]! > 8) {
        any = true;
        break;
      }
      visible.push(any);
      if (prev) changes.push(frameChange(prev, f.data));
      prev = f.data;
    }
    // On a painted ground the first picture is the first frame that changes.
    const firstChange = changes.findIndex((c, i) => i > 0 && c > 0.004);
    const timing = readTiming(changes, visible, MEASURE_FPS, duration);
    const tr = s.runner.trace(30);
    const visibleAt = m.placement === "full" ? (firstChange < 0 ? 0 : Math.max(0, (firstChange - 1) / MEASURE_FPS)) : timing.visibleAt;
    spec.measure = {
      aspect: typeof aspect === "string" ? aspect : `${aspect.width}x${aspect.height}`,
      fps: MEASURE_FPS,
      visibleAt: Math.round(visibleAt * 100) / 100,
      settledAt: timing.settledAt === null ? null : Math.round(timing.settledAt * 100) / 100,
      hold: Math.round(timing.hold * 100) / 100,
      events: traceEvents(tr.marks, duration),
    };
  } finally {
    await closeSession(s);
  }
  return spec;
}

/** The manifest of every moment in a library, with fingerprints (no clips). */
export function libraryManifest(lib: Library = library()): MomentsManifest {
  const entries: ManifestMoment[] = momentsOf(lib.items).map((m) => ({ ...manifestEntry(m), code: codeFingerprint(m) }));
  return momentsManifest({ name: PACKAGE_NAME, version: packageVersion() }, entries);
}

export interface ExportOptions extends RenderOptions {
  /** Where the library is written: manifest.json and a folder per moment. */
  outDir: string;
  /** Only these moments (refs or ids); all of them when omitted. */
  only?: string[];
  /** The clip's format (mp4). "none" writes stills and sheets only. */
  format?: VideoFormat | "none";
  /** Clip and still width in px (1280). */
  width?: number;
  onMoment?: (ref: string, done: number, total: number) => void;
}

/**
 * Write the library out: for every moment a clip (with its sound), a still at its settled frame and a contact
 * sheet, and manifest.json naming them — the shape a site hosts and an agent browses.
 */
export async function exportMoments(lib: Library, opts: ExportOptions): Promise<{ dir: string; manifest: MomentsManifest; warnings: string[] }> {
  const dir = resolve(opts.outDir);
  mkdirSync(dir, { recursive: true });
  const { outDir: _o, only, format = "mp4", width = 1280, onMoment, ...render } = opts;
  const all = momentsOf(lib.items);
  const wanted = only?.length ? all.filter((m) => only.includes(m.ref) || only.includes(m.id)) : all;
  if (only?.length && wanted.length < only.length) throw new MotionError(`no moment named ${only.filter((o) => !all.some((m) => m.ref === o || m.id === o)).join(", ")}`);
  const warnings: string[] = [];
  const entries: ManifestMoment[] = [];
  let done = 0;
  for (const m of wanted) {
    const folder = join(dir, m.id);
    mkdirSync(folder, { recursive: true });
    const aspect: Aspect | { width: number; height: number } = render.aspect ?? (m.aspects?.[0] as Aspect | undefined) ?? "16:9";
    const base = { ...render, aspect, width };
    const spec = await momentSpec(m, { ...render, aspect });
    const at = spec.measure?.settledAt ?? m.duration.default * 0.7;
    const still = await renderStill(m, { ...base, t: Math.min(m.duration.default, at + 0.2), out: join(folder, "still.png") });
    const sheet = await renderSheet(m, { ...render, aspect, tileWidth: 480 });
    writeFileSync(join(folder, "sheet.png"), sheet.png);
    writeFileSync(join(folder, "spec.json"), `${JSON.stringify(spec, null, 2)}\n`);
    const entry: ManifestMoment = { ...manifestEntry(m), code: codeFingerprint(m), still: `${m.id}/still.png`, sheet: `${m.id}/sheet.png`, width: still.width, height: still.height };
    if (format !== "none") {
      const ext = format === "mov" || format === "hevc" ? "mov" : format;
      const r = await renderVideo(m, { ...base, format, sound: true, out: join(folder, `clip.${ext}`) });
      for (const w of r.warnings) if (!warnings.includes(`${m.ref}: ${w}`)) warnings.push(`${m.ref}: ${w}`);
      entry.clip = `${m.id}/clip.${ext}`;
    }
    entries.push(entry);
    onMoment?.(m.ref, ++done, wanted.length);
  }
  const manifest = momentsManifest({ name: PACKAGE_NAME, version: packageVersion() }, entries);
  writeFileSync(join(dir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  return { dir, manifest, warnings };
}

/** An aspect given as a string, or the moment's own first aspect. */
export function aspectOrOwn(m: Moment, aspect?: string): Aspect | { width: number; height: number } {
  return aspect ? parseAspect(aspect) : ((m.aspects?.[0] as Aspect | undefined) ?? "16:9");
}
