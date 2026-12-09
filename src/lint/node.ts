/**
 * volito/lint — lint a Volito project on disk: specs, programs, item folders and packs, every finding with
 * its file, line, column, a stable code and a fix. The same rules run in a page from volito/lint/browser.
 *
 *   import { lintProject, shouldBlockRender } from "volito/lint";
 *   const result = lintProject("./graphics");
 *   if (shouldBlockRender(result)) process.exit(1);
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import vm from "node:vm";
import { MOTION_FORMAT, type PackManifest } from "../pack.js";
import { parseSpec } from "../spec.js";
import { type Library, library } from "../node/packs.js";
import { itemOfSpec } from "../node/spec.js";
import { lintItem } from "./item.js";
import { type SyntaxProblem, lintProgram } from "./program.js";
import { type LintFinding, type LintResult, finding, mergeResults, resultOf } from "./result.js";
import { lintSpec } from "./spec.js";

export * from "./index.js";

/** Syntax errors with their line and column, from node:vm (which parses and never runs). */
export function parseWithVm(code: string): SyntaxProblem | null {
  try {
    new vm.Script(code, { filename: "program.js" });
    return null;
  } catch (e) {
    if (!(e instanceof Error) || e.name !== "SyntaxError") return null;
    const stack = e.stack ?? "";
    const line = Number(/program\.js:(\d+)/.exec(stack)?.[1]) || undefined;
    const rows = stack.split("\n");
    const caret = rows.findIndex((r) => /^\s*\^+\s*$/.test(r));
    const column = caret > 0 ? rows[caret]!.indexOf("^") + 1 : undefined;
    return { message: e.message, ...(line ? { line } : {}), ...(column ? { column } : {}) };
  }
}

export type LintedKind = "spec" | "program" | "item" | "pack";

export interface ProjectLintResult extends LintResult {
  /** Each file (or item folder) linted, and how it came out. */
  files: Array<{ file: string; kind: LintedKind; errorCount: number; warningCount: number }>;
}

export interface LintFileOptions {
  /** Where finding paths are relative to (default: the current folder). */
  root?: string;
  /** The library spec items are looked up in (default: the packs Volito ships, plus VOLITO_PACKS). */
  lib?: Library;
}

const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "out", "renders", "coverage", ".volito", ".next", ".turbo", ".cache"]);

/** Lint one thing on disk: a spec (.json), a program (.js), an item folder (item.json + frame.js) or a pack folder. */
export function lintFile(path: string, opts: LintFileOptions = {}): LintResult {
  const abs = resolve(path);
  const root = opts.root ?? process.cwd();
  const show = (p: string) => display(root, p);
  if (!existsSync(abs)) return resultOf([finding("spec-file", `Nothing at ${path}.`, { file: path })]);
  if (statSync(abs).isDirectory()) {
    if (existsSync(join(abs, "pack.json"))) return lintPackDir(abs, show);
    if (existsSync(join(abs, "item.json"))) return lintItemDir(abs, show);
    return lintProject(abs, opts);
  }
  if (/\.json$/i.test(abs)) {
    if (basename(abs) === "item.json") return lintItemDir(dirname(abs), show);
    if (basename(abs) === "pack.json") return lintPackDir(dirname(abs), show);
    return lintSpecFile(abs, show, opts.lib);
  }
  return lintProgram(readFileSync(abs, "utf8"), { file: show(abs), parse: parseWithVm });
}

/**
 * Lint every spec, program, item and pack under a folder. node_modules, .git, build output and hidden
 * folders are skipped; a program a spec names is linted with that spec (its media and props known), not again alone.
 */
