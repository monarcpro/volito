/**
 * Lint for an item: its item.json against what every item needs, its frame.js (and the pack's shared helpers)
 * as a program, and the props and parts it declares against what the code reads.
 */
import { type ItemManifest, manifestProblems } from "../pack.js";
import { JsonError, locateJson } from "./json.js";
import { type ProgramLintOptions, lintProgram } from "./program.js";
import { type LintFinding, type LintResult, finding, resultOf } from "./result.js";
import { scan } from "./scan.js";

export interface ItemLintOptions {
  /** What to call item.json and frame.js in findings (default "item.json", "frame.js"). */
  manifestFile?: string;
  frameFile?: string;
  /** The helpers the item's code is built with (a pack's shared file, or the item's own shared.js). */
  shared?: string;
  sharedFile?: string;
  parse?: ProgramLintOptions["parse"];
}

/** Lint an item from its manifest (JSON text, so findings get lines, or an object) and its frame code. */
export function lintItem(manifest: string | Partial<ItemManifest>, frame: string | undefined, opts: ItemLintOptions = {}): LintResult {
  const manifestFile = opts.manifestFile ?? "item.json";
  const frameFile = opts.frameFile ?? "frame.js";
  const out: LintFinding[] = [];
  let m: Partial<ItemManifest> = {};
  let line = (_path: string): Partial<LintFinding> => ({ file: manifestFile });
  if (typeof manifest === "string") {
    try {
      const located = locateJson(manifest);
      m = (located.value ?? {}) as Partial<ItemManifest>;
      line = (path) => {
        const index = located.at.get(path) ?? located.at.get(path.split(".")[0]!) ?? 0;
        const before = manifest.slice(0, index);
        return { file: manifestFile, ...(path ? { path } : {}), line: before.split("\n").length, column: index - before.lastIndexOf("\n") };
      };
    } catch (e) {
      const index = e instanceof JsonError ? e.index : 0;
      const before = manifest.slice(0, index);
      out.push(finding("item-manifest", `Not valid JSON: ${(e as Error).message}.`, { file: manifestFile, line: before.split("\n").length, column: index - before.lastIndexOf("\n") }));
      return resultOf(out);
    }
  } else m = manifest ?? {};

  for (const problem of manifestProblems(m)) {
    const field = /^prop "([^"]+)"/.exec(problem)?.[1];
    const path = field ? `props.${field}` : (/^(id|name|description|category|placement|duration|aspect|library|on|states)\b/.exec(problem)?.[1] ?? "").replace(/^aspect$/, "aspects").replace(/^library$/, "libs");
    out.push(finding("item-manifest", problem, line(path)));
  }

  if (frame === undefined) {
    out.push(finding("item-frame", "The item has no frame.js.", { file: frameFile }));
    return resultOf(out);
  }
  const parse = opts.parse !== undefined ? { parse: opts.parse } : {};
  out.push(...lintProgram(frame, { file: frameFile, ...parse }).findings);
  if (opts.shared?.trim()) out.push(...lintProgram(opts.shared, { file: opts.sharedFile ?? "shared.js", helpers: true, ...parse }).findings.filter((f) => f.code !== "program-empty"));

  // Props and parts the code never names.
  const code = `${opts.shared ?? ""}\n${frame}`;
  const s = scan(code);
  const words = new Set(s.code.match(/[A-Za-z_$][\w$]*/g) ?? []);
  const texts = s.literals.map((l) => l.text).join("\n");
  // A numbered prop (image1 … image8) is read when its stem is: the code builds the name ("image" + i).
  const stems = new Set(s.literals.map((l) => l.text.trim()).filter((t) => /^[A-Za-z][\w-]*$/.test(t)));
  for (const name of Object.keys(m.props ?? {})) {
    const stem = /^(.*?[A-Za-z])\d+$/.exec(name)?.[1];
    if (stem && (stems.has(stem) || [...stems].some((t) => t.endsWith(stem)))) continue;
    if (!words.has(name) && !new RegExp(`\\b${name}\\b`).test(texts)) out.push(finding("item-prop-unused", `The prop "${name}" is never read by the code.`, line(`props.${name}`)));
  }
  // A part is drawn by its name as a string: M.part("name", …), M.text("name", …), or a name in a list the code
  // draws from. A variable or a prop that happens to share the name draws nothing, so it does not count.
  const named = new Set(s.literals.filter((l) => !l.template).map((l) => l.text));
  const templates = s.literals.filter((l) => l.template).map((l) => l.text).join("\n");
  for (const name of Object.keys(m.parts ?? {})) {
    const stem = /^(.*?[A-Za-z])\d+$/.exec(name)?.[1];
    const inTemplate = new RegExp(`(^|[^\\w-])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\w-]|$)`).test(templates);
    if (named.has(name) || (stem && named.has(stem)) || inTemplate) continue;
    out.push(finding("item-part-unused", `The part "${name}" is never drawn: no M.part("${name}", …) or M.text("${name}", …) in the code.`, line(`parts.${name}`)));
  }
  return resultOf(out);
}
