/**
 * Lint for a graphic spec: its shape, what it draws, its props, motion, aspect, length and media — and the
 * program inside it. Pure: the files a spec points at are checked through hooks the caller gives (the Node
 * entry checks the disk; a page can check its own uploads), and skipped when there are none.
 */
import { ALL_STYLES } from "../engine.js";
import { normalizeMotion } from "../kit.js";
import { type MotionItem, parseAspect, resolveProps } from "../pack.js";
import { type SpecIssue, parseSpec } from "../spec.js";
import { JsonError, locateJson } from "./json.js";
import { type ProgramLintOptions, lintProgram } from "./program.js";
import { type LintFinding, type LintResult, finding, resultOf } from "./result.js";
import { closest } from "./scan.js";

/** What lint needs to know about an item: the SDK library's items, the registry's, or Node's packs all fit. */
export type LintItem = Pick<MotionItem, "ref" | "props"> & Partial<Pick<MotionItem, "id" | "parts" | "aspects" | "duration">>;

export interface SpecLintOptions {
  /** The spec's file name, for findings. */
  file?: string;
  /**
   * The item a spec's `item` names. Return the item, a message saying why there is none, or undefined to
   * skip the item checks. Without this (or `items`), item checks are skipped.
   */
  item?: (ref: string) => LintItem | string | undefined;
  /** The items to look `item` up in (by ref, then id), when `item` is not given. */
  items?: readonly LintItem[];
  /** Whether a path the spec gives (relative to the spec) is there. Without it, file checks are skipped. */
  exists?: (path: string) => boolean;
  /** The text of the program file the spec's `program` names, to lint it too. */
  readProgram?: (path: string) => string | undefined;
  /** What to call the program file in its findings (default: the path as the spec gives it). */
  programFile?: (path: string) => string;
  /** Style names to accept (default: Volito's built-in styles). */
  styles?: readonly string[];
  /** Passed to the program lint (syntax checking). */
  parse?: ProgramLintOptions["parse"];
}

/** What a 0.6–0.8 film file is told. */
const FILM_ARCHIVED = "This is a film file (it has \"scenes\"). Film files were archived in Volito 0.9: a long piece is one program whose scenes the director's kit puts in order (D.scenes). volito@0.8 still renders film files.";

const isUrl = (s: string) => /^(https?:|data:)/i.test(s);

/** Lint a spec, given as JSON text (findings get lines) or as a parsed object. */
export function lintSpec(input: string | unknown, opts: SpecLintOptions = {}): LintResult {
  const file = opts.file;
  const out: LintFinding[] = [];
  let doc: unknown = input;
  let where: (path: string) => Partial<LintFinding> = (path) => ({ ...(file ? { file } : {}), ...(path ? { path } : {}) });
  if (typeof input === "string") {
    try {
      const located = locateJson(input);
      doc = located.value;
      const lines = [0];
      for (let k = 0; k < input.length; k++) if (input[k] === "\n") lines.push(k + 1);
      const lc = (index: number) => {
        let line = 0;
        while (line + 1 < lines.length && lines[line + 1]! <= index) line++;
        return { line: line + 1, column: index - lines[line]! + 1 };
      };
      where = (path) => {
        // The closest path that has a position: "props.title.x" falls back to "props.title", then "props".
        let p = path;
        while (p && !located.at.has(p)) p = p.includes(".") ? p.slice(0, p.lastIndexOf(".")) : "";
        return { ...(file ? { file } : {}), ...(path ? { path } : {}), ...lc(located.at.get(p) ?? 0) };
      };
    } catch (e) {
      const index = e instanceof JsonError ? e.index : 0;
      const before = input.slice(0, index);
      const line = before.split("\n").length;
      out.push(finding("spec-json", `Not valid JSON: ${(e as Error).message}.`, { ...(file ? { file } : {}), line, column: index - before.lastIndexOf("\n") }));
      return resultOf(out);
    }
  }

  if (doc && typeof doc === "object" && !Array.isArray(doc) && Array.isArray((doc as { scenes?: unknown }).scenes)) {
    out.push(finding("spec-film", FILM_ARCHIVED, where("scenes")));
    return resultOf(out);
  }
  const { spec, errors } = parseSpec(doc);
  if (!spec) {
    for (const issue of errors) out.push(shapeFinding(issue, where));
    return resultOf(out);
  }

  const has = (p: string) => !opts.exists || isUrl(p) || opts.exists(p);
  if (spec.sound !== undefined && spec.sound !== false) out.push(finding("spec-sound", "sound is ignored: Volito stopped synthesising sound in 0.10.", where("sound")));
  if (spec.style) {
    if (/\.(md|markdown|txt)$/i.test(spec.style)) {
      if (!has(spec.style)) out.push(finding("spec-file", `No DESIGN.md at ${spec.style} (paths are relative to the spec).`, where("style")));
    } else {
      const styles = opts.styles ?? ALL_STYLES.map((s) => s.name);
      if (!styles.includes(spec.style)) {
        const near = closest(spec.style, styles);
        out.push(finding("spec-style", near ? `No built-in style "${spec.style}" — did you mean "${near}"?` : `No built-in style "${spec.style}".`, where("style")));
      }
    }
  }
  if (typeof spec.words === "string" && !has(spec.words)) out.push(finding("spec-file", `No transcript at ${spec.words}.`, where("words")));
  for (const [name, src] of Object.entries(spec.images ?? {})) if (!has(src)) out.push(finding("spec-file", `No picture at ${src}.`, where(`images.${name}`)));
  for (const [name, src] of Object.entries(spec.media ?? {})) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,79}$/.test(name)) out.push(finding("spec-media-name", `"${name}" is not a name a program can ask for.`, where(`media.${name}`)));
    if (!has(src)) out.push(finding("spec-file", `No file at ${src} for media "${name}".`, where(`media.${name}`)));
  }
  const mediaNames = [...Object.keys(spec.images ?? {}), ...Object.keys(spec.media ?? {})];
  (spec.audio ?? []).forEach((t, i) => {
    const src = typeof t === "string" ? t : t.src;
    if (!mediaNames.includes(src) && !has(src)) out.push(finding("spec-file", `No audio at ${src}, and no media by that name.`, where(`audio.${i}`)));
  });
  if (typeof spec.duration === "string" && spec.media?.[spec.duration] === undefined) {
    out.push(finding("spec-duration", `duration "${spec.duration}" names no media (${Object.keys(spec.media ?? {}).join(", ") || "the spec has none"}).`, { ...where("duration"), severity: "error" }));
  }
  let aspect: string | undefined;
  if (spec.aspect) {
    try {
      const a = parseAspect(spec.aspect);
      if (typeof a === "string") aspect = a;
    } catch (e) {
      out.push(finding("spec-aspect", (e as Error).message, { ...where("aspect"), severity: "error" }));
    }
  }

  // What it draws.
  const programOpts = (): ProgramLintOptions => ({ media: mediaNames, data: Object.keys(spec.props ?? {}), ...(opts.parse !== undefined ? { parse: opts.parse } : {}) });
  if (spec.code?.trim()) {
    const base = where("code");
    for (const f of lintProgram(spec.code, programOpts()).findings) {
      const { file: _f, line, column: _c, ...rest } = f;
      out.push({ ...rest, ...base, path: "code", message: line ? `${f.message} (line ${line} of the code)` : f.message });
    }
  } else if (spec.program) {
    if (!has(spec.program)) out.push(finding("spec-item", `No program at ${spec.program} (paths are relative to the spec).`, where("program")));
    else {
      const text = opts.readProgram?.(spec.program);
      if (text !== undefined) out.push(...lintProgram(text, { ...programOpts(), file: opts.programFile?.(spec.program) ?? spec.program }).findings);
    }
  } else if (spec.item) {
    const item = findLintItem(spec.item, opts);
    if (typeof item === "string") out.push(finding("spec-item", item, where("item")));
    else if (item) itemChecks(spec, item, aspect, out, where, has);
  }
  return resultOf(out);
}