export function lintProject(dir = ".", opts: LintFileOptions = {}): ProjectLintResult {
  const root = resolve(opts.root ?? dir);
  const base = resolve(dir);
  const show = (p: string) => display(root, p);
  const specs: string[] = [];
  const programs: string[] = [];
  const items: string[] = [];
  const packs: string[] = [];
  const walk = (d: string, depth: number) => {
    if (existsSync(join(d, "pack.json"))) return void packs.push(d);
    if (existsSync(join(d, "item.json"))) return void items.push(d);
    let entries: string[];
    try {
      entries = readdirSync(d).sort();
    } catch {
      return;
    }
    for (const name of entries) {
      const p = join(d, name);
      let st;
      try {
        st = statSync(p);
      } catch {
        continue;
      }
      if (st.isDirectory()) {
        if (depth < 8 && !SKIP_DIRS.has(name) && !name.startsWith(".")) walk(p, depth + 1);
      } else if (/\.json$/i.test(name) && st.size < 2_000_000 && looksLikeSpec(p)) specs.push(p);
      else if (/\.(m?js)$/i.test(name) && st.size < 2_000_000 && looksLikeProgram(p)) programs.push(p);
    }
  };
  walk(base, 0);

  // Programs a spec names are linted with the spec.
  const named = new Set<string>();
  for (const s of specs) {
    try {
      const doc = JSON.parse(readFileSync(s, "utf8")) as { program?: unknown };
      if (typeof doc.program === "string") named.add(resolve(dirname(s), doc.program));
    } catch {
      // lintSpecFile reports it.
    }
  }
  const files: ProjectLintResult["files"] = [];
  const results: LintResult[] = [];
  const add = (file: string, kind: LintedKind, r: LintResult) => {
    files.push({ file: show(file), kind, errorCount: r.errorCount, warningCount: r.warningCount });
    results.push(r);
  };
  for (const p of packs) add(p, "pack", lintPackDir(p, show));
  for (const i of items) add(i, "item", lintItemDir(i, show));
  for (const s of specs) add(s, "spec", lintSpecFile(s, show, opts.lib));
  for (const p of programs) if (!named.has(p)) add(p, "program", lintProgram(readFileSync(p, "utf8"), { file: show(p), parse: parseWithVm }));
  if (!files.length) results.push(resultOf([finding("project-empty", `No specs, programs or items under ${show(base) || "."}.`, { file: show(base) || "." })]));
  return { ...mergeResults(...results), files };
}

/** Lint files and folders as one result: a folder that is not an item or a pack is linted as a project. */
export function lintPaths(paths: readonly string[], opts: LintFileOptions = {}): ProjectLintResult {
  const root = opts.root ?? process.cwd();
  const files: ProjectLintResult["files"] = [];
  const results: LintResult[] = [];
  for (const p of paths.length ? paths : ["."]) {
    const abs = resolve(p);
    const dir = existsSync(abs) && statSync(abs).isDirectory();
    if (dir && !existsSync(join(abs, "pack.json")) && !existsSync(join(abs, "item.json"))) {
      const r = lintProject(abs, { ...opts, root });
      files.push(...r.files);
      results.push(r);
      continue;
    }
    const r = lintFile(abs, { ...opts, root });
    const kind: LintedKind = dir ? (existsSync(join(abs, "pack.json")) ? "pack" : "item") : /\.json$/i.test(abs) ? (/(^|[\\/])(item|pack)\.json$/.test(abs) ? (/pack\.json$/.test(abs) ? "pack" : "item") : "spec") : "program";
    files.push({ file: display(root, abs), kind, errorCount: r.errorCount, warningCount: r.warningCount });
    results.push(r);
  }
  return { ...mergeResults(...results), files };
}

function display(root: string, p: string): string {
  const r = relative(root, p);
  return !r ? "." : r.startsWith("..") || isAbsolute(r) ? p : r.split(sep).join("/");
}

