/**
 * Lint for a frame program: the mistakes that make a render fail, draw differently every time, or draw
 * something other than what was written — found before anything runs, each with its line and column.
 */
import { CUT_KINDS } from "../cuts.js";
import { DIRECTIONS, EASES, HITS, IDLES, MOVES, MOVE_ALIASES, ORDERS, ORIGINS, SPLITS } from "../motion-names.js";
import { BUNDLED_FONTS, GENERIC_FONTS, HELPER_HINTS, RUNTIME_HELPERS, SANDBOX_NAMES } from "./names.js";
import { type LintFinding, type LintResult, finding, resultOf } from "./result.js";
import { type Literal, type Scanned, closest, inFunction, lineCol, lineText, scan } from "./scan.js";

/** How long a program may be, in characters (the same limit Volito runs programs under). */
export const PROGRAM_LENGTH_LIMIT = 400_000;

export interface ProgramLintOptions {
  /** The file name to put on findings. */
  file?: string;
  /** Media names the program may ask for (a spec's `images` and `media`). When given, other names are errors. */
  media?: readonly string[];
  /** The data the program is given (a spec's `props`). When given, reading anything else is noted. */
  data?: readonly string[];
  /** More font families to accept, beyond the ones Volito ships. */
  fonts?: readonly string[];
  /**
   * Parse the code for syntax errors. The Node entry passes one built on node:vm, which knows the line;
   * by default the browser's Function constructor is tried (it never runs the code), and skipped where a
   * page's content security policy forbids it. Pass false to skip.
   */
  parse?: ((code: string) => SyntaxProblem | null) | false;
  /** A file of helpers (an item's shared.js): it needs no frame function of its own. */
  helpers?: boolean;
}

export interface SyntaxProblem {
  message: string;
  line?: number;
  column?: number;
}

const HELPERS = new Set<string>(RUNTIME_HELPERS);
const FONTS = new Map<string, string>([...BUNDLED_FONTS, ...GENERIC_FONTS].map((f) => [f.toLowerCase(), f]));
const EASE_FORM = /^(spring\(\s*[\d.]+\s*,\s*[\d.]+\s*\)|steps\(\s*\d+\s*\)|cubic\(\s*[-\d.]+\s*,\s*[-\d.]+\s*,\s*[-\d.]+\s*,\s*[-\d.]+\s*\))$/;

