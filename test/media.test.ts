import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { afterAll, describe, expect, it } from "vitest";
import { type AudioMark, type MediaInfo, applyLut, audioMarks, audioSegments, cutSegment, fillPictures, kindOf, parseCube, pictureRefs, trackSegments, withoutAudioMarks } from "../src/media.js";
import { EFFECTS, GRADE_PRESETS } from "../src/media-runtime.js";
import { programEnv } from "../src/engine.js";
import { buildProgram, customItem } from "../src/pack.js";
import { ProgramRunner } from "../src/node/sandbox.js";
import { closeSession, frameDocument, openSession, renderStill, renderVideo } from "../src/node/render.js";
import { probeFfmpeg } from "../src/node/ffmpeg.js";
import { cutout, keyChannel, keyPixels } from "../src/node/cutout.js";
import { pictureColorOf, probeMedia } from "../src/node/media.js";
import { validateSpec } from "../src/node/spec.js";
import { EditError, editGraphic } from "../src/sdk/index.js";

const tmp = mkdtempSync(join(tmpdir(), "volito-media-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const CLIP: MediaInfo = { kind: "video", width: 320, height: 180, duration: 4, fps: 30, audio: true, alpha: false };
const MUSIC: MediaInfo = { kind: "audio", width: 0, height: 0, duration: 3, fps: 0, audio: true, alpha: false };
const PIC: MediaInfo = { kind: "image", width: 640, height: 360, duration: 0, fps: 0, audio: false, alpha: false };

/** A program run with media measured as given (no files: what a host would have said). */
async function runner(code: string, info: Record<string, MediaInfo> = { clip: CLIP, music: MUSIC, pic: PIC }, duration = 4, fps = 30): Promise<ProgramRunner> {
  const media = Object.fromEntries(Object.entries(info).map(([k, m]) => [k, `volito:${m.kind}`]));
  const built = buildProgram(customItem(code, { placement: "full", duration }), { duration, media, mediaInfo: info, aspect: { width: 640, height: 360 } });
  return ProgramRunner.create(built.program, programEnv(built.program, built.duration, fps, built.media), 5000, built.codeOffset);
}

const srcTimes = (svg: string) => pictureRefs(svg).map((r) => r.t);

describe("media by name: what every host shares", () => {
  it("says what a source is from its name", () => {
    expect(kindOf("talk.MP4")).toBe("video");
    expect(kindOf("https://x.test/a/b.webm?sig=1#t")).toBe("video");
    expect(kindOf("music.m4a")).toBe("audio");
    expect(kindOf("look.cube")).toBe("lut");
    expect(kindOf("data:image/png;base64,AAAA")).toBe("image");
    expect(kindOf("data:audio/wav;base64,AAAA")).toBe("audio");
    expect(kindOf("README")).toBeNull();
  });

  it("finds the pictures a frame asks for and fills them in, escaped", () => {
    const svg = '<image data-volito-media="clip" data-volito-t="1.5" data-volito-size="320,180" x="0"/><image data-volito-media="pic" data-volito-size="10,20" data-volito-lut="warm" data-volito-lutmix="0.5" data-volito-px="4,3"/>';
    const refs = pictureRefs(svg);
    expect(refs).toEqual([
      { id: "clip", t: 1.5, w: 320, h: 180 },
      { id: "pic", w: 10, h: 20, lut: "warm", lutMix: 0.5, px: [4, 3] },
    ]);
    const filled = fillPictures(svg, (r) => (r.id === "clip" ? 'a.png?x=1&y="2"' : null));
    expect(filled).toContain('<image href="a.png?x=1&amp;y=&quot;2&quot;" data-volito-media="clip"');
    expect(filled).toContain('<image data-volito-media="pic"');
  });

  it("reads a frame's sound marks and leaves them out of what is drawn", () => {
    const defs = '<linearGradient id="g"/><g data-volito-audio="music" data-k="a:music|0|0|1" data-t="1.25" data-i="1.25" data-l="1.75" data-v="0.5" data-r="1"/><g data-volito-audio="clip" data-k="v:clip|0|0|2|r" data-t="3" data-v="1" data-r="2" data-p="-3" data-rev="1"/>';
    const marks = audioMarks(defs);
    expect(marks).toEqual([
      { id: "music", key: "a:music|0|0|1", t: 1.25, into: 1.25, left: 1.75, volume: 0.5, rate: 1, pitch: 0, reverse: false },
      { id: "clip", key: "v:clip|0|0|2|r", t: 3, volume: 1, rate: 2, pitch: -3, reverse: true },
    ]);
    expect(withoutAudioMarks(defs)).toBe('<linearGradient id="g"/>');
  });

  it("reads and applies a .cube LUT", () => {
    const identity = parseCube("TITLE \"id\"\nLUT_3D_SIZE 2\n0 0 0\n1 0 0\n0 1 0\n1 1 0\n0 0 1\n1 0 1\n0 1 1\n1 1 1\n");
    expect(identity.size).toBe(2);
    const px = new Uint8ClampedArray([200, 100, 50, 255, 0, 0, 0, 255]);
    applyLut(px, identity);
    expect(Array.from(px)).toEqual([200, 100, 50, 255, 0, 0, 0, 255]);
    // Red and blue swapped, half of it.
    const swap = parseCube("LUT_3D_SIZE 2\n0 0 0\n0 0 1\n0 1 0\n0 1 1\n1 0 0\n1 0 1\n1 1 0\n1 1 1\n");
    const q = new Uint8ClampedArray([200, 100, 0, 255]);
    applyLut(q, swap, 0.5);
    expect(Array.from(q)).toEqual([100, 100, 100, 255]);
    expect(() => parseCube("nothing here")).toThrow();
  });
});

describe("footage on a program's clock", () => {
  it("shows the exact frame asked for: held before `from`, from `start` in, at every frame", async () => {
    const r = await runner('function frame(t, $) { return $.video("clip", 0, 0, 320, 180, { from: 0.5, start: 1 }); }');
    for (let k = 0; k < 90; k++) {
      const t = k / 30;
      const [src] = srcTimes(r.frame(t).svg);
      const want = t < 0.5 ? 30 : Math.round((t - 0.5 + 1) * 30);
      // The host draws the frame floor(source × fps): the time must land inside that frame, never a frame early.
      expect(Math.floor(src! * 30 + 1e-3), `t ${t}`).toBe(want);
    }
  });

  it("loops, plays fast, backwards, holds the last frame before its end, and shows a time given outright", async () => {
    const r = await runner(`function frame(t, $) {
      return $.video("clip", 0, 0, 10, 10, { loop: true, start: 1, end: 2 }) + $.video("clip", 0, 0, 10, 10, { rate: 2 })
        + $.video("clip", 0, 0, 10, 10, { reverse: true }) + $.video("clip", 0, 0, 10, 10, { end: 1 }) + $.video("clip", 0, 0, 10, 10, { time: 3.2 });
    }`);
    const frameOf = (s: number | undefined) => Math.floor(s! * 30 + 1e-3);
    const [loop, fast, back, stopped, given] = srcTimes(r.frame(2.5).svg);
    expect(loop).toBeCloseTo(1.5, 6);
    // Twice as fast runs out at 2 s: past it, the source's last frame (119).
    expect(frameOf(fast)).toBe(119);
    // Backwards from the end: at 2.5 s the frame before 1.5 s of source.
    expect(frameOf(back)).toBe(44);
    // Stopped at end: 1 — the last frame before 1 s (an out-point is not in the clip).
    expect(frameOf(stopped)).toBe(29);
    expect(given).toBeCloseTo(3.2, 6);
    expect(frameOf(srcTimes(r.frame(1).svg)[1])).toBe(60);
    // Backwards, the first frame shown is the source's last.
    expect(frameOf(srcTimes(r.frame(0).svg)[2])).toBe(119);
  });

  it("asks for its own sound while it plays (not muted, not held, not at a time given outright)", async () => {
    const r = await runner(`function frame(t, $) {
      return $.video("clip", 0, 0, 10, 10, { from: 1, volume: 0.5 }) + $.video("clip", 0, 0, 10, 10, { muted: true }) + $.video("clip", 0, 0, 10, 10, { time: 2 });
    }`);
    expect(audioMarks(r.frame(0.5).defs)).toEqual([]);
    const m = audioMarks(r.frame(1.5).defs);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatchObject({ id: "clip", t: 0.5, volume: 0.5, rate: 1 });
  });

  it("knows its media: $.mediaInfo, and a warning for a name it was not given", async () => {
    const r = await runner('function frame(t, $) { const i = $.mediaInfo("clip"); return $.video("nope", 0, 0, 10, 10) + "<desc>" + $.esc(JSON.stringify([i, $.mediaInfo("nope")])) + "</desc>"; }');
    const f = r.frame(0);
    const [info, none] = JSON.parse(/<desc>([\s\S]*)<\/desc>/.exec(f.svg)![1]!.replace(/&quot;/g, '"'));
    expect(info).toMatchObject({ kind: "video", width: 320, height: 180, duration: 4, fps: 30, audio: true, alpha: false });
    expect(none).toBeNull();
    expect(f.warnings.join(" ")).toMatch(/"nope"/);
  });

  it("says that a program's own sound design is no longer called", () => {
    const old = customItem("function frame(t, $) { return ''; }\nfunction sound($) { return { cues: [{ at: 0.2, kind: 'pop' }] }; }", { placement: "full", duration: 2 });
    expect(buildProgram(old, { duration: 2 }).warnings.join(" ")).toMatch(/function sound\(\$\) is no longer called/);
    expect(buildProgram(customItem("function frame(t, $) { return ''; }", { placement: "full", duration: 2 }), { duration: 2 }).warnings).toEqual([]);
  });
});

describe("sound, sample-exact", () => {
  /** The marks of every frame of a program, from frame 0 to the end. */
  async function marksOf(code: string, seconds: number, fps = 30): Promise<AudioMark[][]> {
    const r = await runner(code, undefined, seconds, fps);
    return Array.from({ length: Math.round(seconds * fps) }, (_, i) => audioMarks(r.frame(i / fps).defs));
  }

  it("starts where the program starts it, between frames, with its fades", async () => {
    const marks = await marksOf('function frame(t, $) { $.audio("music", { from: 0.02, volume: 0.8, fadeIn: 1 }); return ""; }', 2);
    const segs = audioSegments(marks, 30);
    expect(segs).toHaveLength(1);
    expect(segs[0]!.start).toBeCloseTo(0.02, 6);
    expect(segs[0]!.srcStart).toBeCloseTo(0, 6);
    // It runs out at the music's end (3 s) — past the graphic: to the graphic's end.
    expect(segs[0]!.start + segs[0]!.length).toBeCloseTo(2, 3);
    // The fade: half way through its first second, half of 0.8.
    const at = (t: number) => segs[0]!.volumes[Math.round((t - segs[0]!.levelsAt) * 30)]!;
    expect(at(0.52)).toBeCloseTo(0.4, 1);
    expect(at(1.5)).toBeCloseTo(0.8, 5);
  });

  it("goes round a loop seamlessly: one segment a turn, joined, each turn exactly as long as the loop", async () => {
    const marks = await marksOf('function frame(t, $) { $.audio("music", { loop: true, start: 0.25, end: 0.75 }); return ""; }', 2);
    const segs = audioSegments(marks, 30);
    expect(segs.map((s) => Math.round(s.length * 1e4) / 1e4)).toEqual([0.5, 0.5, 0.5, 0.5]);
    expect(segs.map((s) => Math.round(s.start * 1e4) / 1e4)).toEqual([0, 0.5, 1, 1.5]);
    for (const s of segs) expect(s.srcStart).toBeCloseTo(0.25, 6);
    expect(segs[0]!.joinsAfter).toBe(true);
    expect(segs[1]!.joinsBefore).toBe(true);
    expect(segs[3]!.joinsAfter).toBeFalsy();
  });

  it("cuts a stretch out of a segment, its source moved with it", () => {
    const seg = { id: "m", start: 0, length: 2, srcStart: 1, rate: 2, pitch: 0, reverse: false, volumes: [1, 1], levelsAt: 0, fps: 30, joinsBefore: true, joinsAfter: true };
    const cut = cutSegment(seg, 0.5, 1.5)!;
    expect(cut).toMatchObject({ start: 0.5, length: 1, srcStart: 2, joinsBefore: false, joinsAfter: false });
    expect(cutSegment(seg, 3, 4)).toBeNull();
    const back = cutSegment({ ...seg, reverse: true }, 0.5, 2)!;
    expect(back.srcStart).toBe(0);
  });

  it("lays a soundtrack under the graphic: turns of a loop, fades at its ends", () => {
    const segs = trackSegments({ src: "music", loop: true, fadeIn: 0.5, fadeOut: 1 }, "music", 1.5, 4, 30);
    expect(segs.map((s) => [s.start, Math.round(s.length * 1e6) / 1e6])).toEqual([[0, 1.5], [1.5, 1.5], [3, 1]]);
    expect(segs[0]!.volumes[0]).toBe(0);
    expect(segs[1]!.joinsBefore).toBe(true);
    const last = segs[2]!;
    expect(last.volumes[last.volumes.length - 1]).toBeCloseTo(0, 1);
    // Not looped: it stops at its own end.
    const once = trackSegments({ src: "music", from: 1, volume: 0.5 }, "music", 1.5, 4, 30);
    expect(once).toHaveLength(1);
    expect(once[0]).toMatchObject({ start: 1, length: 1.5 });
  });
});

describe("grades and effects", () => {
  it("compiles every preset and every effect without a warning, and names what it does not know", async () => {
    const looks = [...GRADE_PRESETS.map((g) => ({ grade: g })), ...Object.keys(EFFECTS).map((fx) => ({ fx }))];
    const r = await runner(`function frame(t, $) { return ${JSON.stringify(looks)}.map(function (o) { return $.image("pic", 0, 0, 64, 36, o); }).join("") + $.layer({ fx: "sparkle" }, "<rect/>"); }`);
    const f = r.frame(1);
    expect(f.warnings.filter((w) => !/sparkle/.test(w))).toEqual([]);
    expect(f.warnings.join(" ")).toMatch(/no effect "sparkle" — the effects are blur, sharpen/);
    expect((f.defs.match(/<filter /g) ?? []).length).toBeGreaterThan(20);
  });

  /** A program's frame drawn by resvg, as pixels. */
  async function pixels(code: string): Promise<{ at: (x: number, y: number) => number[]; px: Uint8Array }> {
    const s = await openSession(customItem(code, { placement: "full", duration: 2 }), { aspect: { width: 200, height: 100 } });
    try {
      const f = s.runner.frame(0.5);
      const px = new Resvg(frameDocument(s.built.program, f, 200, 100, { background: null })).render().pixels;
      return { px, at: (x, y) => Array.from(px.slice((y * 200 + x) * 4, (y * 200 + x) * 4 + 4)) };
    } finally {
      await closeSession(s);
    }
  }

  it("keeps one colour and greys the rest", async () => {
    const { at } = await pixels('function frame(t, $) { return $.layer({ grade: { keep: "red", range: 30 } }, $.rect(0, 0, 100, 100, { fill: "#d83a3a" }) + $.rect(100, 0, 100, 100, { fill: "#3a5ad8" })); }');
    const [r1, g1, b1] = at(50, 50), [r2, g2, b2] = at(150, 50);
    expect(r1! - g1!).toBeGreaterThan(100);
    expect(r1! - b1!).toBeGreaterThan(100);
    expect(Math.max(r2!, g2!, b2!) - Math.min(r2!, g2!, b2!)).toBeLessThan(6);
  });

  it("draws a halftone as dots: dark in the middle of a cell, light at its corners, on any part of the canvas", async () => {
    const { px } = await pixels('function frame(t, $) { return $.layer({ fx: [{ type: "halftone", amount: 10, angle: 0 }], box: { x: 60, y: 30, w: 120, h: 60 } }, $.rect(60, 30, 120, 60, { fill: "#808080" })); }');
    let dark = 0, light = 0;
    for (let y = 35; y < 85; y++) for (let x = 65; x < 175; x++) {
      const v = px[(y * 200 + x) * 4]!;
      if (v < 60) dark++;
      else if (v > 200) light++;
    }
    // Mid grey is about half ink, half paper.
    expect(dark / (dark + light)).toBeGreaterThan(0.25);
    expect(dark / (dark + light)).toBeLessThan(0.75);
  });

  it("brightens with exposure and warms with temperature, in steps the eye sees", async () => {
    const { at } = await pixels('function frame(t, $) { const r = $.rect(0, 0, 100, 100, { fill: "#808080" }); return $.layer({ grade: { exposure: 1 }, box: { x: 0, y: 0, w: 100, h: 100 } }, r) + $.layer({ grade: { temperature: 0.6 }, box: { x: 100, y: 0, w: 100, h: 100 } }, $.rect(100, 0, 100, 100, { fill: "#808080" })); }');
    expect(at(50, 50)[0]!).toBeGreaterThan(165);
    const [r, , b] = at(150, 50);
    expect(r! - b!).toBeGreaterThan(15);
  });
});

describe("keying a coloured screen", () => {
  it("clears the screen, keeps the subject, and takes the spill out of its edges", () => {
    expect(keyChannel("green")).toBe(1);
    expect(keyChannel("blue")).toBe(2);
    expect(keyChannel("#2bd14a")).toBe(1);
    const px = new Uint8Array([20, 230, 30, 255, /* screen */ 200, 150, 120, 255, /* skin */ 150, 190, 120, 255 /* spill */]);
    keyPixels(px);
    expect(px[3]).toBe(0);
    expect(px[7]).toBe(255);
    // The green spill is held to the larger of red and blue.
    expect(px[9]).toBeLessThanOrEqual(150);
    const matte = new Uint8Array([20, 230, 30, 255, 200, 150, 120, 255]);
    keyPixels(matte, {}, true);
    expect(Array.from(matte)).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
  });
});

describe("media in specs and the SDK", () => {
  it("checks a spec's media, soundtracks and a length taken from media; the old sound field is a warning", () => {
    const dir = mkdtempSync(join(tmp, "spec-"));
    writeFileSync(join(dir, "talk.mp4"), "");
    const ok = validateSpec({ volito: 1, code: "function frame(t, $) { return ''; }", media: { talk: "talk.mp4" }, audio: ["talk", { src: "https://x.test/m.mp3", volume: 0.5 }], duration: "talk", sound: { bed: "Dm" } }, { dir });
    expect(ok.errors).toEqual([]);
    expect(ok.warnings.map((w) => w.path)).toContain("sound");
    const bad = validateSpec({ volito: 1, code: "function frame(t, $) { return ''; }", media: { talk: "gone.mp4", "bad name": "x.png" }, audio: ["missing.wav"], duration: "nope" }, { dir });
    expect(bad.errors.map((e) => e.path).sort()).toEqual(["audio.0", "duration", "media.bad name", "media.bad name", "media.talk"].sort());
  });

  it("edits a graphic's media and soundtracks, and refuses what is not media", () => {
    const g = editGraphic({ volito: 1, code: "function frame(t, $) { return ''; }", placement: "full" });
    g.setMedia({ talk: "talk.mp4", logo: "logo.png" }).setAudio([{ src: "music.mp3", volume: 0.5, fadeOut: 2 }]);
    expect(g.doc.media).toEqual({ talk: "talk.mp4", logo: "logo.png" });
    expect(g.doc.audio).toEqual([{ src: "music.mp3", volume: 0.5, fadeOut: 2 }]);
    g.setMedia({ logo: null });
    expect(g.doc.media).toEqual({ talk: "talk.mp4" });
    g.setAudio(null);
    expect(g.doc.audio).toBeUndefined();
    expect(() => g.setMedia({ "no spaces": "x.png" })).toThrow(EditError);
    expect(() => g.setMedia({ talk: "" })).toThrow(EditError);
  });
});

const ff = probeFfmpeg();
describe.skipIf(!ff?.encoders.has("libx264") || !ff?.encoders.has("aac"))("real media through ffmpeg", () => {
  const clip = join(tmp, "clip.mp4");
  const pic = join(tmp, "screen.png");
  const ffmpeg = (...args: string[]) => execFileSync(ff!.path, ["-v", "error", "-y", ...args]);

  it("measures footage, renders it with its own sound and a soundtrack, and says what it mixed", async () => {
    ffmpeg("-f", "lavfi", "-i", "testsrc2=size=320x180:rate=30:duration=2", "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000:duration=2", "-ac", "1", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", clip);
    const { info } = probeMedia(clip);
    expect(info).toMatchObject({ kind: "video", width: 320, height: 180, fps: 30, audio: true, channels: 1 });
    const item = customItem('function frame(t, $) { return $.video("clip", 0, 0, $.W, $.H, { grade: "film" }); }', { placement: "full", duration: 2 });
    const out = join(tmp, "out.mp4");
    const r = await renderVideo(item, { media: { clip }, audio: [{ src: clip, volume: 0.3, fadeOut: 0.5 }], durationFrom: "clip", width: 320, format: "mp4", out });
    expect(r.duration).toBeCloseTo(2, 3);
    expect(r.audio?.muxed).toBe(true);
    expect(r.audio!.segments).toBeGreaterThan(0);
    const streams = execFileSync(ff!.path.replace(/ffmpeg$/, "ffprobe"), ["-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", out], { encoding: "utf8" });
    expect(streams).toMatch(/video/);
    expect(streams).toMatch(/audio/);
  }, 120_000);

  it("keys a green screen picture into a PNG with alpha", async () => {
    ffmpeg("-f", "lavfi", "-i", "color=c=0x14e61e:size=64x64", "-f", "lavfi", "-i", "color=c=0xc89678:size=32x32", "-filter_complex", "[0][1]overlay=16:16", "-frames:v", "1", pic);
    const r = await cutout(pic, { key: { color: "green" }, out: join(tmp, "screen-cutout.png") });
    expect(r).toMatchObject({ source: "image", output: "cutout", method: "key", width: 64, height: 64 });
    const still = await renderStill(customItem('function frame(t, $) { return $.image("cut", 0, 0, 64, 64, { fit: "fill" }); }', { placement: "full", duration: 1 }), { media: { cut: r.file }, aspect: { width: 64, height: 64 }, t: 0, out: join(tmp, "check.png") });
    expect(still.warnings).toEqual([]);
  }, 60_000);

  // Colour: what a graphic draws is what a player shows. Saturated patches moved by up to 40 levels before (an
  // untagged BT.601 file read as BT.709), and footage frames came back shifted by up to 24.
  const PATCHES = ["#ff0000", "#00ff00", "#0000ff", "#d9a07a", "#2a6fdb", "#f2c14e", "#808080", "#ffffff"];
  const patchesItem = customItem(`function frame(t, $) { var c = ${JSON.stringify(PATCHES)}; return c.map(function (f, i) { return '<rect x="' + (i % 4) * $.W / 4 + '" y="' + Math.floor(i / 4) * $.H / 2 + '" width="' + $.W / 4 + '" height="' + $.H / 2 + '" fill="' + f + '"/>'; }).join(""); }`, { placement: "full", duration: 1 });
  const ffprobe = (file: string) => execFileSync(ff!.path.replace(/ffmpeg$/, "ffprobe"), ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=color_space,color_primaries,color_transfer,color_range", "-of", "json", file], { encoding: "utf8" });
  /** The patches' centres, decoded the way the file's tags say (as a player does). */
  const centres = (file: string) => {
    const buf = execFileSync(ff!.path, ["-v", "error", "-i", file, "-frames:v", "1", "-vf", "scale=in_color_matrix=auto:in_range=auto,format=rgb24", "-f", "rawvideo", "-"], { maxBuffer: 16 << 20 });
    return PATCHES.map((_, i) => {
      const x = (i % 4) * 160 + 80, y = Math.floor(i / 4) * 180 + 90, o = (y * 640 + x) * 3;
      return [buf[o]!, buf[o + 1]!, buf[o + 2]!];
    });
  };
  const worst = (got: number[][]) => Math.max(...got.flatMap((g, i) => g.map((v, j) => Math.abs(v - parseInt(PATCHES[i]!.slice(1 + j * 2, 3 + j * 2), 16)))));

  it("writes MP4 and ProRes in BT.709, tagged, so players show the graphic's own colours", async () => {
    const mp4 = join(tmp, "patches.mp4"), mov = join(tmp, "patches.mov");
    await renderVideo(patchesItem, { aspect: { width: 640, height: 360 }, duration: 0.2, format: "mp4", out: mp4 });
    expect(JSON.parse(ffprobe(mp4)).streams[0]).toEqual({ color_range: "tv", color_space: "bt709", color_transfer: "bt709", color_primaries: "bt709" });
    expect(worst(centres(mp4))).toBeLessThanOrEqual(6);
    if (ff!.encoders.has("prores_ks")) {
      await renderVideo(patchesItem, { aspect: { width: 640, height: 360 }, duration: 0.2, format: "mov", out: mov });
      expect(JSON.parse(ffprobe(mov)).streams[0]).toMatchObject({ color_space: "bt709", color_transfer: "bt709", color_primaries: "bt709" });
      expect(worst(centres(mov))).toBeLessThanOrEqual(2);
    }
  }, 60_000);

  it("reads footage with its own matrix: a BT.709 clip's colours survive a graphic", async () => {
    const mp4 = join(tmp, "patches-src.mp4");
    await renderVideo(patchesItem, { aspect: { width: 640, height: 360 }, duration: 0.5, format: "mp4", out: mp4 });
    expect(probeMedia(mp4).color).toEqual({ matrix: "bt709", range: "tv", tagged: true });
    const still = await renderStill(customItem('function frame(t, $) { return $.video("clip", 0, 0, $.W, $.H); }', { placement: "full", duration: 0.5 }), { media: { clip: mp4 }, aspect: { width: 640, height: 360 }, t: 0.2, out: join(tmp, "patches-read.png") });
    expect(still.warnings).toEqual([]);
    expect(worst(centres(join(tmp, "patches-read.png")))).toBeLessThanOrEqual(8);
  }, 60_000);
});

describe("footage colour without tags", () => {
  it("guesses as players do: BT.709 from 720 lines up, BT.601 below, full range for yuvj", () => {
    expect(pictureColorOf({ pix_fmt: "yuv420p", width: 1920, height: 1080 })).toEqual({ matrix: "bt709", range: "tv", tagged: false });
    expect(pictureColorOf({ pix_fmt: "yuv420p", width: 640, height: 480 })).toEqual({ matrix: "bt601", range: "tv", tagged: false });
    expect(pictureColorOf({ pix_fmt: "yuvj420p", width: 640, height: 480 })).toEqual({ matrix: "bt601", range: "pc", tagged: false });
    expect(pictureColorOf({ pix_fmt: "yuv420p10le", width: 3840, height: 2160, color_space: "bt2020nc", color_range: "tv" })).toEqual({ matrix: "bt2020", range: "tv", tagged: true });
    expect(pictureColorOf({ pix_fmt: "yuv420p", width: 640, height: 360, color_space: "smpte170m" })).toEqual({ matrix: "bt601", range: "tv", tagged: true });
    expect(pictureColorOf({ pix_fmt: "rgb24", width: 640, height: 360 })).toBeUndefined();
  });
});