function looksLikeSpec(p: string): boolean {
  try {
    const head = readFileSync(p, "utf8").slice(0, 4000);
    return /"volito"\s*:/.test(head) || (/"scenes"\s*:\s*\[/.test(head) && /"(film|volito|format)"/.test(head));
  } catch {
    return false;
  }
}

function looksLikeProgram(p: string): boolean {
  try {
    return /\bfunction\s+frame\s*\(|\b(?:const|let|var)\s+frame\s*=/.test(readFileSync(p, "utf8"));
  } catch {
    return false;
  }
}

function lintSpecFile(abs: string, show: (p: string) => string, lib?: Library): LintResult {
  const dir = dirname(abs);
  const text = readFileSync(abs, "utf8");
  const at = (p: string) => (isAbsolute(p) ? p : resolve(dir, p));
  let shared: Library | undefined = lib;
  const programDirs: string[] = [];
  const result = lintSpec(text, {
    file: show(abs),
    exists: (p) => existsSync(at(p)),
    readProgram: (p) => {
      const file = at(p);
      if (statSync(file).isDirectory()) {
        programDirs.push(file);
        return undefined;
      }
      return readFileSync(file, "utf8");
    },
    programFile: (p) => show(at(p)),
    parse: parseWithVm,
    item: (ref) => {
      const { spec } = parseSpec(JSON.parse(text));
      if (!spec) return undefined;
      try {
        shared ??= library();
        return itemOfSpec({ spec: { ...spec, item: ref, program: undefined, code: undefined }, dir }, shared);
      } catch (e) {
        return (e as Error).message;
      }
    },
  });
  // A spec whose program is an item folder: lint the folder as an item.
  return programDirs.length ? mergeResults(result, ...programDirs.map((d) => lintItemDir(d, show))) : result;
}

function lintItemDir(dir: string, show: (p: string) => string, shared?: { code: string; file: string }): LintResult {
  const manifestPath = join(dir, "item.json");
  const framePath = join(dir, "frame.js");
  const ownShared = join(dir, "shared.js");
  const helpers = shared ?? (existsSync(ownShared) ? { code: readFileSync(ownShared, "utf8"), file: show(ownShared) } : undefined);
  return lintItem(readFileSync(manifestPath, "utf8"), existsSync(framePath) ? readFileSync(framePath, "utf8") : undefined, {
    manifestFile: show(manifestPath),
    frameFile: show(framePath),
    ...(helpers ? { shared: helpers.code, sharedFile: helpers.file } : {}),
    parse: parseWithVm,
  });
}

function lintPackDir(dir: string, show: (p: string) => string): LintResult {
  const file = join(dir, "pack.json");
  let manifest: Partial<PackManifest>;
  try {
    manifest = JSON.parse(readFileSync(file, "utf8")) as Partial<PackManifest>;
  } catch (e) {
    return resultOf([finding("item-manifest", `pack.json is not valid JSON: ${(e as Error).message}`, { file: show(file) })]);
  }
  const out: LintFinding[] = [];
  if (manifest.format !== MOTION_FORMAT) out.push(finding("item-manifest", `pack.json: format ${String(manifest.format)} — this Volito reads format ${MOTION_FORMAT}.`, { file: show(file) }));
  const shared = manifest.shared && existsSync(join(dir, manifest.shared)) ? { code: readFileSync(join(dir, manifest.shared), "utf8"), file: show(join(dir, manifest.shared)) } : undefined;
  if (manifest.shared && !shared) out.push(finding("item-manifest", `pack.json names a shared file ${manifest.shared} that is not there.`, { file: show(file) }));
  const results: LintResult[] = [resultOf(out)];
  for (const id of manifest.items ?? []) {
    const itemDir = join(dir, id);
    if (!existsSync(join(itemDir, "item.json"))) {
      results.push(resultOf([finding("item-manifest", `pack.json lists "${id}", and there is no ${id}/item.json.`, { file: show(file) })]));
      continue;
    }
    const r = lintItemDir(itemDir, show, shared);
    // The pack's shared file is linted once, not with every item.
    results.push(shared ? { ...r, ...resultOf(r.findings.filter((f) => f.file !== shared.file)) } : r);
  }
  if (shared) results.push(lintProgram(shared.code, { file: shared.file, helpers: true, parse: parseWithVm }));
  return mergeResults(...results);
}
