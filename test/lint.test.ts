import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { programProblems } from "../src/engine.js";
import { BUNDLED_FONTS, LINT_RULES, type LintFinding, type LintResult, RUNTIME_HELPERS, formatLint, lintItem, lintProgram, lintSpec, shouldBlockRender } from "../src/lint/index.js";
import { SANDBOX_NAMES } from "../src/lint/names.js";
import { lintFile, lintProject, parseWithVm } from "../src/lint/node.js";
import { library } from "../src/node/packs.js";
import { packsDir } from "../src/node/paths.js";
import { closeSession, openSession } from "../src/node/render.js";
import { customItem } from "../src/pack.js";

const OK = `function frame(t, $) {
  const x = $.lerp(0, $.W, t / $.dur);
  return $.rect(x, 0, 100, 100, { fill: $.c.accent }) + $.text("Hi", { x: 40, y: 40, family: "Inter" });
}`;
const codes = (r: LintResult) => r.findings.map((f) => f.code);
const one = (r: LintResult, code: string): LintFinding => r.findings.find((f) => f.code === code)!;

describe("lint: the names it checks are the real ones", () => {
  it("knows every helper the runtime puts on $, and nothing else", async () => {
    const s = await openSession(customItem(`function frame(t, $) { return "<desc>" + Object.keys($).sort().join(" ") + "</desc>"; }`, { placement: "full", duration: 1 }), { aspect: "16:9" });
    try {
      const keys = /<desc>([^<]*)<\/desc>/.exec(s.runner.frame(0).svg)![1]!.split(" ");
      expect([...RUNTIME_HELPERS].sort()).toEqual(keys.sort());
    } finally {
      await closeSession(s);
    }
  });
  it("knows every font Volito ships", () => {
    const faces = JSON.parse(readFileSync(join(packsDir(), "..", "fonts", "faces.json"), "utf8")) as { faces: Array<{ family: string }> };
    expect([...BUNDLED_FONTS].sort()).toEqual([...new Set(faces.faces.map((f) => f.family))].sort());
  });
  it("refuses every name the engine refuses", () => {
    const src = readFileSync(join(packsDir(), "..", "src", "engine", "graphics.ts"), "utf8");
    const forbidden = [.../const FORBIDDEN = \[([\s\S]*?)\] as const/.exec(src)![1]!.matchAll(/"(\w+)"/g)].map((m) => m[1]!);
    expect(forbidden.length).toBeGreaterThan(15);
    for (const name of forbidden.filter((n) => n !== "Date")) expect(Object.keys(SANDBOX_NAMES)).toContain(name);
    // And each lint name the engine refuses is refused there too (performance and SharedWorker are shadowed, not refused).
    for (const name of Object.keys(SANDBOX_NAMES).filter((n) => n !== "performance" && n !== "SharedWorker" && n !== "import")) expect(programProblems(`function frame(t, $) { return ${name}; }`).join(" ")).toContain(name);
  });
  it("has one rule per code, each with a fix", () => {
    const seen = new Set<string>();
    for (const r of LINT_RULES) {
      expect(seen.has(r.code), r.code).toBe(false);
      seen.add(r.code);
      expect(r.fix.length).toBeGreaterThan(10);
      expect(r.code).toMatch(/^[a-z]+(-[a-z]+)*$/);
    }
  });
  it("finds no errors in any item Volito ships", () => {
    const r = lintProject(packsDir(), { root: packsDir() });
    expect(r.files.length).toBeGreaterThanOrEqual(20);
    expect(r.findings.filter((f) => f.severity === "error")).toEqual([]);
    // Nothing a program does in the packs looks wrong to the program rules.
    expect(r.findings.filter((f) => !f.code.startsWith("item-"))).toEqual([]);
  });
});

