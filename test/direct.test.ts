import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { Resvg } from "@resvg/resvg-js";
import { CUT_KINDS, CUT_NOTES, scenesLength, scenesOf, scenesText, soloOf } from "../src/cuts.js";
import { checkItem } from "../src/node/check.js";
import { fontFilesForDocument } from "../src/node/fonts.js";
import { contentBox } from "../src/node/layout.js";
import { cullOffCanvasLayers } from "../src/node/offcanvas.js";
import { findItem, library } from "../src/node/packs.js";
import { packsDir } from "../src/node/paths.js";
import { closeSession, frameDocument, openSession, sceneSheetTimes } from "../src/node/render.js";
import { loadSpecFile, specToOptions, validateSpec } from "../src/node/spec.js";
import { parseSpec } from "../src/spec.js";
import type { TraceMark } from "../src/sound.js";
import { customItem, librariesUsed } from "../src/pack.js";

const lib = library();
const tmp = mkdtempSync(join(tmpdir(), "volito-direct-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

/** Run a program at t and read back what it reports: its frame is a <desc> holding JSON. */
async function probe<T>(body: string, t = 0, opts: Parameters<typeof openSession>[1] = {}): Promise<T> {
  const code = `function frame(t, $) { const D = direct($, t); const out = (function () { ${body} })(); return "<desc>" + $.esc(JSON.stringify(out)) + "</desc>"; }`;
  const s = await openSession(customItem(code, { placement: "full", duration: 6 }), { aspect: "16:9", ...opts });
  try {
    const f = s.runner.frame(t);
    const m = /<desc>([\s\S]*)<\/desc>/.exec(f.svg);
    if (!m) throw new Error(`no report in: ${f.svg.slice(0, 200)} ${f.warnings.join("; ")}`);
    return JSON.parse(m[1]!.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&amp;/g, "&")) as T;
  } finally {
    await closeSession(s);
  }
}

/** A program's markup at t. */
async function draw(body: string, t = 0, opts: Parameters<typeof openSession>[1] = {}): Promise<{ svg: string; defs: string; warnings: string[] }> {
  const s = await openSession(customItem(`function frame(t, $) { const D = direct($, t), k = D.k; ${body} }`, { placement: "full", duration: 6 }), { aspect: "16:9", ...opts });
  try {
    const f = s.runner.frame(t);
    return { svg: f.svg, defs: f.defs, warnings: f.warnings };
  } finally {
    await closeSession(s);
  }
}

describe("the director's kit comes with a program that asks for it", () => {
  it("is found by its call, and by nothing else", () => {
    expect(librariesUsed("function frame(t, $) { const D = direct($, t); return D.stage(); }")).toContain("direct");
    expect(librariesUsed("function frame(t, $) { var D = direct( $ , t ); return ''; }")).toContain("direct");
    expect(librariesUsed("function frame(t, $) { return $.text('direct to video', {}); }")).not.toContain("direct");
    expect(librariesUsed("function frame(t, $) { const direct = 3; return ''; }")).not.toContain("direct");
  });

  it("adds one name to a program's scope: every pack still builds beside it", () => {
    const code = readFileSync(join(packsDir(), "..", "libs", "direct.js"), "utf8");
    // Function declarations at the top level of the library: only `direct`.
    const top = [...code.matchAll(/^function\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
    expect(top).toEqual(["direct"]);
    expect(code).not.toMatch(/^(var|let|const)\s/m);
  });
});

describe("time: any value, keyed", () => {
  it("holds before the first key and after the last, and eases between", async () => {
    const at = (t: number) => probe<{ a: number; out: number; lin: number }>("return { a: D.tween([[1, 10], [3, 30]]), out: D.tween([[1, 0], [3, 100, 'out']]), lin: D.tween([[1, 0], [3, 100, 'linear']]) };", t);
    expect((await at(0)).a).toBe(10);
    expect((await at(5)).a).toBe(30);
    const mid = await at(2);
    expect(mid.a).toBeCloseTo(20, 5); // inOut is symmetric about the middle
    expect(mid.lin).toBeCloseTo(50, 5);
    expect(mid.out).toBeGreaterThan(80); // "out" has done most of its travel by half way
  });

  it("keys points, boxes and colours, and counts negative times back from the end", async () => {
    const r = await probe<{ p: number[]; b: { x: number; w: number }; c: string; late: number; before: number }>(
      "return { p: D.tween([[0, [0, 100]], [2, [50, 0], 'linear']]), b: D.tween([[0, { x: 0, y: 0, w: 100, h: 50 }], [2, { x: 200, y: 0, w: 300, h: 50 }, 'linear']]), c: D.tween([[0, '#000000'], [2, '#ffffff', 'linear']]), late: D.tween([[-2, 0], [-1, 9, 'linear']]), before: D.time(-1.5) };",
      1,
    );
    expect(r.p).toEqual([25, 50]);
    expect(r.b.x).toBeCloseTo(100, 5);
    expect(r.b.w).toBeCloseTo(200, 5);
    expect(r.c.toLowerCase()).toMatch(/^#(7f7f7f|808080)$/);
    expect(r.late).toBe(0); // the scene is 6 s: -2 is 4 s, and this is 1 s
    expect(r.before).toBe(4.5);
  });

  it("a spring overshoots on the way and has settled a little after its key", async () => {
    const at = (t: number) => probe<number>("return D.tween([[0, 0], [1, 100, 'bouncy']]);", t);
    const values = await Promise.all([0.3, 0.45, 0.6, 1.0, 3.0].map(at));
    expect(Math.max(...values)).toBeGreaterThan(100);
    expect(values[4]).toBeCloseTo(100, 0);
  });

  it("lays named moments end to end, and a beat moves one", async () => {
    const plain = await probe<Record<string, number>>("const T = D.seq({ title: 1.2, type: 1.8, send: 0.5 }, 0.2); return { title: T.title, type: T.type, send: T.send, end: T.end };");
    expect(plain.title).toBeCloseTo(0.2, 6);
    expect(plain.type).toBeCloseTo(1.4, 6);
    expect(plain.send).toBeCloseTo(3.2, 6);
    expect(plain.end).toBeCloseTo(3.7, 6);
    const moved = await probe<Record<string, number>>("const T = D.seq({ title: 1.2, type: 1.8, send: 0.5 }, 0.2); return { type: T.type, send: T.send };", 0, { beats: { type: 2 } });
    expect(moved.type).toBe(2);
    expect(moved.send).toBeCloseTo(3.8, 6);
  });

  it("staggers from either end, the middle or the edges", async () => {
    const r = await probe<Record<string, number[]>>("const of = function (o) { return [0, 1, 2, 3, 4].map(function (i) { return Math.round(D.stagger(i, 5, o) * 100) / 100; }); }; return { start: of(0.1), end: of({ each: 0.1, from: 'end' }), center: of({ each: 0.1, from: 'center' }), edges: of({ each: 0.1, from: 'edges' }), total: of({ total: 1 }) };");
    expect(r.start).toEqual([0, 0.1, 0.2, 0.3, 0.4]);
    expect(r.end).toEqual([0.4, 0.3, 0.2, 0.1, 0]);
    expect(r.center).toEqual([0.2, 0.1, 0, 0.1, 0.2]);
    expect(r.edges).toEqual([0, 0.1, 0.2, 0.1, 0]);
    expect(r.total).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });
});

describe("boxes: a frame laid out before anything is drawn", () => {
  it("cuts a box into columns, rows and a grid, by weight, with gaps", async () => {
    const r = await probe<{ cols: Array<{ x: number; w: number }>; rows: Array<{ y: number; h: number }>; grid: Array<{ x: number; y: number; w: number; h: number }> }>(
      "const b = D.box(100, 50, 1000, 600); return { cols: D.cols(b, [1, 3], 100), rows: D.rows(b, 3, 30), grid: D.grid(b, 2, 2, 20) };",
    );
    expect(r.cols.map((c) => [c.x, c.w])).toEqual([[100, 225], [425, 675]]);
    expect(r.rows.map((c) => [c.y, c.h])).toEqual([[50, 180], [260, 180], [470, 180]]);
    expect(r.grid).toHaveLength(4);
    expect(r.grid[3]).toEqual({ x: 610, y: 360, w: 490, h: 290 });
  });

  it("insets, places, fits and joins", async () => {
    const r = await probe<Record<string, { x: number; y: number; w: number; h: number }>>(
      "const b = D.box(0, 0, 1000, 500); return { inset: D.inset(b, 50, 20), place: D.place(b, 200, 100, 1, 0), contain: D.fit(b, 1, 'contain'), cover: D.fit(b, 1, 'cover'), union: D.union(D.box(0, 0, 10, 10), D.box(90, 40, 10, 10)), pct: D.pct(50, 0, 50, 100), frame: D.frame, safe: D.safe };",
    );
    expect(r.inset).toEqual({ x: 50, y: 20, w: 900, h: 460 });
    expect(r.place).toEqual({ x: 800, y: 0, w: 200, h: 100 });
    expect(r.contain).toEqual({ x: 250, y: 0, w: 500, h: 500 });
    expect(r.cover).toEqual({ x: 0, y: -250, w: 1000, h: 1000 });
    expect(r.union).toEqual({ x: 0, y: 0, w: 100, h: 50 });
    expect(r.pct).toEqual({ x: 960, y: 0, w: 960, h: 1080 });
    expect(r.frame).toEqual({ x: 0, y: 0, w: 1920, h: 1080 });
    expect(r.safe!.x).toBeGreaterThan(0);
    expect(r.safe!.w).toBeLessThan(1920);
  });
});

describe("the camera", () => {
  it("frames a box, travels between framings, and says where things are on screen", async () => {
    const body = "const target = D.box(1000, 300, 400, 200); const cam = D.camera([{ zoom: 1 }, { at: 1, box: target, pad: 0, dur: 2, ease: 'linear' }]); return { z: cam.z, cx: cam.cx, cy: cam.cy, p: cam.point([1200, 400]), b: cam.box(target), view: cam.view };";
    type R = { z: number; cx: number; cy: number; p: number[]; b: { x: number; y: number; w: number; h: number }; view: { w: number } };
    const start = await probe<R>(body, 0.5), end = await probe<R>(body, 4), mid = await probe<R>(body, 2);
    expect([start.z, start.cx, start.cy]).toEqual([1, 960, 540]);
    // 400 × 200 in a 1920 × 1080 frame: the width decides, 4.8 times closer.
    expect(end.z).toBeCloseTo(4.8, 6);
    expect([end.cx, end.cy]).toEqual([1200, 400]);
    expect(end.p).toEqual([960, 540]); // the box's middle is the middle of the screen
    expect(end.b.w).toBeCloseTo(1920, 4);
    expect(end.view.w).toBeCloseTo(400, 4);
    // Half way, zoom has gone half way in ratio, not in difference.
    expect(mid.z).toBeCloseTo(Math.sqrt(4.8), 4);
    expect(mid.cx).toBeCloseTo(1080, 4);
  });

  it("wraps what it sees in one transform, and none at all while it has not moved", async () => {
    const still = await draw("const cam = D.camera([{ zoom: 1 }]); return cam.wrap('<rect width=\"10\" height=\"10\"/>');");
    expect(still.svg).toBe('<rect width="10" height="10"/>');
    const moved = await draw("const cam = D.camera([{ zoom: 2, center: [100, 100] }]); return cam.wrap('<rect width=\"10\" height=\"10\"/>') + cam.layer(0, '<circle r=\"5\"/>');");
    expect(moved.svg).toContain('<g transform="translate(960 540) scale(2) translate(-100 -100)"><rect width="10" height="10"/></g>');
    // A layer at depth 0 is fixed to the lens.
    expect(moved.svg).toContain('<g transform="translate(960 540) scale(1) translate(-960 -540)"><circle r="5"/></g>');
  });

  it("keeps creeping in on a held shot when asked to drift", async () => {
    const z = (t: number) => probe<number>("return D.camera([{ zoom: 1, drift: 0.01 }]).z;", t);
    expect(await z(0)).toBe(1);
    expect(await z(5)).toBeCloseTo(1.05, 6);
  });

  it("opens the space text is drawn in, so a wall wider than the frame is not reported from where it is drawn", async () => {
    const wall = "const m = $.text('109', { x: 5000, y: 200, size: 400, fill: $.c.fg }); return D.camera([{ zoom: 1, center: [5400, 540] }]).wrap(m);";
    expect((await draw(wall)).warnings).toEqual([]);
    // Without the kit, the same text is reported.
    const s = await openSession(customItem("function frame(t, $) { return $.text('109', { x: 5000, y: 200, size: 400, fill: $.c.fg }); }", { placement: "full", duration: 2 }), { aspect: "16:9" });
    try {
      expect(s.runner.frame(0).warnings.join(" ")).toMatch(/off the frame/);
    } finally {
      await closeSession(s);
    }
  });
});

describe("elements in motion", () => {
  it("poses any markup: moved, scaled about its box, faded, clipped — and gone when it cannot be seen", async () => {
    const posed = await draw("return D.pose({ x: [[0, 100], [2, 0, 'linear']], s: 2, box: D.box(0, 0, 100, 100), op: 0.5 }, '<rect width=\"100\" height=\"100\"/>');", 1);
    expect(posed.svg).toBe('<g opacity="0.5"><g transform="translate(50 0) translate(50 50) scale(2 2) translate(-50 -50)"><rect width="100" height="100"/></g></g>');
    expect((await draw("return D.pose({ op: [[1, 0], [2, 1]] }, '<rect width=\"9\" height=\"9\"/>');", 0.5)).svg).toBe("");
    expect((await draw("return D.pose({ op: 1 }, '<rect width=\"9\" height=\"9\"/>');", 0.5)).svg).toBe('<rect width="9" height="9"/>');
    const clipped = await draw("return D.pose({ clip: [[0, { x: 0, y: 0, w: 0, h: 50 }], [2, { x: 0, y: 0, w: 200, h: 50 }, 'linear']] }, '<rect width=\"200\" height=\"50\"/>');", 1);
    expect(clipped.svg).toMatch(/clip-path="url\(#/);
    expect(clipped.defs).toMatch(/<rect x="0" y="0" width="100" height="50"/);
    // A clip may be one box, as an object or as [x, y, w, h].
    const boxed = await draw("return D.pose({ clip: [10, 20, 30, 40] }, '<rect width=\"200\" height=\"50\"/>');", 1);
    expect(boxed.defs).toMatch(/<rect x="10" y="20" width="30" height="40"/);
  });

  it("carries markup from one box to another, keeping its shape unless told to stretch", async () => {
    const r = await draw("const a = D.box(0, 0, 100, 100), b = D.box(200, 0, 400, 200); return D.morph(a, b, 1, '<rect/>') + '|' + D.morph(a, b, 1, '<rect/>', { stretch: true }) + '|' + D.morph(a, b, 0, '<rect/>');");
    const [fit, stretch, start] = r.svg.split("|");
    expect(fit).toBe('<g transform="translate(300 0) scale(2 2) translate(0 0)"><rect/></g>');
    expect(stretch).toBe('<g transform="translate(200 0) scale(4 2) translate(0 0)"><rect/></g>');
    expect(start).toBe('<g transform="translate(0 0) scale(1 1) translate(0 0)"><rect/></g>');
  });

  it("finds the place and the heading along a route, by distance", async () => {
    const r = await probe<number[][]>("const pts = [[0, 0], [100, 0], [100, 100]]; return [D.along(pts, 0, { smooth: false }), D.along(pts, 0.25, { smooth: false }), D.along(pts, 0.75, { smooth: false }), D.along(pts, 1, { smooth: false })];");
    expect(r[0]).toEqual([0, 0, 0]);
    expect(r[1]).toEqual([50, 0, 0]);
    expect(r[2]).toEqual([100, 50, 90]);
    expect(r[3]).toEqual([100, 100, 90]);
  });

  it("leaves a mark for the sound design where a pose starts to move", async () => {
    const s = await openSession(customItem("function frame(t, $) { const D = direct($, t); return D.pose({ x: [[1, 400], [1.8, 0, 'expo']] }, '<rect width=\"50\" height=\"50\" fill=\"#fff\"/>') + D.pose({ s: [[2.5, 0.5], [3, 1, 'bouncy']], sound: false }, '<circle r=\"9\" fill=\"#fff\"/>'); }", { placement: "full", duration: 4 }), { aspect: "16:9" });
    try {
      const marks = s.runner.trace(30).marks as Array<[string, number, number | null]>;
      const enter = marks.filter((m) => m[0] === "enter");
      expect(enter.length).toBeGreaterThan(0);
      expect(enter[0]![1]).toBe(1);
      expect(enter[0]![2]).toBe(400);
      // sound: false is silent: nothing is heard where the second pose starts.
      expect(marks.some((m) => Math.abs(m[1] - 2.5) < 1e-6)).toBe(false);
    } finally {
      await closeSession(s);
    }
  });
});

describe("type and furniture", () => {
  it("sets a headline as big as its box allows, accent run and all, and knows where each word is", async () => {
    const r = await probe<{ size: number; lines: number; box: { x: number; y: number; w: number; h: number }; word: { x: number; y: number; w: number; h: number } | null; none: unknown; count: number }>(
      "const b = D.box(100, 100, 900, 400); const h = D.headline('Say the edit. *It is cut.*', { box: b, align: 'left', size: 200 }); return { size: h.size, lines: h.lines.length, box: h.box, word: h.word('cut'), none: h.word('nope'), count: h.count };",
    );
    expect(r.count).toBe(6);
    expect(r.box.x).toBe(100);
    expect(r.box.w).toBeLessThanOrEqual(900);
    expect(r.box.h).toBeLessThanOrEqual(400);
    expect(r.lines).toBeLessThanOrEqual(4);
    expect(r.size).toBeGreaterThan(60);
    expect(r.word!.x).toBeGreaterThanOrEqual(100);
    expect(r.none).toBeNull();
    const m = await draw("return D.headline('Say *it*.', { box: D.box(100, 100, 900, 400), align: 'left' }).draw({ at: 0 });", 3);
    expect(m.svg).toContain("Say");
    // The accent run is in the brand's accent, made to read.
    expect(m.svg).toMatch(/>it<|>it\./);
  });

  it("draws a window, a field that types, a bubble sized to its words and a timeline whose clips can be found", async () => {
    const r = await probe<{ body: { y: number; h: number }; bar: number; typed: number; end: number; bubble: { w: number; h: number }; lanes: number; clip: { x: number; w: number }; x10: number }>(
      "const win = D.window(D.box(100, 100, 800, 600), { title: 'App' }); const f = D.ui.field(D.box(120, 600, 600, 80), { text: 'hello there', typed: 1, cps: 10, send: true }); const b = D.ui.bubble('A line of words that wraps onto a second line', { x: 0, y: 0, maxW: 400 }); const tl = D.ui.timeline(D.box(0, 0, 1000, 300), [{ label: 'V1', clips: [{ from: 0, to: 5, label: 'a.mp4' }] }, { label: 'A1', clips: [] }], { length: 10, head: false }); return { body: win.body, bar: win.bar, typed: (f.m.match(/hello[^<]*/) || [''])[0].length, end: f.end, bubble: b.box, lanes: tl.lanes.length, clip: tl.clip(0, 0), x10: tl.x(10) };",
      1.5,
    );
    expect(r.body.y).toBe(100 + r.bar);
    expect(r.body.h).toBe(600 - r.bar);
    expect(r.typed).toBe(5); // half a second at ten letters a second
    expect(r.end).toBeCloseTo(2.1, 6);
    expect(r.bubble.w).toBeLessThanOrEqual(400);
    expect(r.bubble.h).toBeGreaterThan(80);
    expect(r.lanes).toBe(2);
    expect(r.x10).toBe(1000);
    expect(r.clip.w).toBeGreaterThan(480);
  });

  it("draws the lit ground, and none when the graphic is to be laid over something else", async () => {
    const lit = await draw("return D.stage({ light: [0.7, 0.3], depth: 'grid' });");
    expect(lit.svg).toMatch(/<rect/);
    expect(lit.defs).toMatch(/radialGradient/);
    const bare = await draw("return D.stage({ light: [0.7, 0.3] }) + '<rect width=\"5\" height=\"5\"/>';", 0, { bare: true });
    expect(bare.svg).toBe('<rect width="5" height="5"/>');
    // The packs' own stage() steps aside the same way.
    const s = await openSession(findItem("product/device-stage", lib), { aspect: "16:9", bare: true });
    const t = await openSession(findItem("product/device-stage", lib), { aspect: "16:9" });
    try {
      const a = s.runner.frame(2).svg, b = t.runner.frame(2).svg;
      expect(a.length).toBeLessThan(b.length);
      expect(b).toContain('width="1920" height="1080"');
      expect(a).not.toMatch(/<rect x="0" y="0" width="1920" height="1080"/);
    } finally {
      await closeSession(s);
      await closeSession(t);
    }
  });
});

describe("the frame's content, without its ground", () => {
  it("is the box round the words and the furniture", () => {
    const ground = '<rect x="0" y="0" width="1920" height="1080" fill="#0a0a0b"/><rect x="0" y="0" width="1920" height="1080" fill="url(#g)"/><circle cx="960" cy="540" r="700" fill="none" stroke="rgba(255,255,255,0.06)"/>';
    expect(contentBox(ground, "", 1920, 1080)).toBeNull();
    const b = contentBox(`${ground}<rect x="600" y="300" width="720" height="400" rx="20" fill="#17181b"/>`, "", 1920, 1080)!;
    expect(b).toEqual({ x: 600, y: 300, w: 720, h: 400 });
    // Under a camera it is where it is seen.
    const z = contentBox(`${ground}<g transform="translate(960 540) scale(2) translate(-960 -540)"><rect x="860" y="490" width="200" height="100" fill="#17181b"/></g>`, "", 1920, 1080)!;
    expect(z).toEqual({ x: 760, y: 440, w: 400, h: 200 });
  });
});

describe("off-canvas, inside a layer", () => {
  const W = 1920, H = 1080;
  it("cuts whatever lies wholly off the canvas inside something that makes a layer, and nothing outside one", () => {
    const off = '<rect x="-6000" y="100" width="300" height="300" fill="#fff"/>', on = '<rect x="100" y="100" width="300" height="300" fill="#fff"/>', fading = '<g opacity="0.2"><text x="120" y="900" font-size="40">still fading in</text></g>';
    // No layer: resvg is fine with it, and it stays.
    expect(cullOffCanvasLayers(`<g>${off}${on}</g>`, W, H)).toBe(`<g>${off}${on}</g>`);
    // A scene fading out whose camera has left most of its world far off the frame.
    expect(cullOffCanvasLayers(`<g opacity="0.4"><g transform="translate(-100 0)">${off}${on}${fading}</g></g>`, W, H)).toBe(`<g opacity="0.4"><g transform="translate(-100 0)">${on}${fading}</g></g>`);
    // Something that may be pointed at by id is left.
    expect(cullOffCanvasLayers(`<g opacity="0.4"><rect id="keep" x="-6000" y="0" width="10" height="10"/>${on}</g>`, W, H)).toContain('id="keep"');
  });

  it("is what keeps a travelled camera's scene from aborting the renderer while it fades", () => {
    // The frame that did: an outer fade, a world thousands of pixels to the left, one line still fading in.
    let wall = "";
    for (let i = 0; i < 4; i++) wall += `<text x="${170 + i * 1700}" y="600" font-family="Inter" font-size="500" fill="#fff">${i}</text>`;
    const body = `<g opacity="0.43"><rect width="${W}" height="${H}" fill="#0a0a0b"/><g transform="translate(960 540) scale(1) translate(-6140 -540)">${wall}</g><g opacity="0.18"><text x="120" y="980" font-family="Inter" font-size="40" fill="#fff">free on every plan</text></g></g>`;
    const safe = cullOffCanvasLayers(body, W, H);
    expect(safe).not.toContain(">0</text>");
    expect(safe).toContain(">3</text>");
    const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${safe}</svg>`;
    const png = new Resvg(doc, { font: { fontFiles: fontFilesForDocument(doc), loadSystemFonts: false }, fitTo: { mode: "width", value: 320 } }).render();
    expect(png.width).toBe(320);
  });
});


// A piece of three scenes: each reports its own clock, and draws a ground of its own colour.
const SCENES = `
function report(name, t, $) { return "<desc>" + $.esc(JSON.stringify({ name: name, t: Math.round(t * 1000) / 1000, dur: $.dur, scene: $.scene })) + "</desc>"; }
function one(t, $) { const D = direct($, t); return $.rect(0, 0, $.W, $.H, { fill: "#101820" }) + D.headline("One *big* line", { box: D.safe, align: "left", size: 200 * D.k }).draw({ at: 0.2 }) + report("one", t, $); }
function two(t, $) { const D = direct($, t); return $.rect(0, 0, $.W, $.H, { fill: "#201018" }) + D.pose({ x: [[0.5, -300], [1.1, 0, "expo"]], op: [[0.5, 0], [0.8, 1]] }, $.rect(200, 200, 900, 500, { fill: "#F4F5F8", r: 24 })) + '<g opacity="' + $.pop(t, 1.5) + '"><circle cx="1500" cy="500" r="120" fill="#4270FF"/></g>' + report("two", t, $); }
function three(t, $) { const D = direct($, t); return $.rect(0, 0, $.W, $.H, { fill: "#102018" }) + D.headline("The *end*", { box: D.safe, size: 220 * D.k }).draw({ at: -2 }) + '<title>' + D.tween([[-2, 0], [-1, 10, "linear"]]) + '</title>' + report("three", t, $); }
`;
const PIECE = `${SCENES}
function frame(t, $) {
  const D = direct($, t);
  return D.scenes([{ id: "one", dur: 3, draw: one }, { id: "two", dur: 4, draw: two, in: "push" }, { id: "three", dur: 3, draw: three, in: { kind: "through", dur: 1 } }]);
}`;
const reports = (svg: string): Array<{ name: string; t: number; dur: number; scene: { id: string; index: number; count: number; start: number; dur: number; coming: number; going: boolean } }> =>
  [...svg.matchAll(/<desc>([\s\S]*?)<\/desc>/g)].map((m) => JSON.parse(m[1]!.replace(/&quot;/g, '"').replace(/&amp;/g, "&")));
const pieceOf = (code: string, opts: Parameters<typeof openSession>[1] = {}) => openSession(customItem(code, { id: "piece", placement: "full" }), { aspect: "16:9", ...opts });

describe("a long piece is one program of scenes", () => {
  it("lays its scenes end to end and is as long as they are together, when nobody gives a length", async () => {
    const s = await pieceOf(PIECE);
    try {
      expect(s.built.duration).toBe(10);
      expect(s.scenes.map((c) => [c.id, c.start, c.end, c.kind, c.mix])).toEqual([["one", 0, 3, "cut", 0], ["two", 3, 7, "push", 0.5], ["three", 7, 10, "through", 1]]);
      expect(scenesLength(s.scenes)).toBe(10);
      expect(soloOf(s.scenes, 1)).toEqual({ from: 3.5, to: 7 });
      expect(scenesText(s.scenes)).toMatch(/3 scenes · 10\.0 s/);
      // Every frame says what the piece is made of, and none of it warns.
      const f = s.runner.frame(5);
      expect(scenesOf(f.svg)).toEqual(s.scenes);
      expect(f.warnings).toEqual([]);
    } finally {
      await closeSession(s);
    }
  });

  it("says so when a length is given that is not its scenes'", async () => {
    const s = await pieceOf(PIECE, { duration: 6 });
    try {
      expect(s.built.duration).toBe(6);
      expect(s.runner.frame(1).warnings.join(" ")).toMatch(/its scenes run 10 s and the graphic is 6 s long/);
    } finally {
      await closeSession(s);
    }
  });

  it("runs each scene on its own clock: time from 0, its own length, where it is in the piece", async () => {
    const s = await pieceOf(PIECE);
    try {
      const [r] = reports(s.runner.frame(5).svg);
      expect(r).toMatchObject({ name: "two", t: 2, dur: 4, scene: { id: "two", index: 1, count: 3, start: 3, dur: 4, coming: 1, going: false } });
      // The last frame of the piece belongs to its last scene.
      expect(reports(s.runner.frame(10).svg).map((x) => [x.name, x.t])).toEqual([["three", 3]]);
      // A negative time in a scene counts back from that scene's end: keys at -2 and -1 of a 3 s scene are at 1 and 2 s of it.
      const keyed = (t: number) => Number(/<title>([^<]*)<\/title>/.exec(s.runner.frame(7 + t).svg)![1]);
      expect([keyed(1), keyed(1.5), keyed(2.4)]).toEqual([0, 5, 10]);
    } finally {
      await closeSession(s);
    }
  });

  it("mixes a scene in over the last frame of the one before it", async () => {
    const s = await pieceOf(PIECE);
    try {
      // 0.25 s into a 0.5 s push: both scenes, the outgoing one held at its end, each moved half the frame.
      const mid = reports(s.runner.frame(3.25).svg);
      expect(mid.map((x) => [x.name, x.t, x.scene.going])).toEqual([["one", 3, true], ["two", 0.25, false]]);
      expect(mid[1]!.scene.coming).toBeCloseTo(0.5, 5);
      const svg = s.runner.frame(3.25).svg;
      expect(svg).toMatch(/<g transform="translate\(-960 0\)">/);
      expect(svg).toMatch(/<g transform="translate\(960 0\)">/);
      // Once it is in, the scene is alone.
      expect(reports(s.runner.frame(3.6).svg).map((x) => x.name)).toEqual(["two"]);
      // Through black: at its middle neither scene shows.
      expect(s.runner.frame(7.5).svg).toMatch(/fill="#000000"/);
    } finally {
      await closeSession(s);
    }
  });

  it("takes a transition of your own, a default for scenes that name none, and keeps what is drawn outside the scenes", async () => {
    const code = `${SCENES}
function frame(t, $) {
  const D = direct($, t);
  const mine = (p, going, coming, info) => '<g data-mine="' + info.from + ">" + info.to + ":" + p.toFixed(2) + '">' + going + coming + "</g>";
  return '<rect id="under"/>' + D.scenes([{ id: "one", dur: 2, draw: one }, { id: "two", dur: 2, draw: two }, { id: "three", dur: 2, draw: three, in: mine }], { in: "wipe" }) + '<rect id="over"/>';
}`;
    const s = await pieceOf(code);
    try {
      expect(s.scenes.map((c) => [c.kind, c.mix])).toEqual([["cut", 0], ["wipe", 0.5], ["custom", 0.6]]);
      expect(s.runner.frame(2.25).svg).toMatch(/clip-path="url\(#mgcut\d+\)"/);
      const f = s.runner.frame(4.3).svg;
      expect(f).toMatch(/data-mine="two>three:0\.50"/);
      expect(f.startsWith('<rect id="under"/>')).toBe(true);
      expect(f.endsWith('<rect id="over"/>')).toBe(true);
    } finally {
      await closeSession(s);
    }
  });

  it("knows every transition by name, and each one draws", async () => {
    expect(Object.keys(CUT_NOTES).sort()).toEqual([...CUT_KINDS].sort());
    expect(await probe<string[]>("return D.cuts;")).toEqual([...CUT_KINDS]);
    const code = `function frame(t, $) {
  const D = direct($, t), kinds = D.cuts.filter((k) => k !== "cut"), i = Math.min(kinds.length - 1, Math.floor(t)), p = t - Math.floor(t);
  const a = $.rect(0, 0, $.W, $.H, { fill: "#16324F" }) + $.text("GOING", { x: 200, y: 400, size: 200, fill: "#fff" });
  const b = $.rect(0, 0, $.W, $.H, { fill: "#F4B942" }) + $.text("COMING", { x: 200, y: 400, size: 200, fill: "#111" });
  return D.mix({ kind: kinds[i], color: "accent", at: [600, 300], direction: i % 2 ? "up" : "right" }, p, a, b);
}`;
    const s = await openSession(customItem(code, { placement: "full", duration: CUT_KINDS.length }), { aspect: "16:9" });
    try {
      for (let i = 0; i < CUT_KINDS.length - 1; i++) for (const p of [0.08, 0.5, 0.93]) {
        const f = s.runner.frame(i + p);
        expect(f.warnings, `${CUT_KINDS[i + 1]} at ${p}`).toEqual([]);
        const doc = frameDocument(s.built.program, f, 320, 180);
        const png = new Resvg(doc, { font: { fontFiles: fontFilesForDocument(doc), loadSystemFonts: false }, fitTo: { mode: "width", value: 320 } }).render();
        expect(png.width, `${CUT_KINDS[i + 1]} at ${p}`).toBe(320);
      }
    } finally {
      await closeSession(s);
    }
    // A name it does not know is reported, and fades.
    const odd = await draw('return D.mix("nope", 0.5, "<rect/>", "<circle/>");');
    expect(odd.warnings.join(" ")).toMatch(/"nope" is not a transition/);
    expect(odd.svg).toBe('<rect/><g opacity="0.5"><circle/></g>');
  }, 120_000);

  it("is heard on the piece's clock: a scene's moves at their second of the piece, and every transition as it starts", async () => {
    const s = await pieceOf(PIECE);
    try {
      const marks = s.runner.trace(30).marks as TraceMark[];
      const at = (kind: string) => marks.filter((m) => m[0] === kind).map((m) => Math.round(m[1] * 100) / 100);
      // "two" starts at 3 s: its pop at 1.5 s of its own time is at 4.5 s, its pose that starts moving at 0.5 s at 3.5 s.
      expect(at("pop")).toContain(4.5);
      expect(at("enter")).toEqual(expect.arrayContaining([3, 3.5]));
      // The fade through black into "three" is a breath at 7 s.
      expect(at("fade")).toContain(7);
      // Nothing is left on the scene's own clock.
      expect(at("pop")).not.toContain(1.5);
    } finally {
      await closeSession(s);
    }
  });

  it("holds a scene's parts to the cut unless the scene plays its exits, and moves one scene's named moment", async () => {
    const part = (extra: string) => `
function a(t, $) { const D = direct($, t); const T = D.seq({ wait: 1, show: 1 }, 0); return D.part("card", { at: T.show, in: "fade" }, $.rect(100, 100, 400, 300, { fill: "#fff" })) + "<desc>" + T.show + "</desc>"; }
function frame(t, $) { const D = direct($, t); return D.scenes([{ id: "a", dur: 3, draw: a${extra} }, { id: "b", dur: 2, draw: (t, $) => $.rect(0, 0, 10, 10, { fill: "#000" }) }]); }`;
    const held = await pieceOf(part(""));
    const leaving = await pieceOf(part(", exit: true"));
    const moved = await pieceOf(part(""), { beats: { "a.show": 2.2 } });
    try {
      // Just before the cut: held, the card is there and whole; with exits, it has gone.
      expect(held.runner.frame(2.97).svg).toContain('width="400"');
      expect(held.runner.frame(2.97).svg).not.toMatch(/opacity="0\.\d/);
      expect(leaving.runner.frame(2.97).svg).not.toContain('width="400"');
      expect(held.runner.frame(1.5).svg).toContain("<desc>1</desc>");
      expect(moved.runner.frame(1.5).svg).toContain("<desc>2.2</desc>");
    } finally {
      await closeSession(held);
      await closeSession(leaving);
      await closeSession(moved);
    }
  });

  it("is checked scene by scene, and as a whole for how it is staged", async () => {
    // Four scenes that are each a small card in the middle of an empty frame, then one whose line runs past the frame's edge.
    const small = (name: string) => `function ${name}(t, $) { const D = direct($, t); return D.stage() + $.rect($.W / 2 - 200, $.H / 2 - 120, 400, 240, { fill: "#F4F5F8", r: 20 }); }`;
    const code = `${small("a")}\n${small("b")}\n${small("c")}\n${small("d")}
function e(t, $) { const D = direct($, t); return D.stage() + $.text("This line runs past the edge", { x: $.W - 1000, y: 400, size: 90, fill: "#fff" }); }
function frame(t, $) { const D = direct($, t); return D.scenes([{ id: "a", dur: 2, draw: a }, { id: "b", dur: 2, draw: b, in: "fade" }, { id: "c", dur: 2, draw: c, in: "fade" }, { id: "d", dur: 2, draw: d, in: "fade" }, { id: "e", dur: 2, draw: e, in: "fade" }]); }`;
    const rep = await checkItem(customItem(code, { id: "piece", placement: "full" }), { aspects: ["16:9"] });
    const a = rep.aspects[0]!;
    expect(a.errors).toEqual([]);
    expect(a.scenes?.map((c) => c.id)).toEqual(["a", "b", "c", "d", "e"]);
    // A finding is named for its scene and timed on the piece's clock.
    const off = a.layout.filter((f) => f.code === "text_off_frame" || f.code === "text_past_edge");
    expect(off.length).toBeGreaterThan(0);
    for (const f of off) {
      expect(f.message.startsWith("e: ")).toBe(true);
      expect(f.at).toBeGreaterThan(8);
    }
    expect(a.staging?.filter((d) => d.code === "small_in_frame").map((d) => d.scenes[0])).toEqual(expect.arrayContaining(["a", "b", "c"]));
    expect(a.staging?.find((d) => d.code === "same_staging")?.scenes).toEqual(["a", "b", "c", "d"]);
    // Staged scenes say nothing.
    const fine = await checkItem(customItem(PIECE, { id: "piece", placement: "full" }), { aspects: ["16:9"] });
    expect(fine.aspects[0]!.staging?.filter((d) => d.code === "same_staging")).toEqual([]);
  }, 120_000);

  it("shows every scene and every transition on a sheet", async () => {
    const s = await pieceOf(PIECE);
    try {
      const times = sceneSheetTimes(s.scenes);
      expect(times.map((x) => x.label)).toEqual(["one", "one", "into two", "two", "two", "into three", "three", "three"]);
      for (const [i, x] of times.entries()) if (i) expect(x.t).toBeGreaterThan(times[i - 1]!.t);
      // With no room for all of it, every scene settled comes first.
      expect(sceneSheetTimes(s.scenes, 3).map((x) => x.label)).toEqual(["one", "two", "three"]);
    } finally {
      await closeSession(s);
    }
  });
});

describe("a program's pictures in its spec", () => {
  it("names them, finds them beside the spec, and says when one is missing or an item is given them", () => {
    const dir = mkdtempSync(join(tmp, "spec-"));
    writeFileSync(join(dir, "piece.js"), 'function frame(t, $) { return $.image("shot", 0, 0, $.W, $.H); }');
    writeFileSync(join(dir, "shot.svg"), '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4" fill="#f00"/></svg>');
    writeFileSync(join(dir, "piece.volito.json"), JSON.stringify({ volito: 1, program: "piece.js", placement: "full", images: { shot: "shot.svg", far: "https://example.com/a.png" } }));
    const loaded = loadSpecFile(join(dir, "piece.volito.json"));
    const item = customItem('function frame(t, $) { return ""; }', { placement: "full" });
    expect(specToOptions(loaded, item).images).toEqual({ shot: join(dir, "shot.svg"), far: "https://example.com/a.png" });
    expect(validateSpec(loaded.spec, { dir: loaded.dir }).errors).toEqual([]);
    writeFileSync(join(dir, "gone.volito.json"), JSON.stringify({ volito: 1, program: "piece.js", images: { shot: "nope.png" } }));
    expect(validateSpec(loadSpecFile(join(dir, "gone.volito.json")).spec, { dir }).errors.map((e) => e.path)).toEqual(["images.shot"]);
    expect(parseSpec({ volito: 1, item: "essentials/lower-third", images: { a: "a.png" } }).errors.map((e) => e.path)).toEqual(["images"]);
  });
});

describe("films and Moments are archived", () => {
  const cli = join(import.meta.dirname, "../dist/cli.js");
  const run = (args: string[], cwd: string) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", cwd });

  it("ships no Moments pack, and no item that calls itself a moment", () => {
    expect(lib.packs.map((p) => p.id)).not.toContain("moments");
    expect(lib.items.filter((i) => "moment" in i)).toEqual([]);
    expect(() => findItem("moments/stat-punch", lib)).toThrow();
  });

  it("tells an agent over MCP to write the piece, and offers nothing ready-made to build one from", async () => {
    const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
    const { InMemoryTransport } = await import("@modelcontextprotocol/sdk/inMemory.js");
    const { createMcpServer } = await import("../src/mcp.js");
    const [a, b] = InMemoryTransport.createLinkedPair();
    const server = createMcpServer();
    const client = new Client({ name: "test", version: "1" });
    await Promise.all([server.connect(a), client.connect(b)]);
    try {
      const tools = (await client.listTools()).tools.map((t) => t.name);
      for (const gone of ["motion_film", "motion_scene", "motion_moments", "motion_moment"]) expect(tools).not.toContain(gone);
      const says = client.getInstructions() ?? "";
      expect(says).toMatch(/is written, never assembled/);
      expect(says).toMatch(/D\.scenes\(/);
      expect(says).not.toMatch(/Moments|motion_film|film file/);
      const textOf = (r: unknown) => ((r as { content: Array<{ type: string; text?: string }> }).content.find((c) => c.type === "text")?.text ?? "");
      const api = textOf(await client.callTool({ name: "motion_api", arguments: {} }));
      for (const call of ["direct($, t)", "D.camera(", "D.tween(", "D.pose(", "D.headline(", "D.ui.timeline(", "D.scenes(", "D.mix("]) expect(api).toContain(call);
      for (const kind of CUT_KINDS) expect(api).toContain(kind);
    } finally {
      await client.close();
      await server.close();
    }
  });

  it.skipIf(!existsSync(cli))("says where they went: the old commands, a film file", () => {
    const dir = mkdtempSync(join(tmp, "gone-"));
    for (const cmd of ["film", "moments", "moment", "timeline", "scene"]) {
      const r = run([cmd, "x"], dir);
      expect(r.status, cmd).not.toBe(0);
      expect(r.stderr, cmd).toMatch(/archived in Volito 0\.9/);
    }
    writeFileSync(join(dir, "film.json"), JSON.stringify({ volito: 1, scenes: [{ item: "essentials/title-card" }] }));
    const film = run(["render", "film.json"], dir);
    expect(film.status).not.toBe(0);
    expect(film.stderr).toMatch(/is a film file/);
    expect(run(["--help"], dir).stdout).not.toMatch(/Moments|film\.json|volito film|volito moment|timeline </);
  }, 60_000);

  it.skipIf(!existsSync(cli))("checks a piece from the command line, scene by scene, at the length of its scenes", () => {
    const dir = mkdtempSync(join(tmp, "piece-"));
    writeFileSync(join(dir, "piece.js"), PIECE);
    const r = run(["check", "piece.js", "--aspect", "16:9"], dir);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/3 scenes · 10\.0 s/);
    expect(r.stdout).toMatch(/two .* push 0\.5 s/);
  }, 60_000);
});

describe("a long program", () => {
  it("is allowed: a piece of many scenes is far past one graphic's size", async () => {
    // Forty scene functions of real code, about 80 000 characters together.
    let code = "";
    for (let i = 0; i < 40; i++) code += `function s${i}(t, $) { const D = direct($, t), k = D.k; const boxes = D.grid(D.safe, 4, 3, 20 * k); let m = D.stage({ light: [${(i % 10) / 10}, 0.4] }); for (let j = 0; j < boxes.length; j++) { const b = boxes[j]; m += D.pose({ y: [[0.1 + j * 0.05, 60 * k], [0.6 + j * 0.05, 0, "expo"]], op: [[0.1 + j * 0.05, 0], [0.4 + j * 0.05, 1]], box: b, sound: false }, $.rect(b.x, b.y, b.w, b.h, { fill: j % 2 ? $.c.surface : $.c.accent, r: 18 * k })); } /* ${"scene ".repeat(240)} */ return m + D.headline("Scene ${i} of *forty*", { box: D.inset(D.safe, 80 * k), size: 150 * k }).draw({ at: 0.3 }); }\n`;
    code += `function frame(t, $) { const D = direct($, t); return D.scenes([${Array.from({ length: 40 }, (_, i) => `{ id: "s${i}", dur: 2, draw: s${i}${i ? ', in: "fade"' : ""} }`).join(", ")}]); }`;
    expect(code.length).toBeGreaterThan(80_000);
    const s = await pieceOf(code);
    try {
      expect(s.built.duration).toBe(80);
      expect(s.scenes).toHaveLength(40);
      expect(s.runner.frame(61).svg).toContain("forty");
    } finally {
      await closeSession(s);
    }
    expect(() => customItem(`function frame(t, $) { return "${"x".repeat(400_001)}"; }`)).toThrow(/keep it under 400000/);
  });
});

describe("the sound of a long piece", () => {
  it("keeps its cues: the ceiling is a graphic's for a graphic, and grows with the length of a piece", async () => {
    const { cuesFromMarks } = await import("../src/sound.js");
    // A pop every 0.4 s: 150 of them over a minute, none close enough to be a run of ticks.
    const marks = Array.from({ length: 150 }, (_, i) => ["pop", i * 0.4, null, null, 1] as unknown as TraceMark);
    expect(cuesFromMarks(marks, 60)).toHaveLength(150);
    // Ticks are what is thinned when there are too many: 300 letters over 12 s come down to the ceiling of 60.
    const letters = Array.from({ length: 300 }, (_, i) => ["letter", i * 0.04, null, null, 1] as unknown as TraceMark);
    expect(cuesFromMarks(letters, 12).length).toBeLessThanOrEqual(61);
    expect(cuesFromMarks(letters, 60).length).toBeGreaterThan(100);
  });
});