/** Lint one program. */
export function lintProgram(code: string, opts: ProgramLintOptions = {}): LintResult {
  const src = String(code ?? "");
  // A ``` fence around it all is stripped before it runs: blank its lines (keeping every position) before scanning.
  const fence = /^\s*```[a-zA-Z]*[ \t]*\n/.exec(src);
  const s = scan(fence ? blankFence(src) : src);
  const out: LintFinding[] = [];
  const file = opts.file;
  const at = (index: number) => ({ ...(file ? { file } : {}), ...lineCol(s, index), snippet: lineText(s, index) });
  const add = (rule: string, message: string, index: number, extra: Partial<LintFinding> = {}) => out.push(finding(rule, message, { ...at(index), ...extra }));

  if (!s.code.trim()) {
    out.push(finding("program-empty", "The program is empty.", file ? { file } : {}));
    return resultOf(out);
  }
  if (src.length > PROGRAM_LENGTH_LIMIT) out.push(finding("program-too-long", `The program is ${src.length.toLocaleString("en")} characters; Volito runs programs up to ${PROGRAM_LENGTH_LIMIT.toLocaleString("en")}.`, file ? { file, line: 1, column: 1 } : {}));

  // What Volito strips before running: a ``` fence around it all, `export`, and import lines.
  if (fence) add("markdown-fence", "The program is wrapped in a ``` fence.", fence[0].indexOf("`"));
  const importLines = new Set<number>();
  for (const m of s.code.matchAll(/^[ \t]*import\b(?!\s*\()[^\n]*/gm)) {
    importLines.add(lineCol(s, m.index).line);
    add("module-import", "import lines are removed before the program runs, so what this one brings in is undefined.", m.index + m[0].search(/\S/));
  }

  syntax(s.src, s, opts, out, file, importLines);

  // The frame function: where it is, its parameters, its body.
  const decl = /\b(async\s+)?function\s*(\*)?\s*frame\s*\(/.exec(s.code);
  const expr = decl ? null : /\b(?:const|let|var)\s+frame\s*=\s*(async\b)?\s*(function\b\s*\*?\s*\w*\s*)?(\(|[A-Za-z_$][\w$]*\s*=>)/.exec(s.code);
  const runtimeNames = new Set(["$"]);
  if (!decl && !expr) {
    if (!opts.helpers) out.push(finding("frame-missing", "No frame function: define `function frame(t, $)` returning the frame's SVG markup.", file ? { file, line: 1, column: 1 } : {}));
  } else {
    const m = (decl ?? expr)!;
    if (m[1]) add("frame-async", "frame is async, so it returns a promise instead of markup.", m.index);
    if (decl?.[2]) add("frame-async", "frame is a generator, so it returns an iterator instead of markup.", m.index);
    const open = m.index + m[0].length - 1;
    if (s.code[open] === "(") {
      const close = matching(s.code, open);
      const params = s.code.slice(open + 1, close).split(",").map((p) => p.replace(/=.*$/s, "").trim());
      if (params[1] && /^[A-Za-z_$][\w$]*$/.test(params[1])) runtimeNames.add(params[1]);
      // Its body: the { after the parameters (or after =>); an arrow with an expression body returns that.
      let k = close + 1;
      while (/\s/.test(s.code[k] ?? "")) k++;
      if (s.code.startsWith("=>", k)) {
        k += 2;
        while (/\s/.test(s.code[k] ?? "")) k++;
      }
      if (s.code[k] === "{") {
        const body = s.bodies.find((b) => b.open === k);
        if (body && !/\breturn\b/.test(s.code.slice(body.open, body.close))) add("frame-no-return", "frame never returns, so every frame is empty.", m.index);
      }
    }
  }

  sandbox(s, add, importLines);
  helpers(s, runtimeNames, add);
  state(s, add);
  if (/\bfunction\s+sound\s*\(/.test(s.code)) add("sound-function", "function sound($) is never called: Volito stopped synthesising sound in 0.10.", s.code.search(/\bfunction\s+sound\s*\(/));

  const literalAt = new Map<number, Literal>(s.literals.filter((l) => !l.template).map((l) => [l.start, l]));
  const stringAfter = (index: number): Literal | undefined => literalAt.get(index);
  fonts(s, opts, add, stringAfter);
  motion(s, add, stringAfter);
  if (opts.media) media(s, opts.media, add, stringAfter);
  if (opts.data) data(s, opts.data, runtimeNames, add);
  markup(s, add);
  return resultOf(out);
}

/** The source with its opening and closing ``` fence lines blanked. */
function blankFence(src: string): string {
  const lines = src.split("\n");
  const first = lines.findIndex((l) => /^\s*```/.test(l));
  let last = -1;
  for (let k = lines.length - 1; k > first; k--) if (/^\s*```\s*$/.test(lines[k]!)) {
    last = k;
    break;
  }
  for (const k of [first, last]) if (k >= 0) lines[k] = " ".repeat(lines[k]!.length);
  return lines.join("\n");
}

/** The index of the ) that closes the ( at `open`. */
function matching(code: string, open: number): number {
  let depth = 0;
  for (let k = open; k < code.length; k++) {
    const c = code[k];
    if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return k;
  }
  return code.length;
}

function syntax(src: string, s: Scanned, opts: ProgramLintOptions, out: LintFinding[], file: string | undefined, importLines: Set<number>) {
  if (opts.parse === false) return;
  // What Volito strips, blanked (so lines stay where they are): `export` and import lines (the fence already is).
  const lines = src.split("\n");
  for (const n of importLines) lines[n - 1] = "";
  const runnable = lines.join("\n").replace(/^(\s*)export\s+default\s+(?=(async\s+)?function\b)/gm, (_m, sp: string) => sp).replace(/^(\s*)export\s+default\s+/gm, (_m, sp: string) => `${sp}const __default = `).replace(/^(\s*)export\s+(?=function|const|let|var|async|class)/gm, (_m, sp: string) => sp);
  let problem: SyntaxProblem | null = null;
  if (opts.parse) problem = opts.parse(runnable);
  else {
    try {
      // Constructing a function parses its body; it is never called.
      new Function(runnable);
    } catch (e) {
      if (e instanceof SyntaxError) problem = { message: e.message };
      // An EvalError (a page that forbids it) or anything else: no syntax check here.
    }
  }
  if (!problem) return;
  const where = problem.line ? { line: problem.line, column: problem.column ?? 1, snippet: lineText(s, (s.lineStarts[problem.line - 1] ?? 0) + Math.max(0, (problem.column ?? 1) - 1)) } : {};
  out.push(finding("syntax-error", problem.message, { ...(file ? { file } : {}), ...where }));
}

type Add = (rule: string, message: string, index: number, extra?: Partial<LintFinding>) => void;

function sandbox(s: Scanned, add: Add, importLines: Set<number>) {
  for (const [name, why] of Object.entries(SANDBOX_NAMES)) {
    const re = new RegExp(`(^|[^.\\w$])${name.replace(/\$/g, "\\$")}\\b`, "g");
    let reported = 0;
    for (const m of s.code.matchAll(re)) {
      const index = m.index + m[1]!.length;
      if (name === "import" && importLines.has(lineCol(s, index).line)) continue;
      if (reported++ >= 3) break;
      const key = /^\s*:/.test(s.code.slice(index + name.length)) && /[{,]\s*$/.test(s.code.slice(Math.max(0, index - 40), index));
      add("sandbox-global", key ? `"${name}" as a key is refused too: Volito's check sees the name, not what it is. Rename the key.` : `${name} is not available in a frame: ${why}.`, index);
    }
  }
  for (const m of s.code.matchAll(/\bMath\s*\.\s*random\s*\(/g)) add("math-random", "Math.random() draws a different frame on every render.", m.index);
  for (const m of s.code.matchAll(/\bDate\b/g)) add("date", "Date is not available in a frame — time is t.", m.index);
  for (const m of s.code.matchAll(/\bcrypto\s*\.\s*(getRandomValues|randomUUID)\b/g)) add("crypto-random", `crypto.${m[1]} makes frames differ between renders.`, m.index);
}

function helpers(s: Scanned, names: Set<string>, add: Add) {
  for (const rt of names) {
    const esc = rt.replace(/\$/g, "\\$");
    // Names a program sets on $ itself are its own.
    const own = new Set<string>();
    for (const m of s.code.matchAll(new RegExp(`(^|[^\\w$.])${esc}\\s*\\.\\s*([A-Za-z_$][\\w$]*)\\s*=(?!=)`, "g"))) own.add(m[2]!);
    const seen = new Set<string>();
    for (const m of s.code.matchAll(new RegExp(`(^|[^\\w$.])${esc}\\s*\\.\\s*([A-Za-z_$][\\w$]*)`, "g"))) {
      const name = m[2]!;
      if (HELPERS.has(name) || own.has(name) || seen.has(name)) continue;
      seen.add(name);
      const index = m.index + m[1]!.length;
      const hint = HELPER_HINTS[name];
      const near = hint ? undefined : closest(name, HELPERS);
      add("unknown-helper", `${rt}.${name} is not a runtime helper${hint ? ` — ${hint}` : near ? ` — did you mean ${rt}.${near}?` : ""}.`, index);
    }
  }
}

/** Top-level variables a function counts up or adds to: state that drifts when frames render out of order. */
function state(s: Scanned, add: Add) {
  const top = new Map<string, number>();
  for (const m of s.code.matchAll(/\b(?:let|var)\s+/g)) if (!inFunction(s, m.index)) for (const name of declared(s.code, m.index + m[0].length)) top.set(name, m.index);
  if (!top.size) return;
  // Names a function declares for itself (let, const, var, parameters) shadow the top-level ones: skip those.
  const local = new Set<string>();
  for (const m of s.code.matchAll(/\b(?:let|const|var)\s+([A-Za-z_$][\w$]*)/g)) if (inFunction(s, m.index)) local.add(m[1]!);
  for (const b of s.bodies) {
    let k = b.open - 1;
    while (k >= 0 && /\s/.test(s.code[k]!)) k--;
    if (s.code[k] === ">" && s.code[k - 1] === "=") k -= 2;
    while (k >= 0 && /\s/.test(s.code[k]!)) k--;
    if (s.code[k] === ")") {
      let depth = 0;
      let j = k;
      for (; j >= 0; j--) {
        if (s.code[j] === ")") depth++;
        else if (s.code[j] === "(" && --depth === 0) break;
      }
      for (const p of s.code.slice(j + 1, k).matchAll(/[A-Za-z_$][\w$]*/g)) local.add(p[0]);
    } else {
      const w = /([A-Za-z_$][\w$]*)\s*$/.exec(s.code.slice(Math.max(0, k - 40), k + 1));
      if (w) local.add(w[1]!);
    }
  }
  const reported = new Set<string>();
  for (const m of s.code.matchAll(/(\+\+|--)\s*([A-Za-z_$][\w$]*)|(^|[^\w$.])([A-Za-z_$][\w$]*)\s*(\+\+|--|\+=|-=|\*=|\/=|%=|\*\*=)/g)) {
    const name = m[2] ?? m[4]!;
    if (!top.has(name) || local.has(name) || reported.has(name)) continue;
    const index = m[2] ? m.index : m.index + m[3]!.length;
    if (!inFunction(s, index)) continue;
    reported.add(name);
    add("state-across-frames", `${name} is kept between frames and changed in a function (${(m[1] ?? m[5])!.trim()}): frames render out of order and in parallel, so it drifts.`, index);
  }
}

/** The names a let/var list declares, from just after the keyword: `a = 1, b, c = f(x, y)`. */
function declared(code: string, from: number): string[] {
  const names: string[] = [];
  let depth = 0;
  let expectName = true;
  for (let k = from; k < code.length; k++) {
    const c = code[k]!;
    if (expectName && depth === 0) {
      const m = /^\s*([A-Za-z_$][\w$]*)/.exec(code.slice(k, k + 80));
      if (!m) break;
      names.push(m[1]!);
      k += m[0].length - 1;
      expectName = false;
      continue;
    }
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) {
      if (--depth < 0) break;
    } else if (depth === 0 && (c === ";" || (c === "\n" && !/^\s*[,=]/.test(code.slice(k + 1, k + 40))))) break;
    else if (depth === 0 && c === ",") expectName = true;
  }
  return names;
}

function fonts(s: Scanned, opts: ProgramLintOptions, add: Add, stringAfter: (i: number) => Literal | undefined) {
  const extra = new Set((opts.fonts ?? []).map((f) => f.toLowerCase()));
  const check = (stack: string, index: number) => {
    const families = stack.split(",").map((f) => f.trim().replace(/^["']|["']$/g, "").replace(/:\d+$/, "").trim()).filter(Boolean);
    if (!families.length || families.some((f) => f.includes("${") || f.includes("var("))) return;
    if (families.some((f) => FONTS.has(f.toLowerCase()) || extra.has(f.toLowerCase()))) return;
    const near = closest(families[0]!, BUNDLED_FONTS);
    add("font-not-bundled", `${families.join(", ")}: ${families.length > 1 ? "none of these is" : "not"} a font Volito ships${near ? ` — did you mean ${near}?` : ""}.`, index);
  };
  for (const m of s.code.matchAll(/\b(family|fontFamily)\s*:\s*(["'])/g)) {
    const lit = stringAfter(m.index + m[0].length);
    if (lit) check(lit.text, lit.start);
  }
  for (const lit of s.literals) {
    for (const m of lit.text.matchAll(/font-family\s*(?:=\s*["']|:\s*)([^"';>}]+)/g)) check(m[1]!, lit.start + m.index);
  }
}

const MOTION_VALUES: Record<string, { ok: (v: string) => boolean; names: readonly string[] }> = {
  in: { ok: (v) => (MOVES as readonly string[]).includes(MOVE_ALIASES[v] ?? v), names: MOVES },
  out: { ok: (v) => (MOVES as readonly string[]).includes(MOVE_ALIASES[v] ?? v), names: MOVES },
  ease: { ok: (v) => (EASES as readonly string[]).includes(v) || EASE_FORM.test(v), names: EASES },
  outEase: { ok: (v) => (EASES as readonly string[]).includes(v) || EASE_FORM.test(v), names: EASES },
  idle: { ok: (v) => (IDLES as readonly string[]).includes(v), names: IDLES },
  emphasis: { ok: (v) => v.split(/\s*,\s*/).every((h) => (HITS as readonly string[]).includes(h.split("@")[0]!)), names: HITS },
  from: { ok: (v) => (DIRECTIONS as readonly string[]).includes(v), names: DIRECTIONS },
  outFrom: { ok: (v) => (DIRECTIONS as readonly string[]).includes(v), names: DIRECTIONS },
  origin: { ok: (v) => (ORIGINS as readonly string[]).includes(v), names: ORIGINS },
  split: { ok: (v) => (SPLITS as readonly string[]).includes(v), names: SPLITS },
  order: { ok: (v) => (ORDERS as readonly string[]).includes(v), names: ORDERS },
  cut: { ok: (v) => (CUT_KINDS as readonly string[]).includes(v), names: CUT_KINDS },
};

function motion(s: Scanned, add: Add, stringAfter: (i: number) => Literal | undefined) {
  for (const m of s.code.matchAll(/(?:^|[{,\s])(in|out|ease|outEase|idle|emphasis|from|outFrom|origin|split|order|cut)\s*:\s*(["'])/g)) {
    const lit = stringAfter(m.index + m[0].length);
    if (!lit || !lit.text || lit.text.includes("${")) continue;
    const kind = MOTION_VALUES[m[1]!]!;
    const value = lit.text.trim();
    if (kind.ok(value)) continue;
    const near = closest(value.split("@")[0]!, [...kind.names, ...(m[1] === "in" || m[1] === "out" ? Object.keys(MOVE_ALIASES) : [])]);
    add("motion-name", `${m[1]}: "${value}" is not ${m[1] === "cut" ? "a cut" : m[1] === "ease" || m[1] === "outEase" ? "an ease" : m[1] === "in" || m[1] === "out" ? "a move" : `a ${m[1]} the kit knows`}${near ? ` — did you mean "${near}"?` : ""}`, lit.start - 1, {
      fix: `One of: ${kind.names.join(", ")}${m[1] === "ease" || m[1] === "outEase" ? ", spring(f,d), steps(n), cubic(x1,y1,x2,y2)" : ""}.`,
    });
  }
}

function media(s: Scanned, names: readonly string[], add: Add, stringAfter: (i: number) => Literal | undefined) {
  const known = new Set(names);
  const check = (lit: Literal | undefined, what: string) => {
    if (!lit || !lit.text || lit.text.includes("${") || /[/\\]|^[a-z]+:/i.test(lit.text) || known.has(lit.text)) return;
    const near = closest(lit.text, known);
    add("media-name", `${what}("${lit.text}"): the spec has no media by that name${near ? ` — did you mean "${near}"?` : known.size ? ` (it has ${[...known].slice(0, 8).join(", ")})` : " (it has none)"}.`, lit.start - 1);
  };
  for (const m of s.code.matchAll(/\.\s*(video|image|audio|mediaInfo)\s*\(\s*(["'])/g)) check(stringAfter(m.index + m[0].length), `.${m[1]}`);
  for (const m of s.code.matchAll(/\b(threeImage)\s*\(\s*(["'])/g)) check(stringAfter(m.index + m[0].length), m[1]!);
  for (const m of s.code.matchAll(/(?:^|[{,\s])lut\s*:\s*(["'])/g)) check(stringAfter(m.index + m[0].length), "lut: ");
}

function data(s: Scanned, given: readonly string[], runtimeNames: Set<string>, add: Add) {
  const have = new Set(given);
  const seen = new Set<string>();
  const note = (name: string, index: number, rt: string) => {
    if (name.startsWith("__") || have.has(name) || seen.has(name)) return;
    seen.add(name);
    add("data-missing", `reads ${rt}.data.${name}, and the spec gives no props.${name}.`, index);
  };
  for (const rt of runtimeNames) {
    const esc = rt.replace(/\$/g, "\\$");
    for (const m of s.code.matchAll(new RegExp(`(^|[^\\w$.])${esc}\\s*\\.\\s*data\\s*\\.\\s*([A-Za-z_][\\w$]*)`, "g"))) note(m[2]!, m.index + m[1]!.length, rt);
    for (const m of s.code.matchAll(new RegExp(`\\{([^{}]*)\\}\\s*=\\s*${esc}\\s*\\.\\s*data\\b`, "g"))) {
      for (const part of m[1]!.split(",")) {
        const name = part.split(/[:=]/)[0]!.trim();
        if (/^[A-Za-z_][\w$]*$/.test(name)) note(name, m.index, rt);
      }
    }
  }
}

function markup(s: Scanned, add: Add) {
  const seen = new Set<string>();
  const once = (rule: string, key: string) => {
    if (seen.has(`${rule}:${key}`)) return false;
    seen.add(`${rule}:${key}`);
    return true;
  };
  for (const lit of s.literals) {
    const t = lit.text;
    if (!/[<@:(=]/.test(t)) continue;
    for (const m of t.matchAll(/<(animate|animateTransform|animateMotion|animateColor|set)\b/g)) if (once("svg-animation", m[1]!)) add("svg-animation", `<${m[1]}> never plays: each frame is drawn as a still.`, lit.start + m.index);
    for (const m of t.matchAll(/@keyframes\b|(?:^|[\s;{"'])(animation(?:-name)?|transition)\s*:/g)) {
      const what = m[1] ?? "@keyframes";
      if (once("svg-animation", what)) add("svg-animation", `CSS ${what} never plays: each frame is drawn as a still.`, lit.start + m.index);
    }
    for (const m of t.matchAll(/<foreignObject\b/gi)) if (once("foreign-object", "x")) add("foreign-object", "<foreignObject> is not drawn by the renderer.", lit.start + m.index);
    for (const m of t.matchAll(/<script\b/gi)) if (once("script-tag", "x")) add("script-tag", "A <script> in the markup: the frame function is the only code that runs.", lit.start + m.index);
    for (const m of t.matchAll(/(?:(?:xlink:)?href\s*=\s*["']?|url\(\s*["']?|@import\s+["'])(https?:\/\/[^\s"')]+)/gi)) {
      if (once("remote-url", m[1]!)) add("remote-url", `${m[1]!.length > 60 ? `${m[1]!.slice(0, 57)}…` : m[1]} is on the network, and a frame cannot load anything.`, lit.start + m.index);
    }
  }
}

