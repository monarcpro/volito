/**
 * A scanner for program source that keeps every character where it was, so a finding can say its line and
 * column. It blanks what is not code (comments, the inside of strings, template text, regular expressions),
 * collects the string literals and template text with their positions (the markup a frame returns lives
 * there), and marks which braces open a function body, so a rule can tell code that runs once (the top
 * level) from code that runs every frame. It is a scanner, not a parser: good enough for lint rules,
 * which only ever warn on what it finds.
 */

export interface Literal {
  /** The text between the quotes (escapes kept as written). */
  text: string;
  /** Index of the first character of text in the source. */
  start: number;
  /** True for a piece of template text (between ` and ${, or } and `). */
  template: boolean;
}

export interface Scanned {
  src: string;
  /** The source with comments, string and template text and regex bodies blanked: same length, same lines. */
  code: string;
  literals: Literal[];
  /** Function bodies: the index of their { and their }. */
  bodies: Array<{ open: number; close: number }>;
  /** Index of the first character of each line. */
  lineStarts: number[];
}

const BLOCK_WORDS = new Set(["if", "for", "while", "switch", "catch", "with"]);
const REGEX_AFTER_WORDS = new Set(["return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "instanceof", "yield", "await"]);

export function scan(src: string): Scanned {
  const n = src.length;
  const out: string[] = new Array(n);
  const literals: Literal[] = [];
  const bodies: Array<{ open: number; close: number }> = [];
  // Braces: what each open one is ("fn" a function body, "tpl" a template ${, "other" a block or object).
  const braces: Array<{ kind: "fn" | "tpl" | "other"; at: number }> = [];
  // Parens: the word just before each open one, so `if (…) {` is told from `name(…) {`.
  const parens: string[] = [];
  let lastParenWord = "";
  // The last significant thing written: a character, or a word.
  let prevChar = "";
  let prevWord = "";

  const blank = (from: number, to: number) => {
    for (let k = from; k < to; k++) out[k] = src[k] === "\n" ? "\n" : " ";
  };
  const keep = (k: number) => {
    out[k] = src[k]!;
  };
  const wordBefore = (): string => prevWord;

  let i = 0;
  const templateText = (from: number): number => {
    // From just after ` (or the } that ends a ${…}), up to the closing ` or the next ${.
    let k = from;
    while (k < n && src[k] !== "`" && !(src[k] === "$" && src[k + 1] === "{")) k += src[k] === "\\" ? 2 : 1;
    k = Math.min(k, n);
    if (k > from) literals.push({ text: src.slice(from, k), start: from, template: true });
    blank(from, k);
    return k;
  };

  while (i < n) {
    const ch = src[i]!;
    const next = src[i + 1];
    if (ch === "/" && next === "/") {
      let k = i;
      while (k < n && src[k] !== "\n") k++;
      blank(i, k);
      i = k;
      continue;
    }
    if (ch === "/" && next === "*") {
      const end = src.indexOf("*/", i + 2);
      const k = end < 0 ? n : end + 2;
      blank(i, k);
      i = k;
      continue;
    }
    if (ch === '"' || ch === "'") {
      let k = i + 1;
      while (k < n && src[k] !== ch && src[k] !== "\n") k += src[k] === "\\" ? 2 : 1;
      k = Math.min(k, n);
      literals.push({ text: src.slice(i + 1, k), start: i + 1, template: false });
      keep(i);
      blank(i + 1, k);
      if (k < n && src[k] === ch) keep(k);
      i = k + 1;
      prevChar = '"';
      prevWord = "";
      continue;
    }
    if (ch === "`") {
      keep(i);
      const k = templateText(i + 1);
      if (src[k] === "$") {
        out[k] = "$";
        out[k + 1] = "{";
        braces.push({ kind: "tpl", at: k + 1 });
        i = k + 2;
        prevChar = "{";
        prevWord = "";
      } else {
        if (k < n) keep(k);
        i = k + 1;
        prevChar = '"';
        prevWord = "";
      }
      continue;
    }
    if (ch === "/" && regexAllowed(prevChar, prevWord)) {
      // A regular expression literal: to the closing / (not one inside [...]), then its flags.
      let k = i + 1;
      let inClass = false;
      while (k < n && src[k] !== "\n") {
        const c = src[k]!;
        if (c === "\\") {
          k += 2;
          continue;
        }
        if (c === "[") inClass = true;
        else if (c === "]") inClass = false;
        else if (c === "/" && !inClass) break;
        k++;
      }
      if (src[k] === "/") {
        keep(i);
        blank(i + 1, k);
        keep(k);
        k++;
        while (k < n && /[a-z]/i.test(src[k]!)) keep(k++);
        i = k;
        prevChar = '"';
        prevWord = "";
        continue;
      }
      // Not a regex after all (no closing / on the line): a division.
    }
    if (/[A-Za-z0-9_$]/.test(ch)) {
      // A word or a number: either way, a / after it divides.
      let k = i;
      while (k < n && /[\w$]/.test(src[k]!)) keep(k++);
      prevWord = src.slice(i, k);
      prevChar = "w";
      i = k;
      continue;
    }
    if (/\s/.test(ch)) {
      keep(i);
      i++;
      continue;
    }
    keep(i);
    if (ch === "(") {
      parens.push(prevChar === "w" ? wordBefore() : "");
    } else if (ch === ")") {
      lastParenWord = parens.pop() ?? "";
    } else if (ch === "{") {
      let kind: "fn" | "other" = "other";
      if (prevChar === ")") kind = BLOCK_WORDS.has(lastParenWord) ? "other" : "fn";
      else if (prevChar === ">" && src[i - 1 - trailingSpace(src, i)] === ">" && src[i - 2 - trailingSpace(src, i)] === "=") kind = "fn";
      braces.push({ kind, at: i });
    } else if (ch === "}") {
      const b = braces.pop();
      if (b?.kind === "tpl") {
        // The end of a ${…}: back into the template's text.
        const k = templateText(i + 1);
        if (src[k] === "$") {
          out[k] = "$";
          out[k + 1] = "{";
          braces.push({ kind: "tpl", at: k + 1 });
          i = k + 2;
          prevChar = "{";
          prevWord = "";
        } else {
          if (k < n) keep(k);
          i = k + 1;
          prevChar = '"';
          prevWord = "";
        }
        continue;
      }
      if (b?.kind === "fn") bodies.push({ open: b.at, close: i });
    }
    prevChar = ch;
    prevWord = "";
    i++;
  }
  for (const b of braces) if (b.kind === "fn") bodies.push({ open: b.at, close: n });
  for (let k = 0; k < n; k++) if (out[k] === undefined) out[k] = src[k] === "\n" ? "\n" : " ";
  const code = out.join("");
  const lineStarts = [0];
  for (let k = 0; k < n; k++) if (src[k] === "\n") lineStarts.push(k + 1);
  bodies.sort((a, b) => a.open - b.open);
  return { src, code, literals, bodies, lineStarts };
}

/** Spaces (and newlines) just before index i. */
function trailingSpace(src: string, i: number): number {
  let k = 0;
  while (i - 1 - k >= 0 && /\s/.test(src[i - 1 - k]!)) k++;
  return k;
}

function regexAllowed(prevChar: string, prevWord: string): boolean {
  if (prevChar === "w") return REGEX_AFTER_WORDS.has(prevWord);
  if (prevChar === "") return true;
  if (prevChar === ")" || prevChar === "]" || prevChar === "}" || prevChar === '"') return false;
  return true;
}

/** 1-based line and column of an index. */
export function lineCol(s: Pick<Scanned, "lineStarts">, index: number): { line: number; column: number } {
  let lo = 0;
  let hi = s.lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (s.lineStarts[mid]! <= index) lo = mid;
    else hi = mid - 1;
  }
  return { line: lo + 1, column: index - s.lineStarts[lo]! + 1 };
}

/** The source line an index is on, trimmed, for a finding's snippet. */
export function lineText(s: Pick<Scanned, "src" | "lineStarts">, index: number): string {
  const { line } = lineCol(s, index);
  const start = s.lineStarts[line - 1]!;
  const end = line < s.lineStarts.length ? s.lineStarts[line]! - 1 : s.src.length;
  const text = s.src.slice(start, end).trim();
  return text.length > 160 ? `${text.slice(0, 157)}…` : text;
}

/** Whether an index sits inside some function's body (code that runs when called, not once at load). */
export function inFunction(s: Pick<Scanned, "bodies">, index: number): boolean {
  for (const b of s.bodies) {
    if (b.open > index) break;
    if (index > b.open && index < b.close) return true;
  }
  return false;
}

/** The body of the function whose { is the first one after index `from` (skipping its parameter list). */
export function bodyAfter(s: Scanned, from: number): { open: number; close: number } | undefined {
  return s.bodies.find((b) => b.open >= from);
}

/** Edit distance, for "did you mean". */
export function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length]!;
}

/** The closest of `names` to `word`, if it is close enough to be a typo. */
export function closest(word: string, names: Iterable<string>): string | undefined {
  let best: string | undefined;
  let dist = Math.max(2, Math.floor(word.length / 3)) + 1;
  for (const name of names) {
    const d = editDistance(word.toLowerCase(), name.toLowerCase());
    if (d < dist) {
      dist = d;
      best = name;
    }
  }
  return best;
}
