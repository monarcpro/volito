import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as fontkit from "fontkit";
import { describe, expect, it } from "vitest";
import { FACE_METRICS } from "../src/metrics.js";
import { customItem } from "../src/pack.js";
import { checkItem } from "../src/node/check.js";
import { allFaces } from "../src/node/fonts.js";
import { auditLayout, contrastRatio, parsePaint, pathBox, readFrame } from "../src/node/layout.js";
import { library } from "../src/node/packs.js";
import { fontsDir } from "../src/node/paths.js";
import { openSession } from "../src/node/render.js";
import { BUILTIN_STYLES } from "../src/engine.js";

/** The layout findings of a program at one aspect, by code. */
async function findings(code: string, style = "premiere", aspect = "16:9" as const) {
  const rep = await checkItem(customItem(code, { duration: 2, placement: "full" }), { style, aspects: [aspect] });
  expect(rep.aspects[0]!.errors).toEqual([]);
  return rep.aspects[0]!.layout;
}

describe("type metrics", () => {
  it("match the font files: the capital height and x-height of every bundled family", () => {
    const seen = new Set<string>();
    for (const f of allFaces().filter((x) => x.subset === "latin" && !x.italic)) {
      if (seen.has(f.family)) continue;
      seen.add(f.family);
      const font = fontkit.create(readFileSync(join(fontsDir(), f.file)));
      const top = (ch: string) => font.glyphForCodePoint(ch.codePointAt(0)!).bbox.maxY / font.unitsPerEm;
      const m = FACE_METRICS[f.family];
      expect(m, `${f.family} has no metrics in src/metrics.ts`).toBeDefined();
      expect(Math.abs(m![0] - top("H")), `${f.family} capital height`).toBeLessThan(0.02);
      expect(Math.abs(m![1] - top("x")), `${f.family} x-height`).toBeLessThan(0.03);
    }
    expect(seen.size).toBeGreaterThan(30);
  });
});

