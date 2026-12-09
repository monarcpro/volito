/**
 * volito/lint/browser — lint without Node: programs, specs and items from strings, in a page, an editor or a
 * worker. No node: imports; a page's own files are checked through the hooks lintSpec takes.
 *
 *   import { lintProgram } from "volito/lint/browser";
 *   const { ok, findings } = lintProgram(code);
 */
export { type ItemLintOptions, lintItem } from "./item.js";
export { BUNDLED_FONTS, RUNTIME_HELPERS } from "./names.js";
export { PROGRAM_LENGTH_LIMIT, type ProgramLintOptions, type SyntaxProblem, lintProgram } from "./program.js";
export { type LintFinding, type LintResult, formatLint, mergeResults, shouldBlockRender } from "./result.js";
export { LINT_RULES, type LintRule, type LintSeverity } from "./rules.js";
export { type LintItem, type SpecLintOptions, lintSpec } from "./spec.js";