describe("lint: programs", () => {
  it("passes a clean program", () => {
    const r = lintProgram(OK, { parse: parseWithVm });
    expect(r).toMatchObject({ ok: true, errorCount: 0, warningCount: 0, findings: [] });
  });
  it("finds an empty program, a missing frame, and a frame that returns nothing", () => {
    expect(codes(lintProgram("  // nothing\n"))).toEqual(["program-empty"]);
    expect(codes(lintProgram("const x = 1;"))).toEqual(["frame-missing"]);
    expect(codes(lintProgram("function frame(t, $) { $.rect(0, 0, 1, 1); }"))).toEqual(["frame-no-return"]);
    expect(codes(lintProgram("const frame = (t, $) => $.rect(0, 0, 1, 1);"))).toEqual([]);
  });
  it("gives a syntax error its line and column", () => {
    const r = lintProgram("function frame(t, $) {\n  return $.rect(0, 0, 1, 1;\n}", { parse: parseWithVm, file: "a.js" });
    expect(one(r, "syntax-error")).toMatchObject({ severity: "error", file: "a.js", line: 2 });
    // Without node:vm, the Function constructor still finds it (with no line).
    expect(codes(lintProgram("function frame(t, $) { return (; }"))).toContain("syntax-error");
    expect(codes(lintProgram("function frame(t, $) { return (; }", { parse: false }))).not.toContain("syntax-error");
  });
  it("finds names the sandbox takes away, where they are", () => {
    const r = lintProgram(`function frame(t, $) {\n  fetch("x");\n  const a = window.innerWidth, b = performance.now();\n  return "";\n}`);
    expect(r.findings.filter((f) => f.code === "sandbox-global").map((f) => [f.line, f.column, f.message.split(" ")[0]])).toEqual([
      [2, 3, "fetch"],
      [3, 13, "window"],
      [3, 36, "performance"],
    ]);
    expect(r.ok).toBe(false);
    expect(one(lintProgram(`const o = { location: 1 };\nfunction frame(t, $) { return ""; }`), "sandbox-global").message).toMatch(/as a key/);
    // A name inside a string, a comment or a property is not a use.
    expect(codes(lintProgram(`// fetch it\nfunction frame(t, $) { return "window" + $.window(t, 0, 0, 10, 10); }`))).not.toContain("sandbox-global");
  });
  it("finds what draws a different frame every render", () => {
    expect(codes(lintProgram(`function frame(t, $) { return Math.random() > .5 ? "" : String(Date.now()); }`))).toEqual(["math-random", "date"]);
    expect(one(lintProgram(`function frame(t, $) { return crypto.randomUUID(); }`), "crypto-random").severity).toBe("warning");
  });
  it("finds what Volito strips: fences and import lines", () => {
    const r = lintProgram("```js\nimport * as THREE from \"three\";\nfunction frame(t, $) { return \"\"; }\n```", { parse: parseWithVm });
    expect(codes(r)).toEqual(["markdown-fence", "module-import"]);
    expect(one(r, "module-import").line).toBe(2);
  });
  it("finds async frames", () => {
    expect(codes(lintProgram("async function frame(t, $) { return ''; }"))).toContain("frame-async");
    expect(codes(lintProgram("const frame = async (t, $) => '';"))).toContain("frame-async");
  });
  it("finds $ helpers that do not exist, with the one meant", () => {
    const r = lintProgram(`function frame(t, $) { return $.txt("a", {}) + $.sound("pop") + $.rect(0,0,1,1); }`);
    expect(r.findings.map((f) => f.message)).toEqual([expect.stringMatching(/\$\.txt .*did you mean \$\.text\?/), expect.stringMatching(/\$\.sound .*\$\.audio/)]);
    // The frame's own name for $, and names a program sets on $ itself.
    expect(one(lintProgram(`function frame(t, api) { return api.rectt(0, 0, 1, 1); }`), "unknown-helper").message).toMatch(/api\.rectt .*api\.rect/);
    expect(codes(lintProgram(`function frame(t, $) { $.mine = 2; return $.mine + ""; }`))).toEqual([]);
  });
  it("finds state kept between frames, and not caches or loops", () => {
    const r = lintProgram(`let n = 0, x = 0;\nfunction frame(t, $) {\n  n++;\n  x += 2;\n  return "";\n}`);
    expect(r.findings.filter((f) => f.code === "state-across-frames").map((f) => f.line)).toEqual([3, 4]);
    expect(codes(lintProgram(`let cache;\nfor (let i = 0; i < 3; i++) {}\nfunction frame(t, $) { cache ??= 1; for (let i = 0; i < 3; i++) {} return ""; }`))).toEqual([]);
    expect(codes(lintProgram(`let n = 0;\nfunction frame(t, $) { let n = 1; n++; return ""; }`))).toEqual([]);
  });
  it("finds fonts Volito does not ship", () => {
    const r = lintProgram(`function frame(t, $) {\n  return $.text("a", { family: "Helvetica Neue" }) + '<text font-family="Comic Sans MS">b</text>' + $.text("c", { family: "Fraunces:900" }) + '<text font-family="Inter, sans-serif">d</text>';\n}`);
    expect(r.findings.filter((f) => f.code === "font-not-bundled").map((f) => f.message.split(":")[0])).toEqual(["Helvetica Neue", "Comic Sans MS"]);
    expect(codes(lintProgram(`function frame(t, $) { return $.text("a", { family: "Brand Sans" }); }`, { fonts: ["Brand Sans"] }))).toEqual([]);
  });
  it("finds motion names the kit does not have", () => {
    const r = lintProgram(`function frame(t, $) { const M = motion($, t); return M.part("a", { in: "slideup", ease: "bouncey", out: "fade" }, "") + M.part("b", { ease: "spring(2, 7)", from: "left" }, ""); }`);
    expect(r.findings.map((f) => f.message)).toEqual([expect.stringMatching(/^in: "slideup" is not a move/), expect.stringMatching(/^ease: "bouncey" is not an ease — did you mean "bounc(e|y)"/)]);
  });
  it("finds media names a spec does not give, when it knows them", () => {
    const code = `function frame(t, $) { return $.video("clp", 0, 0, 100, 100, { lut: "warm" }) + $.image("logo", 0, 0, 10, 10); }`;
    expect(codes(lintProgram(code))).toEqual([]);
    const r = lintProgram(code, { media: ["clip", "logo", "warm.cube"] });
    expect(r.findings.map((f) => [f.code, f.message])).toEqual([
      ["media-name", expect.stringMatching(/\.video\("clp"\).*did you mean "clip"/)],
      ["media-name", expect.stringMatching(/lut: \("warm"\)/)],
    ]);
  });
  it("notes data a spec does not give", () => {
    const r = lintProgram(`function frame(t, $) { const { title, sub } = $.data; return $.data.name + $.data.__media; }`, { data: ["title"] });
    expect(r.findings.map((f) => [f.code, f.severity, f.message])).toEqual([
      ["data-missing", "info", "reads $.data.sub, and the spec gives no props.sub."],
      ["data-missing", "info", "reads $.data.name, and the spec gives no props.name."],
    ]);
  });
  it("finds markup the renderer will not play or draw", () => {
    const r = lintProgram(`function frame(t, $) {\n  return \`<circle r="4"><animate attributeName="r"/></circle><style>@keyframes a {}</style><foreignObject/><image href="https://x.dev/a.png"/><script>1</script>\`;\n}`);
    expect(codes(r)).toEqual(["svg-animation", "svg-animation", "foreign-object", "remote-url", "script-tag"]);
    expect(r.findings.every((f) => f.line === 2)).toBe(true);
  });
  it("finds a program that is too long", () => {
    expect(codes(lintProgram(`function frame(t, $) { return ""; }\n${"// x\n".repeat(90_000)}`))).toContain("program-too-long");
  });
  it("lints helpers files without asking for a frame", () => {
    expect(codes(lintProgram("function helper($) { return $.rect(0,0,1,1); }", { helpers: true }))).toEqual([]);
  });
});