describe("layout audit", () => {
  it("reads colours, contrast and the true box of a path", () => {
    expect(parsePaint("#fff").rgb).toEqual([255, 255, 255]);
    expect(parsePaint("rgba(10, 20, 30, 0.5)")).toMatchObject({ kind: "solid", rgb: [10, 20, 30], a: 0.5 });
    expect(parsePaint("url(#g)").kind).toBe("other");
    expect(parsePaint("none").kind).toBe("none");
    expect(contrastRatio([255, 255, 255], [0, 0, 0])).toBeCloseTo(21, 0);
    expect(contrastRatio([120, 120, 120], [120, 120, 120])).toBeCloseTo(1);
    // A circle drawn with two arcs: its box is its diameter, not the arcs' control hull.
    const b = pathBox("M 0 50 A 50 50 0 1 1 100 50 A 50 50 0 1 1 0 50 Z")!;
    expect(b.map(Math.round)).toEqual([0, 0, 100, 100]);
  });

  it("finds a label that sits high in its pill, and passes the same label centred by midY, in any face", async () => {
    const pill = (y: string) => `function frame(t, $) { const f = Object.assign({}, $.font("display"), { size: 60 }); return $.rect(0, 0, $.W, $.H, { fill: $.c.bg }) + $.rect(400, 300, 420, 120, { r: 60, fill: $.c.accent }) + $.text("READY", Object.assign({}, f, { x: 610, y: ${y}, anchor: "middle", fill: $.on($.c.accent) })); }`;
    for (const style of ["premiere", "sport", "luxe", "cobalt", "pixel"]) {
      const centred = await findings(pill("midY($, f, 360)"), style);
      expect(centred.filter((f) => f.code === "text_off_centre"), style).toEqual([]);
    }
    const high = await findings(pill("300 + (120 - 60) / 2 - 60 * 0.2"));
    expect(high.find((f) => f.code === "text_off_centre")?.message).toMatch(/sits .* high in its 120 px pill/);
  });

  it("centres the runtime's own pill and button labels", async () => {
    const code = `function frame(t, $) { return $.rect(0, 0, $.W, $.H, { fill: $.c.bg }) + $.chip("Label", 300, 200, { size: 44, fill: $.c.accent, color: $.on($.c.accent) }) + $.button(t, "Press here", 300, 400, { size: 56 }); }`;
    for (const style of ["premiere", "sport", "luxe", "tomato"]) expect((await findings(code, style)).filter((f) => f.code === "text_off_centre" || f.code === "text_off_line"), style).toEqual([]);
  });

  it("keeps text level with the icon beside it: one line (midY) or a name over a role (stackY)", async () => {
    const one = (y: string) => `function frame(t, $) { const f = Object.assign({}, $.font("text"), { size: 48, weight: 700 }); return $.rect(0, 0, $.W, $.H, { fill: $.c.bg }) + $.icon("user", 300, 470, 60, { color: $.c.fg }) + $.text("Maya Okafor", Object.assign({}, f, { x: 390, y: ${y}, fill: $.c.fg })); }`;
    expect((await findings(one("midY($, f, 500)"))).filter((f) => f.code === "text_off_line")).toEqual([]);
    // The same line set by eye, a little high: the icon is no longer level with it.
    expect((await findings(one("500 - 48 * 0.75"))).some((f) => f.code === "text_off_line")).toBe(true);
    const two = `function frame(t, $) { const a = Object.assign({}, $.font("text"), { size: 44, weight: 700 }), b = Object.assign({}, $.font("text"), { size: 30 }); const ys = stackY($, [a, b], 14, 500); return $.rect(0, 0, $.W, $.H, { fill: $.c.bg }) + $.icon("user", 300, 458, 84, { color: $.c.fg }) + $.text("Maya Okafor", Object.assign({}, a, { x: 410, y: ys[0], fill: $.c.fg })) + $.text("Head of Video", Object.assign({}, b, { x: 410, y: ys[1], fill: $.c.fg })); }`;
    expect((await findings(two)).filter((f) => f.code === "text_off_line")).toEqual([]);
  });

  it("finds text over text, past its card, off the frame and hard to read — and not what is covered", async () => {
    const base = "$.rect(0, 0, $.W, $.H, { fill: $.c.bg })";
    const f = `Object.assign({}, $.font("text"), { size: 60, weight: 700 })`;
    const over = await findings(`function frame(t, $) { const f = ${f}; return ${base} + $.text("First line here", Object.assign({}, f, { x: 300, y: 300, fill: $.c.fg })) + $.text("Second one", Object.assign({}, f, { x: 340, y: 316, fill: $.c.fg })); }`);
    expect(over.some((x) => x.code === "text_overlap")).toBe(true);
    const past = await findings(`function frame(t, $) { const f = ${f}; return ${base} + $.rect(300, 300, 300, 160, { r: 20, fill: $.c.surface }) + $.text("Far too long for it", Object.assign({}, f, { x: 320, y: 350, fill: $.c.fg, within: { x: 0, y: 0, w: $.W, h: $.H } })); }`);
    expect(past.some((x) => x.code === "text_past_edge")).toBe(true);
    const off = await findings(`function frame(t, $) { const f = ${f}; return ${base} + $.text("Runs off the right edge", Object.assign({}, f, { x: $.W - 520, y: 300, fill: $.c.fg, within: { x: -1e6, y: 0, w: 2e6, h: $.H } })); }`);
    expect(off.some((x) => x.code === "text_off_frame")).toBe(true);
    const faint = await findings(`function frame(t, $) { const f = ${f}; return ${base} + $.text("Barely there", Object.assign({}, f, { x: 300, y: 300, fill: $.mix($.c.bg, $.c.fg, 0.18) })); }`);
    expect(faint.find((x) => x.code === "low_contrast")?.level).toBe("warning");
    // The same faint text under a solid cover is not on screen: nothing to report.
    const covered = await findings(`function frame(t, $) { const f = ${f}; return ${base} + $.text("Barely there", Object.assign({}, f, { x: 300, y: 300, fill: $.mix($.c.bg, $.c.fg, 0.18) })) + $.rect(200, 250, 900, 200, { fill: $.c.accent }); }`);
    expect(covered.filter((x) => x.code === "low_contrast")).toEqual([]);
  });

  it("keeps accent, muted and on-fill text readable on a pale or a mid-tone brand", async () => {
    // Candy's accent is a pale pink on off-white; tomato's ground is a mid red: both used to fail.
    const code = `function frame(t, $) { const f = Object.assign({}, $.font("text"), { size: 40, weight: 700 }); return $.rect(0, 0, $.W, $.H, { fill: $.c.bg }) + $.text("Accent words", Object.assign({}, f, { x: 200, y: 200, fill: $.c.accent })) + $.text("Muted words", Object.assign({}, f, { x: 200, y: 320, fill: $.c.mute })) + $.rect(200, 440, 500, 100, { fill: $.c.accent }) + $.text("On the fill", Object.assign({}, f, { x: 230, y: midY($, f, 490), fill: $.on($.c.accent) })); }`;
    for (const style of ["candy", "tomato", "premiere", "pop", "cobalt"]) expect((await findings(code, style)).filter((x) => x.code === "low_contrast" && x.level === "warning"), style).toEqual([]);
  });

  it("finds a sticker laid over a letter, and lets one that only touches it be", async () => {
    const poster = (cx: string) => `function frame(t, $) { const f = Object.assign({}, $.font("display"), { size: 240 }); const w = $.measure("AERO", f); return $.rect(0, 0, $.W, $.H, { fill: $.c.bg }) + $.text("AERO", Object.assign({}, f, { x: 300, y: 400, fill: $.c.fg })) + '<g transform="rotate(-14 ' + (${cx}) + ' 420)">' + $.circle(${cx}, 420, 110, { fill: $.c.accent2 }) + "</g>"; }`;
    // Half over the last letter (the circle is turned, and still read as the circle it is).
    const over = await findings(poster("300 + w - 30"));
    expect(over.find((f) => f.code === "text_covered")?.message).toMatch(/"AERO" is partly hidden/);
    // Beside it, kissing the edge.
    expect((await findings(poster("300 + w + 96"))).filter((f) => f.code === "text_covered")).toEqual([]);
    // Wholly under a cover is text put away, not a mistake.
    const away = await findings(`function frame(t, $) { const f = Object.assign({}, $.font("display"), { size: 120 }); return $.rect(0, 0, $.W, $.H, { fill: $.c.bg }) + $.text("Gone", Object.assign({}, f, { x: 300, y: 400, fill: $.c.fg })) + $.rect(200, 300, 900, 400, { fill: $.c.accent }); }`);
    expect(away.filter((f) => f.code === "text_covered")).toEqual([]);
  });

  it("asks an overlay's bare words to read on bright and on dark footage", async () => {
    const over = async (code: string, style = "premiere") => {
      const rep = await checkItem(customItem(code, { duration: 2, placement: "overlay" }), { style, aspects: ["16:9"] });
      expect(rep.aspects[0]!.errors).toEqual([]);
      return rep.aspects[0]!.layout.filter((f) => f.code === "bare_on_video");
    };
    const line = (opts: string, wrap = "") => `function frame(t, $) { const f = Object.assign({}, $.font("text"), { size: 64, weight: 700 }); const s = $.text("Straight on the video", Object.assign({}, f, { x: 300, y: 500 }, ${opts})); return ${wrap || "s"}; }`;
    // Dark type: lost on a night shot, and a shadow cannot help it.
    const dark = await over(line(`{ fill: "#15161A", shadow: "md" }`));
    expect(dark).toHaveLength(1);
    expect(dark[0]).toMatchObject({ level: "warning" });
    expect(dark[0]!.message).toMatch(/lost on dark footage/);
    // White with nothing under it: lost on a bright sky.
    const bare = await over(line(`{ fill: "#FFFFFF" }`));
    expect(bare[0]).toMatchObject({ level: "warning" });
    expect(bare[0]!.message).toMatch(/lost on bright footage/);
    // The same with a shadow: held, worth a note.
    expect((await over(line(`{ fill: "#FFFFFF", shadow: "md" }`)))[0]).toMatchObject({ level: "note" });
    // On a plate of its own, or with an outline round the letters: reads anywhere.
    expect(await over(line(`{ fill: "#FFFFFF" }`, `$.rect(260, 470, 900, 130, { r: 20, fill: "#111318" }) + s`))).toEqual([]);
    expect(await over(line(`{ fill: "#FFFFFF", stroke: "#000000", sw: 6 }`))).toEqual([]);
    // Several words are one finding, not one each.
    const many = await over(`function frame(t, $) { const f = Object.assign({}, $.font("text"), { size: 64, weight: 700 }); return ["One", "two", "three"].map(function (w, i) { return $.text(w, Object.assign({}, f, { x: 300 + i * 260, y: 500, fill: "#15161A" })); }).join(""); }`);
    expect(many).toHaveLength(1);
    expect(many[0]!.message).toMatch(/3 pieces of text sit straight on the video/);
    // A full-frame scene has a ground of its own: the question is not asked.
    expect((await findings(line(`{ fill: "#FFFFFF" }`))).filter((f) => f.code === "bare_on_video")).toEqual([]);
  });

  it("gives every brand colours that read on video: a deep accent lifted, a black one swapped", async () => {
    const probe = customItem(`function frame(t, $) { const v = videoColors($); return JSON.stringify({ own: [$.c.accent, $.c.accent2], a: v.accent, b: v.accent2, text: v.text, ra: contrastOf(v.accent, "#1E2026"), rb: contrastOf(v.accent2, "#1E2026"), rt: contrastOf(v.text, "#1E2026"), rs: contrastOf(v.shade, "#FFFFFF") }); }`, { duration: 1, placement: "overlay" });
    const of = async (style: string) => JSON.parse((await openSession(probe, { style })).runner.frame(0).svg) as { own: string[]; a: string; b: string; text: string; ra: number; rb: number; rt: number; rs: number };
    for (const style of BUILTIN_STYLES.map((s) => s.name)) {
      const v = await of(style);
      expect(v.ra, `${style} accent ${v.a}`).toBeGreaterThanOrEqual(3.2);
      expect(v.rb, `${style} accent2 ${v.b}`).toBeGreaterThanOrEqual(3.2);
      expect(v.rt, `${style} text`).toBeGreaterThanOrEqual(11);
      expect(v.rs, `${style} shade`).toBeGreaterThanOrEqual(11);
      expect(v.a.toLowerCase(), style).not.toBe(v.b.toLowerCase());
    }
    // Tomato's accent is near-black: its yellow takes over. Premiere's blue already reads: it stays.
    const tomato = await of("tomato");
    expect(tomato.own[0]).toBe("#17110F");
    expect(tomato.a.toLowerCase()).toBe("#ffd23f");
    const premiere = await of("premiere");
    expect(premiere.a.toLowerCase()).toBe(premiere.own[0]!.toLowerCase());
    // A deep blue keeps its hue and is lifted just far enough.
    const matinee = await of("matinee");
    expect(matinee.a.toLowerCase()).not.toBe(matinee.own[0]!.toLowerCase());
    expect(matinee.ra).toBeLessThan(4.6);
  });

  it("reads a frame's text where its transforms and clips put it", async () => {
    const s = await openSession(customItem(`function frame(t, $) { return '<g transform="translate(100 50) scale(2)">' + $.text("Hi", { x: 10, y: 10, size: 20, family: "Inter", weight: 700 }) + "</g>" + $.clip(0, 0, 50, 50, 0, $.text("Hidden", { x: 600, y: 600, size: 30 })); }`, { duration: 1 }), {});
    const f = s.runner.frame(0.5);
    const lay = readFrame(f.svg, f.defs)!;
    // One line on screen: the other lies wholly outside its clip.
    expect(lay.texts.map((x) => x.text)).toEqual(["Hi"]);
    const hi = lay.texts[0]!;
    expect(hi.size).toBeCloseTo(40);
    // The baseline (16 px under the top at size 20) is at 50 + 2 × 26 = 102.
    expect(hi.cap[3]).toBeCloseTo(102, 0);
    expect(auditLayout(lay, { width: 1920, height: 1080 })).toEqual([]);
  });

  it("finds no layout warning in any graphic of the library, in its own style", async () => {
    const bad: string[] = [];
    for (const item of library().items) {
      if (item.pack === "moments") continue;
      const rep = await checkItem(item, { aspects: ["16:9"] });
      for (const f of rep.aspects[0]!.layout) if (f.level === "warning") bad.push(`${item.ref}: [${f.code}] ${f.message}`);
    }
    expect(bad).toEqual([]);
  }, 240_000);
});
