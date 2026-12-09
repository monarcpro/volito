import { type LintSeverity, RULES_BY_CODE } from "./rules.js";

/** One thing lint found. `code` is stable: match on it, not on the message. */
export interface LintFinding {
  code: string;
  severity: LintSeverity;
  message: string;
  /** The file it is in, as it was given (absent for code linted from a string). */
  file?: string;
  /** 1-based line and column in that file. */
  line?: number;
  column?: number;
  /** For a spec: where in the JSON ("props.title", "motion.plate.in"). */
  path?: string;
  /** How to fix it. */
  fix?: string;
  /** The line of source it is on. */
  snippet?: string;
}

export interface LintResult {
  /** No errors (warnings and info do not count). */
  ok: boolean;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  findings: LintFinding[];
}

/** A finding for a rule, with the rule's severity and fix unless given. */
export function finding(code: string, message: string, extra: Partial<LintFinding> = {}): LintFinding {
  const rule = RULES_BY_CODE.get(code);
  if (!rule) throw new Error(`lint: no rule "${code}"`);
  return { code, severity: extra.severity ?? rule.severity, message, ...(rule.fix && extra.fix === undefined ? { fix: rule.fix } : {}), ...strip(extra) };
}

function strip(o: Partial<LintFinding>): Partial<LintFinding> {
  const out: Partial<LintFinding> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined && k !== "severity") (out as Record<string, unknown>)[k] = v;
  return out;
}

const ORDER: Record<LintSeverity, number> = { error: 0, warning: 1, info: 2 };

/** Findings in reading order (file, line, column), with the totals. */
export function resultOf(findings: LintFinding[]): LintResult {
  const sorted = [...findings].sort((a, b) => (a.file ?? "").localeCompare(b.file ?? "") || (a.line ?? 0) - (b.line ?? 0) || (a.column ?? 0) - (b.column ?? 0) || ORDER[a.severity] - ORDER[b.severity]);
  const count = (s: LintSeverity) => sorted.filter((f) => f.severity === s).length;
  const errorCount = count("error");
  return { ok: errorCount === 0, errorCount, warningCount: count("warning"), infoCount: count("info"), findings: sorted };
}

/** Several results as one (a project, a spec with its program). */
export function mergeResults(...results: LintResult[]): LintResult {
  return resultOf(results.flatMap((r) => r.findings));
}

/**
 * Whether a render should stop: any error, or with `strict` any warning too. Errors are things that fail or
 * draw something other than what was written; warnings render, but not quite as written.
 */
export function shouldBlockRender(result: Pick<LintResult, "errorCount" | "warningCount">, opts: { strict?: boolean } = {}): boolean {
  return result.errorCount > 0 || (!!opts.strict && result.warningCount > 0);
}

/** Findings as text for a terminal: grouped by file, one line each, the fix under it. */
export function formatLint(result: LintResult, opts: { verbose?: boolean; color?: boolean } = {}): string {
  const paint = (code: number, s: string) => (opts.color ? `\x1b[${code}m${s}\x1b[0m` : s);
  const mark: Record<LintSeverity, string> = { error: paint(31, "error"), warning: paint(33, "warn "), info: paint(36, "info ") };
  const lines: string[] = [];
  let file: string | undefined | null = null;
  for (const f of result.findings) {
    if (f.severity === "info" && !opts.verbose) continue;
    if (f.file !== file) {
      file = f.file;
      if (lines.length) lines.push("");
      lines.push(paint(1, file ?? "(code)"));
    }
    const where = f.line ? `${f.line}:${f.column ?? 1}` : f.path ? f.path : "";
    lines.push(`  ${where.padEnd(8)} ${mark[f.severity]}  ${f.message}  ${paint(2, f.code)}`);
    if (f.fix) lines.push(`  ${" ".repeat(8)}        ${paint(2, `fix: ${f.fix}`)}`);
    if (opts.verbose && f.snippet) lines.push(`  ${" ".repeat(8)}        ${paint(2, `│ ${f.snippet}`)}`);
  }
  const hidden = opts.verbose ? 0 : result.infoCount;
  const total = `${result.errorCount} error${result.errorCount === 1 ? "" : "s"}, ${result.warningCount} warning${result.warningCount === 1 ? "" : "s"}${hidden ? `, ${hidden} note${hidden === 1 ? "" : "s"} (--verbose shows them)` : result.infoCount ? `, ${result.infoCount} note${result.infoCount === 1 ? "" : "s"}` : ""}`;
  if (lines.length) lines.push("");
  lines.push(result.errorCount ? paint(31, `✗ ${total}`) : result.warningCount ? paint(33, `! ${total}`) : paint(32, `✓ ${total}`));
  return lines.join("\n");
}