describe("lint: specs", () => {
  const items = library().items;
  it("points at the line of a field it does not know", () => {
    const text = `{\n  "volito": 1,\n  "item": "essentials/lower-third",\n  "prosp": {}\n}`;
    const r = lintSpec(text, { file: "a.json", items });
    expect(one(r, "spec-field")).toMatchObject({ file: "a.json", line: 4, column: 3, path: "prosp", message: expect.stringMatching(/did you mean "props"/) });
  });
  it("says where JSON breaks", () => {
    const r = lintSpec(`{\n  "volito": 1,\n  "item": "x",\n}`, { file: "a.json" });
    expect(one(r, "spec-json")).toMatchObject({ line: 4, column: 1, message: expect.stringMatching(/trailing comma/) });
  });
  it("finds items, props, motion and styles that are not there", () => {
    const text = JSON.stringify({ volito: 1, item: "essentials/lower-thrid", style: "embr" }, null, 2);
    const r = lintSpec(text, { items });
    expect(r.findings.map((f) => [f.code, f.line, f.message])).toEqual([
      ["spec-item", 3, "No item \"essentials/lower-thrid\" — did you mean essentials/lower-third?"],
      ["spec-style", 4, expect.stringMatching(/^No built-in style "embr" — did you mean "ember"\?$/)],
    ]);
    const r2 = lintSpec({ volito: 1, item: "essentials/lower-third", props: { nmae: "Ada" }, motion: { nope: { in: "rise" }, "*": { in: "slideup" } } }, { items });
    expect(codes(r2)).toEqual(["spec-prop", "spec-motion", "spec-motion"]);
    expect(one(r2, "spec-prop").message).toMatch(/did you mean "name"/);
  });
  it("finds a film file, a sound field, a source missing and media that is not there", () => {
    expect(codes(lintSpec({ volito: 1, scenes: [] }))).toEqual(["spec-film"]);
    expect(codes(lintSpec({ volito: 1 }))).toEqual(["spec-source"]);
    expect(codes(lintSpec({ volito: 2, item: "x" }))).toEqual(["spec-version"]);
    const r = lintSpec({ volito: 1, code: "function frame(t, $) { return ''; }", sound: true, media: { clip: "clip.mp4" }, duration: "clp" }, { exists: () => false });
    expect(codes(r).sort()).toEqual(["spec-duration", "spec-file", "spec-sound"]);
  });
  it("lints the program inside, knowing the spec's media and props", () => {
    const r = lintSpec(`{\n  "volito": 1,\n  "media": { "clip": "https://x.dev/c.mp4" },\n  "props": { "title": "Hi" },\n  "code": "function frame(t, $) {\\n return $.video('clp', 0, 0, 9, 9) + $.data.title + Math.random(); }"\n}`, { file: "s.json" });
    expect(r.findings.map((f) => [f.code, f.path, f.line])).toEqual([
      ["media-name", "code", 5],
      ["math-random", "code", 5],
    ]);
    expect(one(r, "math-random").message).toMatch(/\(line 2 of the code\)/);
  });
});

