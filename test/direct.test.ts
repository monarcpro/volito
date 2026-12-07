import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { Resvg } from "@resvg/resvg-js";
import { FilmSpecSchema, directMarkup, easeNamed, filmJsonSchema, isDirected, sceneCanvas, sceneDirection } from "../src/film.js";
import { SCENE_KINDS, canBeBare, checkFilm, closeFilm, filmFrame, loadFilm, openFilm, sceneKindAt, stockScenes, validateFilm } from "../src/node/film.js";
import { checkItem } from "../src/node/check.js";
import { fontFilesForDocument } from "../src/node/fonts.js";
import { contentBox } from "../src/node/layout.js";
import { cullOffCanvasLayers } from "../src/node/offcanvas.js";
import { findItem, library } from "../src/node/packs.js";
import { packsDir } from "../src/node/paths.js";
import { closeSession, openSession } from "../src/node/render.js";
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

  it("draws the lit ground, and none when the film lays the scene over another", async () => {
    const lit = await draw("return D.stage({ light: [0.7, 0.3], depth: 'grid' });");
    expect(lit.svg).toMatch(/<rect/);
    expect(lit.defs).toMatch(/radialGradient/);
    const bare = await draw("return D.stage({ light: [0.7, 0.3] }) + '<rect width=\"5\" height=\"5\"/>';", 0, { bare: true });
    expect(bare.svg).toBe('<rect width="5" height="5"/>');
    // The packs' own stage() steps aside the same way.
    const s = await openSession(findItem("moments/stat-punch", lib), { aspect: "16:9", bare: true });
    const t = await openSession(findItem("moments/stat-punch", lib), { aspect: "16:9" });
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

describe("a film directs its scenes", () => {
  const placed = { start: 10, end: 14 };

  it("eases by name: the kit's plain eases and springs", () => {
    for (const name of ["linear", "in", "out", "inOut", "expo", "sine", "back", "snappy", "bouncy", undefined]) {
      expect(easeNamed(name, 0)).toBeCloseTo(0, 6);
      expect(easeNamed(name, 1)).toBeCloseTo(1, 1);
    }
    expect(easeNamed("linear", 0.25)).toBe(0.25);
    expect(easeNamed("out", 0.5)).toBeGreaterThan(0.8);
    expect(easeNamed("in", 0.5)).toBeLessThan(0.2);
  });

  it("leaves a scene alone unless it is asked to place, frame or move it", () => {
    expect(isDirected({})).toBe(false);
    expect(sceneDirection({}, placed, 11, 1920, 1080)).toBeNull();
    expect(directMarkup("<rect/>", null, "u")).toEqual({ svg: "<rect/>", defs: "" });
  });

  it("puts a camera over a scene: zoom about a point, kept inside the scene, times from when it comes on", () => {
    const sc = { camera: [{ t: 0, zoom: 1 }, { t: 2, zoom: 4, at: [100, 50] as [number, number], ease: "linear" }, { t: -1, zoom: 4, at: [100, 50] as [number, number] }] };
    expect(sceneDirection(sc, placed, 10, 1920, 1080)!.camera).toEqual({ zoom: 1, cx: 960, cy: 540, roll: 0 });
    const end = sceneDirection(sc, placed, 12, 1920, 1080)!.camera!;
    expect(end.zoom).toBeCloseTo(4, 6);
    // Looking at the right edge four times closer: the view stops where the scene does.
    expect(end.cx).toBeCloseTo(1920 - 240, 6);
    expect(end.cy).toBeCloseTo(540, 6);
    expect(sceneDirection(sc, placed, 11, 1920, 1080)!.camera!.zoom).toBeCloseTo(2, 6); // half way, in ratio
    const m = directMarkup("<rect/>", sceneDirection(sc, placed, 12, 1920, 1080), "u");
    expect(m.svg).toBe('<g transform="translate(960 540) scale(4) translate(-1680 -540)"><rect/></g>');
  });

  it("draws a scene in a box, laid out for the box, clipped and rounded, then moves it as a whole", () => {
    const sc = { box: [50, 10, 40, 80] as [number, number, number, number], radius: 30, keys: [{ t: 0, y: 10, op: 0 }, { t: 1, y: 0, op: 1, ease: "linear" }] };
    expect(sceneCanvas(sc, 1920, 1080)).toEqual({ width: 768, height: 864 });
    const d = sceneDirection(sc, placed, 10.5, 1920, 1080)!;
    expect(d.box).toEqual({ x: 960, y: 108, w: 768, h: 864 });
    expect(d.boxed).toBe(true);
    expect(d.radius).toBe(30);
    expect(d.pose).toEqual({ x: 0, y: 54, s: 1, r: 0, op: 0.5 });
    const m = directMarkup("<rect/>", d, "u7");
    expect(m.defs).toBe('<clipPath id="u7"><rect x="0" y="0" width="768" height="864" rx="30"/></clipPath>');
    expect(m.svg).toBe('<g transform="translate(0 54)" opacity="0.5"><g transform="translate(960 108)"><g clip-path="url(#u7)"><rect/></g></g></g>');
    // Gone while it cannot be seen.
    expect(directMarkup("<rect/>", sceneDirection(sc, placed, 10, 1920, 1080), "u").svg).toBe("");
  });

  it("takes the fields in a film file and says so in its schema", () => {
    const film = { volito: 1, shared: "scenes/shared.js", images: { logo: "logo.svg" }, scenes: [{ item: "moments/stat-punch", box: [4, 50, 40, 44], radius: 24, bare: true, camera: [{ t: 0, zoom: 1.2, at: [50, 40] }], keys: [{ t: 0, x: -5, op: 0 }, { t: 0.6, x: 0, op: 1, ease: "expo" }] }, { program: "scenes/a.js", images: { screen: "shot.png" } }] };
    expect(FilmSpecSchema.safeParse(film).success).toBe(true);
    expect(FilmSpecSchema.safeParse({ volito: 1, scenes: [{ item: "x", camera: [] }] }).success).toBe(false);
    expect(FilmSpecSchema.safeParse({ volito: 1, scenes: [{ item: "x", box: [0, 0, 0, 10] }] }).success).toBe(false);
    const schema = JSON.stringify(filmJsonSchema());
    for (const field of ["camera", "box", "keys", "bare", "radius", "shared", "images"]) expect(schema).toContain(`"${field}"`);
  });

  it("renders a boxed scene over another: laid out for its box, on track 1, starting with the scene before it", async () => {
    const dir = mkdtempSync(join(tmp, "boxed-"));
    writeFileSync(join(dir, "ground.js"), "function frame(t, $) { const D = direct($, t); return D.stage({ light: [0.3, 0.3] }); }");
    const loaded = loadFilm({ volito: 1, aspect: "16:9", scenes: [
      { id: "ground", program: "ground.js", placement: "full", duration: 4 },
      { id: "stat", item: "moments/stat-punch", duration: 3, box: [50, 10, 40, 80], radius: 30, bare: true, props: { value: 99, label: "languages" }, keys: [{ t: 0, op: 0 }, { t: 0.4, op: 1 }] },
    ] }, dir);
    expect(validateFilm(loaded.film, { dir, lib }).errors).toEqual([]);
    const fs = await openFilm(loaded, lib, { width: 480 });
    try {
      const stat = fs.entries.find((e) => e.placed.id === "stat")!;
      expect(stat.placed.track).toBe(1);
      expect(stat.placed.start).toBe(0);
      expect(stat.options.aspect).toEqual({ width: 768, height: 864 });
      expect(stat.options.bare).toBe(true);
      const f = await filmFrame(fs, 2);
      expect(f.doc).toContain('<g transform="translate(960 108)">');
      expect(f.doc).toMatch(/<clipPath id="fdir1"><rect x="0" y="0" width="768" height="864" rx="30"\/>/);
      new Resvg(f.doc, { font: { fontFiles: fontFilesForDocument(f.doc), loadSystemFonts: false }, fitTo: { mode: "width", value: 240 } }).render();
    } finally {
      await closeFilm(fs);
    }
  });

  it("gives every scene program the film's shared helpers and its pictures", async () => {
    const dir = mkdtempSync(join(tmp, "shared-"));
    writeFileSync(join(dir, "shared.js"), "function badge($, x, y) { return $.circle(x, y, 40, { fill: $.c.accent }); }");
    writeFileSync(join(dir, "a.js"), "function frame(t, $) { const D = direct($, t); return D.stage() + badge($, 300, 300) + D.image('dot', D.box(100, 100, 200, 200)); }");
    writeFileSync(join(dir, "dot.svg"), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#f00"/></svg>');
    const film = { volito: 1, shared: "shared.js", images: { dot: "dot.svg" }, scenes: [{ id: "a", program: "a.js", placement: "full", duration: 2 }, { id: "b", code: "function frame(t, $) { return badge($, 50, 50); }", placement: "full", duration: 1 }] };
    expect(validateFilm(film, { dir, lib }).errors).toEqual([]);
    const fs = await openFilm(loadFilm(film, dir), lib, { width: 320 });
    try {
      expect(Object.keys(fs.entries[0]!.options.media ?? {})).toEqual(["dot"]);
      const a = await filmFrame(fs, 1), b = await filmFrame(fs, 2.5);
      expect(a.doc).toContain("<circle");
      expect(a.doc).toContain("data:image/svg+xml;base64,");
      expect(b.doc).toContain("<circle");
    } finally {
      await closeFilm(fs);
    }
    // A picture that is not there is an error before a frame is drawn; a missing helper file too.
    expect(validateFilm({ ...film, images: { dot: "nope.png" } }, { dir, lib }).errors.map((e) => e.message).join(" ")).toMatch(/no picture at/);
    const gone = validateFilm({ ...film, shared: "nope.js" }, { dir, lib });
    expect(gone.ok).toBe(false);
    expect(gone.errors).toEqual([{ path: "shared", message: expect.stringMatching(/^nope\.js not found/) }]);
  });
});

describe("a film that is only library passages says so", () => {
  const stock = { volito: 1, aspect: "16:9", scenes: ["question-typed", "product-reveal", "metric-wall", "cta-button"].map((id) => ({ id, item: `moments/${id}` })) };

  it("counts the scenes it has not touched, and warns when they are most of the film", () => {
    const items = stock.scenes.map((s) => findItem(s.item, lib));
    expect(stockScenes(stock as never, items, lib)).toEqual({ picture: 4, stock: ["question-typed", "product-reveal", "metric-wall", "cta-button"] });
    const rep = validateFilm(stock, { lib });
    expect(rep.ok).toBe(true);
    expect(rep.warnings.map((w) => w.message).join("\n")).toMatch(/4 of 4 scenes are library graphics exactly as they ship/);
    // Directed — a camera here, motion there, a scene of its own — it does not.
    const directed = { ...stock, scenes: [{ ...stock.scenes[0]!, camera: [{ t: 0, zoom: 1.3 }] }, { ...stock.scenes[1]!, motion: { name: { in: "slam" } } }, stock.scenes[2]!, { id: "own", code: "function frame(t, $) { return direct($, t).stage(); }", placement: "full" as const, duration: 3 }] };
    expect(validateFilm(directed, { lib }).warnings.map((w) => w.message).join("\n")).not.toMatch(/exactly as they ship/);
    // Two graphics are not a film to complain about.
    expect(validateFilm({ ...stock, scenes: stock.scenes.slice(0, 2) }, { lib }).warnings.map((w) => w.message).join("\n")).not.toMatch(/exactly as they ship/);
  });

  it("measures how the film is staged: scenes small in an empty frame, a run of scenes staged the same", async () => {
    const rep = await checkFilm(loadFilm({ ...stock, scenes: [...stock.scenes, { id: "close", item: "moments/logo-lockup" }] }), lib);
    expect(rep.ok).toBe(true);
    const codes = rep.direction.map((d) => d.code);
    expect(codes).toContain("same_staging");
    expect(rep.direction.find((d) => d.code === "same_staging")!.scenes.length).toBeGreaterThanOrEqual(4);
    expect(rep.warnings.some((w) => w.path === "direction")).toBe(true);
    // A camera that comes closer is a different staging: the run is broken and the small scene is no longer small.
    const small = rep.direction.filter((d) => d.code === "small_in_frame").flatMap((d) => d.scenes);
    if (small.length) {
      const id = small[0]!;
      const closer = await checkFilm(loadFilm({ ...stock, scenes: [...stock.scenes, { id: "close", item: "moments/logo-lockup" }].map((s) => (s.id === id ? { ...s, camera: [{ t: 0, zoom: 1.8 }] } : s)) }), lib);
      expect(closer.direction.filter((d) => d.code === "small_in_frame").flatMap((d) => d.scenes)).not.toContain(id);
    }
  });

  it("says when bare cannot work, when a radius has no box, and when a scene is still its template", () => {
    const dir = mkdtempSync(join(tmp, "warn-"));
    writeFileSync(join(dir, "open.js"), readFileSync(join(packsDir(), "..", "templates", "scene", "open.js"), "utf8"));
    const rep = validateFilm({ volito: 1, scenes: [{ id: "a", item: "essentials/title-card", bare: true, radius: 20 }, { id: "b", program: "open.js", placement: "full", duration: 4 }] }, { dir, lib });
    const said = rep.warnings.map((w) => w.message).join("\n");
    expect(said).toMatch(/draws its ground itself/);
    expect(said).toMatch(/radius rounds a scene's box/);
    expect(said).toMatch(/still the starting template/);
    expect(canBeBare(findItem("moments/stat-punch", lib))).toBe(true);
    expect(canBeBare(findItem("essentials/title-card", lib))).toBe(false);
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

describe("an agent over MCP is told to write the film", () => {
  it("has a tool that hands back a scene to start from, and says so in its instructions and its guide", async () => {
    const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
    const { InMemoryTransport } = await import("@modelcontextprotocol/sdk/inMemory.js");
    const { createMcpServer } = await import("../src/mcp.js");
    const [a, b] = InMemoryTransport.createLinkedPair();
    const server = createMcpServer();
    const client = new Client({ name: "test", version: "1" });
    await Promise.all([server.connect(a), client.connect(b)]);
    try {
      expect((await client.listTools()).tools.map((t) => t.name)).toEqual(expect.arrayContaining(["motion_film", "motion_scene"]));
      expect(client.getInstructions()).toMatch(/WRITE its scenes/);
      const textOf = (r: unknown) => ((r as { content: Array<{ type: string; text?: string }> }).content.find((c) => c.type === "text")?.text ?? "");
      const demo = textOf(await client.callTool({ name: "motion_scene", arguments: { kind: "demo" } }));
      expect(demo).toMatch(/const D = direct\(\$, t\)/);
      expect(demo).toMatch(/D\.camera\(/);
      const from = textOf(await client.callTool({ name: "motion_scene", arguments: { from: "moments/stat-punch" } }));
      expect(from).toMatch(/moments\/stat-punch — its source/);
      expect(from).toMatch(/function frame\(t, \$\)/);
      const api = textOf(await client.callTool({ name: "motion_api", arguments: {} }));
      for (const call of ["direct($, t)", "D.camera(", "D.tween(", "D.pose(", "D.headline(", "D.ui.timeline("]) expect(api).toContain(call);
    } finally {
      await client.close();
      await server.close();
    }
  });
});

describe("scenes of your own, started from the command line", () => {
  const cli = join(import.meta.dirname, "../dist/cli.js");
  const run = (args: string[], cwd: string) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", cwd });

  it("starts every kind of scene clean at every shape: no error, no layout warning", async () => {
    expect([...SCENE_KINDS].sort()).toEqual(readdirSync(join(packsDir(), "..", "templates", "scene")).map((f) => f.replace(/\.js$/, "")).sort());
    for (const kind of SCENE_KINDS) {
      const code = readFileSync(join(packsDir(), "..", "templates", "scene", `${kind}.js`), "utf8");
      expect(code).toMatch(/VOLITO SCENE TEMPLATE/);
      const rep = await checkItem(customItem(code, { id: kind, placement: "full", duration: 6 }), { aspects: ["16:9", "9:16", "1:1", "4:5"] });
      for (const a of rep.aspects) {
        expect(a.errors, `${kind} at ${a.aspect}`).toEqual([]);
        expect(a.warnings, `${kind} at ${a.aspect}`).toEqual([]);
        expect(a.layout.filter((f) => f.level === "warning").map((f) => `${f.code}: ${f.message}`), `${kind} at ${a.aspect}`).toEqual([]);
      }
    }
  }, 240_000);

  it("the first scene opens, the last closes, the middle shows and proves", () => {
    expect([0, 1, 2, 3, 4].map((i) => sceneKindAt(i, 5))).toEqual(["open", "demo", "proof", "demo", "close"]);
    expect(sceneKindAt(0, 1)).toBe("open");
  });

  it.skipIf(!existsSync(cli))("film --own writes a film and a program for each scene; scene adds one, or opens a library graphic's source", () => {
    const dir = mkdtempSync(join(tmp, "own-"));
    const made = run(["film", "--own", "hook", "demo", "numbers=proof", "close", "--out", "film.json"], dir);
    expect(made.status, made.stderr).toBe(0);
    expect(made.stdout).toMatch(/scenes\/hook\.js \(open/);
    expect(made.stdout).toMatch(/scenes\/numbers\.js \(proof/);
    const film = JSON.parse(readFileSync(join(dir, "film.json"), "utf8")) as { scenes: Array<Record<string, unknown>> };
    expect(film.scenes.map((s) => s.program)).toEqual(["scenes/hook.js", "scenes/demo.js", "scenes/numbers.js", "scenes/close.js"]);
    expect(run(["film", "--own", "hook", "--out", "film.json"], dir).status).not.toBe(0); // it does not write over a film
    // The new film is valid, and says its scenes are still templates.
    const checked = run(["validate", "film.json"], dir);
    expect(checked.status, checked.stdout + checked.stderr).toBe(0);
    expect(checked.stdout).toMatch(/still the starting template/);
    // One more scene of its own, then a library graphic's source.
    const one = run(["scene", "ask", "--kind", "demo"], dir);
    expect(one.status, one.stderr).toBe(0);
    expect(existsSync(join(dir, "scenes/ask.js"))).toBe(true);
    const from = run(["scene", "stat", "--from", "moments/stat-punch"], dir);
    expect(from.status, from.stderr).toBe(0);
    expect(existsSync(join(dir, "scenes/stat/frame.js"))).toBe(true);
    expect(JSON.parse(readFileSync(join(dir, "scenes/stat/item.json"), "utf8")).id).toBe("stat");
    const after = JSON.parse(readFileSync(join(dir, "film.json"), "utf8")) as { scenes: Array<Record<string, unknown>> };
    expect(after.scenes.slice(-2)).toEqual([{ id: "ask", program: "scenes/ask.js", placement: "full", duration: 7 }, { id: "stat", item: "scenes/stat" }]);
    expect(run(["scene", "ask"], dir).status).not.toBe(0); // nor over a scene
    expect(run(["scene", "x", "--kind", "nope"], dir).stderr).toMatch(/--kind is one of/);
    expect(run(["validate", "film.json"], dir).status).toBe(0);
  }, 120_000);
});
