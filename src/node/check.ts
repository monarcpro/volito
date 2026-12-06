/**
 * Checking a graphic before anyone renders it: run it at every aspect asked, frame by frame,
 * and report what MONARC PRO's check would — a throw, a frame that does not parse,
 * text wider than the frame, a word it waits for that is never spoken, a graphic that never
 * draws anything. What a pack test and an agent's fix loop both read.
 */
import { Resvg } from "@resvg/resvg-js";
import { type Aspect, ASPECT_NAMES, type BuildOptions, type MotionItem } from "../pack.js";
import { fontFilesForDocument } from "./fonts.js";
import { type LayoutFinding, auditProgram, describeFindings } from "./layout.js";
import { frameDocument, openSession, resvgOptions } from "./render.js";

export interface AspectReport {
  aspect: string;
  ok: boolean;
  errors: string[];
  warnings: string[];
  /** Frames run. */
  frames: number;
  /** Slowest program run, ms. */
  slowestMs: number;
  /** The graphic drew nothing at any sampled time. */
  blank: boolean;
  /**
   * What the layout audit measured on its settled frames: labels off centre in their pills, icons not level with
   * their text, text past an edge, over other text, off the frame or hard to read (see layout.ts). Warnings are
   * what a viewer would see; notes are worth a look. They never fail the check: `strictLayout` does.
   */
  layout: LayoutFinding[];
}

export interface CheckReport {
  ref: string;
  ok: boolean;
  aspects: AspectReport[];
}

/** Run `item` at each aspect (its own, else all four), `fps` samples a second, and parse a few frames as images. */
export async function checkItem(item: MotionItem, opts: BuildOptions & { aspects?: Array<Aspect | { width: number; height: number }>; fps?: number; layout?: boolean; strictLayout?: boolean } = {}): Promise<CheckReport> {
  const aspects = opts.aspects?.length ? opts.aspects : opts.aspect ? [opts.aspect] : (item.aspects ?? ASPECT_NAMES);
  const reports: AspectReport[] = [];
  for (const aspect of aspects) {
    const name = typeof aspect === "string" ? aspect : `${aspect.width}x${aspect.height}`;
    const r: AspectReport = { aspect: name, ok: true, errors: [], warnings: [], frames: 0, slowestMs: 0, blank: true, layout: [] };
    try {
      const s = await openSession(item, { ...opts, aspect, width: 480 });
      const fps = opts.fps ?? 10;
      const n = Math.max(2, Math.ceil(s.built.duration * fps) + 1);
      for (let i = 0; i < n; i++) {
        const t = Math.min(s.built.duration, i / fps);
        const f = s.runner.frame(t);
        r.frames++;
        r.slowestMs = Math.max(r.slowestMs, f.ms);
        if (f.svg.replace(/<g[^>]*>|<\/g>|\s+/g, "")) r.blank = false;
        for (const w of f.warnings) if (!r.warnings.includes(w)) r.warnings.push(w);
        // Parse a handful of frames the way a render would (catches unescaped text, broken tags).
        if (i % Math.max(1, Math.floor(n / 4)) === 0 || i === n - 1) {
          try {
            const doc = frameDocument(s.built.program, f, 480, Math.round((480 * s.built.program.height) / s.built.program.width));
            new Resvg(doc, { font: { fontFiles: fontFilesForDocument(doc), loadSystemFonts: false } });
          } catch (err) {
            r.errors.push(`at ${t.toFixed(2)} s the frame's SVG does not parse: ${String((err as Error).message).slice(0, 160)}`);
            break;
          }
        }
      }
      for (const w of s.warnings) if (!r.warnings.includes(w)) r.warnings.push(w);
      if (r.blank) r.errors.push("the graphic draws nothing at any time");
      // The layout audit: on frames that parsed, and not on scenes drawn elsewhere (three.js on the GPU route).
      if (opts.layout !== false && !r.errors.length && !r.blank) {
        try {
          const p = s.built.program;
          r.layout = auditProgram(
            { program: p, duration: s.built.duration, frame: (t) => s.runner.frame(t), document: (f, w, h) => frameDocument(p, f, w, h, { background: null }) },
            // Anything not full-frame is drawn over video: its bare text has to read on bright and on dark footage.
            { allow: item.audit?.allow, video: item.placement !== "full" },
          ).findings;
          if (opts.strictLayout) for (const f of r.layout) if (f.level === "warning") r.errors.push(`layout [${f.code}] at ${f.at.toFixed(2)} s: ${f.message}`);
        } catch (err) {
          r.warnings.push(`the layout audit could not read this graphic: ${String((err as Error).message ?? err).slice(0, 120)}`);
        }
      }
    } catch (err) {
      r.errors.push(String((err as Error).message ?? err));
    }
    r.ok = r.errors.length === 0;
    reports.push(r);
  }
  return { ref: item.ref, ok: reports.every((r) => r.ok), aspects: reports };
}

/** A check report in a few lines. */
export function describeReport(rep: CheckReport): string {
  const lines = [`${rep.ref}: ${rep.ok ? "ok" : "problems"}`];
  for (const a of rep.aspects) {
    lines.push(`  ${a.aspect}: ${a.ok ? "ok" : "FAILED"} · ${a.frames} frames · slowest ${a.slowestMs.toFixed(1)} ms`);
    for (const e of a.errors) lines.push(`    error: ${e}`);
    for (const w of a.warnings) lines.push(`    warning: ${w}`);
    if (a.layout.length) lines.push(describeFindings(a.layout));
  }
  return lines.join("\n");
}

export interface CaptionCost {
  ref: string;
  /** The middle of the sampled frames' times (program + resvg), ms. */
  medianMs: number;
  /** The slowest sampled frame, ms. */
  slowestMs: number;
  frames: number;
}

/**
 * What a caption look costs per frame where an editor uses it: `frames` frames spread over the words, each run and
 * drawn by resvg at 1080 × 1920 on this core. Compare `medianMs` with CAPTION_FRAME_MS.
 */
export async function captionFrameCost(item: MotionItem, opts: BuildOptions & { frames?: number } = {}): Promise<CaptionCost> {
  const s = await openSession(item, { aspect: "9:16", ...opts, width: 1080 });
  const n = Math.max(3, opts.frames ?? 12);
  const words = s.built.program.words ?? [];
  const from = words.length ? words[0]!.s : 0;
  const to = words.length ? Math.min(s.built.duration, words[words.length - 1]!.e) : s.built.duration;
  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = from + ((to - from) * (i + 0.5)) / n;
    const a = performance.now();
    const f = s.runner.frame(t);
    const doc = frameDocument(s.built.program, f, s.width, s.height, { background: null });
    new Resvg(doc, resvgOptions(fontFilesForDocument(doc), s.width)).render();
    times.push(performance.now() - a);
  }
  times.sort((a, b) => a - b);
  return { ref: item.ref, medianMs: times[Math.floor(times.length / 2)]!, slowestMs: times[times.length - 1]!, frames: n };
}