describe("lint: items", () => {
  it("checks item.json and the code against each other", () => {
    const manifest = JSON.stringify({ id: "x", name: "X", description: "d", category: "title", placement: "overlay", duration: { default: 3 }, props: { title: { type: "text" }, unused: { type: "text" } }, parts: { title: "the title", ghost: "never drawn" } }, null, 2);
    const r = lintItem(manifest, `function frame(t, $) { const M = motion($, t); return M.text("title", {}, $.data.title); }`);
    expect(r.findings.map((f) => [f.code, f.line])).toEqual([
      ["item-prop-unused", 14],
      ["item-part-unused", 20],
    ]);
    expect(codes(lintItem(JSON.stringify({ id: "Bad Id" }), "function frame(t, $) { return ''; }")).every((c) => c === "item-manifest")).toBe(true);
    expect(codes(lintItem(manifest, undefined))).toContain("item-frame");
  });
  it("counts a part as drawn only when the code names it as a string, not a variable or prop of the same name", () => {
    const manifest = (parts: Record<string, string>) => JSON.stringify({ id: "x", name: "X", description: "d", category: "title", placement: "overlay", duration: { default: 3 }, props: { word: { type: "text" } }, parts });
    // The word is drawn, but not as the part: only a variable and a prop share its name (type/invert's bug).
    const raw = `function frame(t, $) { const M = motion($, t), word = $.data.word; return M.part("ground", {}, $.rect(0, 0, 1, 1)) + $.text(word, {}); }`;
    const r = lintItem(manifest({ ground: "g", word: "the word" }), raw);
    expect(r.findings.map((f) => [f.code, f.message])).toEqual([["item-part-unused", expect.stringMatching(/"word" is never drawn: no M\.part\("word", …\)/)]]);
    // Named as a string, in a list the code draws from, in a template, or by its stem (card1 … card3): all drawn.
    const named = `function frame(t, $) { const M = motion($, t); let s = M.text("word", {}, $.data.word); ["edge", "fill"].forEach((n) => { s += M.part(n, {}, ""); }); for (let i = 1; i < 4; i++) s += M.part("card" + i, {}, ""); return s + \`<g data-part="tick">\${t}</g>\`; }`;
    expect(codes(lintItem(manifest({ word: "w", edge: "e", fill: "f", card1: "c", card3: "c", tick: "t" }), named))).toEqual([]);
  });
});