function shapeFinding(issue: SpecIssue, where: (path: string) => Partial<LintFinding>): LintFinding {
  if (issue.path === "volito") return finding("spec-version", issue.message, where(issue.path));
  if (/give (item, program or code|only one of item, program and code)/.test(issue.message)) return finding("spec-source", issue.message.replace(/^give/, "Give"), where(""));
  const unknown = /^unknown fields? "([^"]+)"/.exec(issue.message);
  const path = unknown ? (issue.path ? `${issue.path}.${unknown[1]}` : unknown[1]!) : issue.path;
  return finding("spec-field", `${issue.path && !unknown ? `${issue.path}: ` : ""}${issue.message}`, where(path));
}

function findLintItem(ref: string, opts: SpecLintOptions): LintItem | string | undefined {
  if (opts.item) return opts.item(ref);
  if (!opts.items) return undefined;
  const r = ref.trim();
  const hit = opts.items.find((i) => i.ref === r) ?? opts.items.filter((i) => i.id === r).at(0);
  if (hit) return hit;
  const near = closest(r, opts.items.map((i) => i.ref)) ?? closest(r, opts.items.map((i) => i.id ?? i.ref));
  return near ? `No item "${r}" — did you mean ${near}?` : `No item "${r}".`;
}

function itemChecks(spec: NonNullable<ReturnType<typeof parseSpec>["spec"]>, item: LintItem, aspect: string | undefined, out: LintFinding[], where: (path: string) => Partial<LintFinding>, has: (p: string) => boolean) {
  if (aspect && item.aspects?.length && !item.aspects.includes(aspect as never)) out.push(finding("spec-aspect", `${item.ref} is designed for ${item.aspects.join(", ")}; ${aspect} may not lay out well.`, where("aspect")));
  if (typeof spec.duration === "number" && item.duration) {
    const { min, max } = item.duration;
    if ((min !== undefined && spec.duration < min) || (max !== undefined && spec.duration > max)) out.push(finding("spec-duration", `${item.ref} is designed for ${min ?? 0}–${max ?? "∞"} s; ${spec.duration} s will be clamped or look rushed.`, where("duration")));
  }
  const props = spec.props ?? {};
  for (const [name, p] of Object.entries(item.props)) {
    const v = props[name];
    if (p.type === "image" && typeof v === "string" && v.trim() && !has(v.trim())) out.push(finding("spec-file", `No image at ${v} for ${name}.`, where(`props.${name}`)));
  }
  for (const w of resolveProps(item, props).warnings) {
    const m = /^unknown prop "([^"]+)"/.exec(w) ?? /^([A-Za-z0-9_]+) /.exec(w);
    const name = m?.[1];
    const near = w.startsWith("unknown prop") && name ? closest(name, Object.keys(item.props)) : undefined;
    out.push(finding("spec-prop", `${w}${near ? ` — did you mean "${near}"?` : ""}`, where(name ? `props.${name}` : "props")));
  }
  const parts = Object.keys(item.parts ?? {});
  for (const w of normalizeMotion({ parts: spec.motion as never, mood: spec.mood, seed: spec.seed, speed: spec.speed }, parts).warnings) {
    const part = /unknown part "([^"]+)"/.exec(w)?.[1] ?? /^([^.:\s]+)[.:]/.exec(w)?.[1];
    out.push(finding("spec-motion", w, where(part ? `motion.${part}` : "motion")));
  }
}