describe("lint: projects on disk", () => {
  const dir = mkdtempSync(join(tmpdir(), "volito-lint-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  it("lints specs, the programs they name, loose programs and item folders, once each", () => {
    mkdirSync(join(dir, "graphics"));
    writeFileSync(join(dir, "graphics", "intro.json"), JSON.stringify({ volito: 1, program: "intro.js", media: { clip: "missing.mp4" } }, null, 2));
    writeFileSync(join(dir, "graphics", "intro.js"), `function frame(t, $) {\n  return $.video("clip", 0, 0, $.W, $.H) + $.txt("a");\n}`);
    writeFileSync(join(dir, "graphics", "loose.js"), `let n = 0;\nfunction frame(t, $) { n++; return ""; }`);
    mkdirSync(join(dir, "my-item"));
    writeFileSync(join(dir, "my-item", "item.json"), JSON.stringify({ id: "my-item", name: "Mine", description: "d", category: "title", placement: "overlay", duration: { default: 2 } }));
    writeFileSync(join(dir, "my-item", "frame.js"), `function frame(t, $) { return Math.random() + ""; }`);
    mkdirSync(join(dir, "node_modules", "x"), { recursive: true });
    writeFileSync(join(dir, "node_modules", "x", "frame.js"), `function frame(t, $) { fetch(); }`);
    writeFileSync(join(dir, "package.json"), `{"name":"x"}`);

    const r = lintProject(dir);
    expect(r.files.map((f) => [f.file, f.kind])).toEqual([
      ["my-item", "item"],
      ["graphics/intro.json", "spec"],
      ["graphics/loose.js", "program"],
    ]);
    expect(r.findings.map((f) => [f.file, f.code])).toEqual([
      ["graphics/intro.js", "unknown-helper"],
      ["graphics/intro.json", "spec-file"],
      ["graphics/loose.js", "state-across-frames"],
      ["my-item/frame.js", "math-random"],
    ]);
    expect(shouldBlockRender(r)).toBe(true);
    expect(formatLint(r)).toMatch(/2 errors, 2 warnings/);
    expect(lintFile(join(dir, "graphics", "loose.js"), { root: dir }).findings[0]).toMatchObject({ file: "graphics/loose.js", line: 2 });
  });
  it("says when there is nothing to lint", () => {
    const empty = mkdtempSync(join(tmpdir(), "volito-lint-empty-"));
    try {
      const r = lintProject(empty);
      expect(r).toMatchObject({ ok: true, files: [] });
      expect(codes(r)).toEqual(["project-empty"]);
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });
  it("blocks on warnings only when strict", () => {
    const r = lintProgram(`function frame(t, $) { return $.txt(""); }`);
    expect(shouldBlockRender(r)).toBe(false);
    expect(shouldBlockRender(r, { strict: true })).toBe(true);
  });
});
