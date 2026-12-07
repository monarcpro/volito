import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Resvg } from "@resvg/resvg-js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer } from "../src/mcp.js";
import { MIX_KINDS, type SceneFacts, filmJsonSchema, isFilmDoc, layersAt, mixMarkup, namespaceIds, parseFilm, placeTransition, resolveTimeline, sceneTime, timelineText } from "../src/film.js";
import { closeFilm, filmFrame, filmFrom, filmSound, isFilmFile, loadFilm, openFilm, renderFilm, renderFilmSheet, validateFilm } from "../src/node/film.js";
import { findItem, library } from "../src/node/packs.js";
import { blurOf, frameDocument, openSession, pngEncode, renderVideo } from "../src/node/render.js";
import { customItem } from "../src/pack.js";
import { fontFilesForDocument } from "../src/node/fonts.js";

const lib = library();
const full = (natural: number, extra: Partial<SceneFacts> = {}): SceneFacts => ({ natural, placement: "full", ...extra });

describe("film timeline", () => {
  it("puts full-frame scenes one after another and overlays with the scene before them", () => {
    const tl = resolveTimeline([full(4, { id: "a" }), full(3, { id: "b" }), { natural: 2, placement: "overlay", id: "o" }, full(5, { id: "c" })]);
    expect(tl.errors).toEqual([]);
    expect(tl.scenes.map((s) => [s.id, s.start, s.end, s.track])).toEqual([["a", 0, 4, 0], ["b", 4, 7, 0], ["o", 4, 6, 1], ["c", 7, 12, 0]]);
    expect(tl.duration).toBe(12);
    expect(timelineText(tl)).toMatch(/film 12\.00 s · 4 scenes/);
  });

  it("places a scene by another: its end, its start, a little before or after", () => {
    const tl = resolveTimeline([full(4, { id: "hook" }), full(3, { id: "turn", start: "hook - 0.5" }), { natural: 2, placement: "overlay", id: "name", start: "turn.start + 1.2" }, full(2, { id: "late", start: 20 })]);
    expect(tl.errors).toEqual([]);
    expect(tl.scenes.map((s) => s.start)).toEqual([0, 3.5, 4.7, 20]);
    // A scene may be placed by one listed after it; a circle and an unknown name are refused.
    expect(resolveTimeline([full(2, { id: "b", start: "a" }), full(3, { id: "a", start: 0 })]).scenes.map((s) => s.start)).toEqual([3, 0]);
    // With no start of its own, "a" follows "b" — which waits for "a": that is a circle too.
    expect(resolveTimeline([full(2, { id: "b", start: "a" }), full(3, { id: "a" })]).errors[0]!.message).toMatch(/placed by a scene that is placed by it/);
    expect(resolveTimeline([full(2, { id: "a", start: "b" }), full(2, { id: "b", start: "a" })]).errors[0]!.message).toMatch(/placed by a scene that is placed by it/);
    expect(resolveTimeline([full(2, { id: "a", start: "nope + 1" })]).errors[0]!.message).toMatch(/no scene named "nope"/);
    expect(resolveTimeline([full(2, { id: "a" }), full(2, { id: "a" })]).errors[0]!.message).toMatch(/two scenes are named/);
  });

  it("plays a scene's own time from a point and at a rate", () => {
    const tl = resolveTimeline([full(6, { id: "a", from: 1, rate: 2 })]);
    const a = tl.scenes[0]!;
    // 5 s of its own time left, at twice the speed: 2.5 s on the timeline.
    expect([a.start, a.end, a.programDuration]).toEqual([0, 2.5, 6]);
    expect(sceneTime(a, 1)).toBeCloseTo(3);
  });

  it("mixes the incoming scene over the outgoing one, which holds its last frame", () => {
    const tl = resolveTimeline([full(2, { id: "a" }), full(3, { id: "b", transition: { kind: "fade", duration: 0.5 } })]);
    expect(tl.scenes[1]!.transition).toMatchObject({ kind: "fade", duration: 0.5 });
    const mid = layersAt(tl, 2.25);
    expect(mid.map((l) => [l.scene.id, !!l.held, l.mix ? Math.round(l.mix.p * 100) / 100 : null])).toEqual([["a", true, null], ["b", false, 0.5]]);
    // The held scene is drawn at its last moment.
    expect(mid[0]!.t).toBeCloseTo(2);
    expect(layersAt(tl, 1).map((l) => l.scene.id)).toEqual(["a"]);
    expect(layersAt(tl, 2.6).map((l) => l.scene.id)).toEqual(["b"]);
    // The film's last frame belongs to its last scene.
    expect(layersAt(tl, 5).map((l) => l.scene.id)).toEqual(["b"]);
    expect(placeTransition("cut")).toBeNull();
    expect(placeTransition({ item: "transitions/ink" })).toMatchObject({ kind: "item", item: "transitions/ink" });
  });

  it("draws every mix, and keeps two scenes' ids apart in one frame", () => {
    for (const kind of MIX_KINDS.filter((k) => k !== "cut")) {
      const m = mixMarkup({ kind, duration: 0.5, direction: "left" }, 0.4, "<rect id='a'/>", "<rect id='b'/>", 1920, 1080, "u1");
      expect(m.svg.length, kind).toBeGreaterThan(20);
    }
    // A cross zoom keeps both scenes at or above full size: the film's ground never shows at the edges.
    const zoom = (p: number) => mixMarkup({ kind: "zoom", duration: 0.5, direction: "left" }, p, "<rect id='a'/>", "<rect id='b'/>", 1920, 1080, "u1").svg;
    for (const p of [0, 0.2, 0.5, 0.8, 1]) for (const m of zoom(p).matchAll(/scale\(([\d.]+)\)/g)) expect(Number(m[1]), `zoom at ${p}`).toBeGreaterThanOrEqual(1);
    // The old scene is never a faded layer (resvg aborts on a faded, scaled-up scene that holds layers of its own):
    // it is drawn whole under the new one fading in, and is gone once the new one covers it.
    expect(zoom(0.3)).toMatch(/^<g transform="[^"]+"><rect id='a'\/><\/g><g transform="[^"]+" opacity="0\.\d+"><rect id='b'\/><\/g>$/);
    expect(zoom(0.8)).toMatch(/^<g transform="[^"]+"><rect id='b'\/><\/g>$/);
    const one = namespaceIds({ svg: '<rect fill="url(#mggr1)" filter="url(#mg-md)"/><use href="#mggr1"/>', defs: '<linearGradient id="mggr1"/>' }, "f0-");
    expect(one.defs).toBe('<linearGradient id="f0-mggr1"/>');
    // Its own ids are prefixed everywhere; the runtime's standard shadow is shared and left alone.
    expect(one.svg).toBe('<rect fill="url(#f0-mggr1)" filter="url(#mg-md)"/><use href="#f0-mggr1"/>');
  });
});

describe("films", () => {
  it("are told from Graphic specs, and checked for shape", () => {
    expect(isFilmDoc({ volito: 1, scenes: [] })).toBe(true);
    expect(isFilmDoc({ volito: 1, item: "stat" })).toBe(false);
    expect(parseFilm({ volito: 1, scenes: [{ item: "stat", nope: 1 }] }).errors[0]!.message).toMatch(/unknown field "nope"/);
    expect(parseFilm({ volito: 1, scenes: [{}] }).errors[0]!.message).toMatch(/give item, program or code/);
    expect(parseFilm({ scenes: [{ item: "stat" }] }).errors[0]!.message).toMatch(/missing "volito": 1/);
    expect(filmJsonSchema().title).toBe("Volito Film");
  });

  it("start from a list of moments with their slots written out, and warn while a slot is still its example", () => {
    const film = filmFrom(["question-typed", "product-reveal", "cta-button"], lib, { transition: "zoom" });
    expect(film.scenes.map((s) => s.id)).toEqual(["question-typed", "product-reveal", "cta-button"]);
    expect(film.scenes[1]!.props).toMatchObject({ name: "Tempo" });
    const rep = validateFilm(film, { lib });
    expect(rep.ok).toBe(true);
    expect(rep.duration).toBeCloseTo(14);
    expect(rep.warnings.some((w) => w.path === "scenes.1.props.name" && /still the example/.test(w.message))).toBe(true);
    // Filled with the creator's own, the warning for that slot is gone.
    film.scenes[1]!.props = { ...film.scenes[1]!.props, name: "Harbor" };
    expect(validateFilm(film, { lib }).warnings.some((w) => w.path === "scenes.1.props.name")).toBe(false);
    expect(validateFilm({ volito: 1, scenes: [{ item: "moments/nope" }] }, { lib }).ok).toBe(false);
    expect(validateFilm({ volito: 1, scenes: [{ item: "stat", transition: { item: "transitions/nope" } }, { item: "stat", transition: { item: "transitions/nope" } }] }, { lib }).errors.some((e) => /transition/.test(e.path))).toBe(true);
  });

  it("take a scene from an item folder beside the film file, and hold it to the same rules", () => {
    const dir = mkdtempSync(join(tmpdir(), "volito-film-own-"));
    try {
      cpSync(join(import.meta.dirname, "../templates/moment"), join(dir, "my-claim"), { recursive: true });
      writeFileSync(join(dir, "film.json"), JSON.stringify({ volito: 1, scenes: [{ id: "mine", item: "./my-claim", props: { headline: "Ship the film today" } }, { id: "end", item: "moments/logo-lockup", transition: "fade" }] }));
      const loaded = loadFilm(join(dir, "film.json"));
      const rep = validateFilm(loaded.film, { dir: loaded.dir, lib });
      expect(rep.errors).toEqual([]);
      expect(rep.ok).toBe(true);
      // The folder is a moment too: a slot left on its example is reported, a filled one is not.
      expect(rep.warnings.some((w) => w.path === "scenes.0.props.line" && /still the example/.test(w.message))).toBe(true);
      expect(rep.warnings.some((w) => w.path === "scenes.0.props.headline")).toBe(false);
      // A folder that is not there is an error at that scene, not a guess at a pack item.
      expect(validateFilm({ volito: 1, scenes: [{ item: "./nope/claim" }] }, { dir, lib }).errors[0]!.path).toBe("scenes.0.item");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("render a cross zoom, and every other kind, out of a scene that holds a faded word and shapes reaching far past the frame", async () => {
    // Before, resvg aborted the whole process on these frames: the zoom made the old scene a faded group at 1.5×
    // and more, and a faded word inside it (a layer in a layer) beside a long turned bar was enough.
    const dir = mkdtempSync(join(tmpdir(), "volito-film-zoom-"));
    try {
      const scene = (id: string, code: string) => {
        cpSync(join(import.meta.dirname, "../templates/moment"), join(dir, id), { recursive: true });
        writeFileSync(join(dir, id, "item.json"), JSON.stringify({ id, name: id, description: "a test scene for the cross zoom, drawn by its frame.js", category: "scene", placement: "full", duration: { default: 1, min: 0.5, max: 10 }, props: {} }));
        writeFileSync(join(dir, id, "frame.js"), code);
      };
      scene("a", `function frame(t, $) { return $.rect(0, 0, $.W, $.H, { fill: "#FFFFFF" }) + '<rect x="700" y="-660" width="220" height="3520" fill="#CCD4EE" transform="rotate(24 1428 540)"/>' + $.text("1", { x: 160, y: 460, size: 28, fill: "#123456", op: 0.5 }); }`);
      scene("b", `function frame(t, $) { return $.rect(0, 0, $.W, $.H, { fill: "#0E1A2E" }); }`);
      writeFileSync(join(dir, "film.json"), JSON.stringify({ volito: 1, transition: { kind: "zoom", duration: 0.5 }, scenes: [{ id: "a", item: "./a" }, { id: "b", item: "./b" }] }));
      const fs = await openFilm(loadFilm(join(dir, "film.json")), lib, { width: 320 });
      try {
        for (const t of [1.05, 1.2, 1.35, 1.4, 1.45]) {
          const job = await filmFrame(fs, t);
          expect(new Resvg(job.doc, { font: { fontFiles: job.fonts, loadSystemFonts: false } }).render().asPng().length, `t = ${t}`).toBeGreaterThan(100);
        }
      } finally {
        await closeFilm(fs);
      }
      // Every kind the film draws itself gets through the renderer on the same two scenes, start to end.
      for (const kind of MIX_KINDS.filter((k) => k !== "cut")) {
        const f = await openFilm(loadFilm({ volito: 1, transition: { kind, duration: 0.5 }, scenes: [{ id: "a", item: join(dir, "a") }, { id: "b", item: join(dir, "b") }] }), lib, { width: 240 });
        try {
          for (const t of [1.02, 1.12, 1.25, 1.38, 1.48]) {
            const job = await filmFrame(f, t);
            expect(new Resvg(job.doc, { font: { fontFiles: job.fonts, loadSystemFonts: false } }).render().asPng().length, `${kind} at ${t}`).toBeGreaterThan(100);
          }
        } finally {
          await closeFilm(f);
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  it("draw one scene exactly as the graphic alone, and two scenes mixed in one frame", async () => {
    const loaded = loadFilm({ volito: 1, style: "premiere", scenes: [{ id: "a", item: "moments/stat-punch", duration: 3 }, { id: "b", item: "moments/headline-reveal", transition: { kind: "push", duration: 0.4 } }] });
    const fs = await openFilm(loaded, lib, { width: 480 });
    try {
      // Alone on screen, a scene is the same document as the graphic rendered by itself (on the film's ground).
      const alone = await filmFrame(fs, 2.2);
      const s = await openSession(findItem("moments/stat-punch", lib), { style: "premiere", duration: 3, width: 480, fps: 30 });
      const f = s.runner.frame(2.2);
      const doc = frameDocument(s.built.program, f, 480, 270, { background: "#000000" });
      expect(alone.doc).toBe(doc);
      expect(alone.fonts).toEqual(fontFilesForDocument(doc));
      // In the middle of the push both scenes are in the frame, each with its own ids.
      const mixed = await filmFrame(fs, 3.2);
      expect(mixed.doc).toMatch(/id="f0-/);
      expect(mixed.doc).toMatch(/id="f1-/);
      // A push: the outgoing scene half out to the left, the incoming one half in from the right.
      expect(mixed.doc).toContain('<g transform="translate(-960 0)">');
      expect(mixed.doc).toContain('<g transform="translate(960 0)">');
      // The sound is every scene's own, at the film's times.
      const sound = await filmSound(fs);
      expect(sound.spec.cues!.some((c) => c.at >= 3)).toBe(true);
      expect(sound.spec.cues!.every((c) => c.at >= 0 && c.at <= fs.duration)).toBe(true);
    } finally {
      await closeFilm(fs);
    }
  }, 60_000);

  it("render to frames, a contact sheet and a file found by its name", async () => {
    const dir = mkdtempSync(join(tmpdir(), "volito-film-"));
    try {
      const file = join(dir, "tiny.json");
      writeFileSync(file, JSON.stringify({ volito: 1, aspect: "1:1", fps: 10, scenes: [{ id: "a", item: "moments/three-word-cut", duration: 1 }, { id: "b", item: "moments/static-caption", duration: 1, transition: "fade" }, { id: "o", item: "essentials/lower-third", start: "a.start + 0.2", duration: 1.2 }] }));
      expect(isFilmFile(file)).toBe(true);
      const loaded = loadFilm(file);
      const r = await renderFilm(loaded, lib, { format: "png", out: join(dir, "frames"), width: 120 });
      expect([r.frames, r.duration, r.scenes, r.width, r.height]).toEqual([20, 2, 3, 120, 120]);
      expect(readdirSync(join(dir, "frames")).length).toBe(20);
      const sheet = await renderFilmSheet(loaded, lib, { tileWidth: 120 });
      expect(sheet.png.subarray(1, 4).toString()).toBe("PNG");
      expect(sheet.times.length).toBeGreaterThanOrEqual(4);
      // A stretch of it.
      const part = await renderFilm(loaded, lib, { format: "png", out: join(dir, "part"), width: 120, from: 0.5, to: 1.5 });
      expect(part.frames).toBe(10);
      expect(existsSync(join(dir, "part", "frame_00010.png"))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);
});

describe("motion blur and ranges", () => {
  it("leaves a still graphic exactly as it is and smears a moving one", async () => {
    expect(blurOf(true)).toEqual({ shutter: 180, samples: 12 });
    expect(blurOf({ shutter: 9999, samples: 1 })).toEqual({ shutter: 720, samples: 2 });
    expect(blurOf(false)).toBeNull();
    const dir = mkdtempSync(join(tmpdir(), "volito-blur-"));
    try {
      const still = customItem("function frame(t, $) { return $.rect(100, 100, 200, 200, { fill: '#FFFFFF' }); }", { duration: 0.3, placement: "full" });
      const moving = customItem("function frame(t, $) { return $.rect(100 + t * 3000, 100, 200, 200, { fill: '#FFFFFF' }); }", { duration: 0.3, placement: "full" });
      const frames = async (item: typeof still, name: string, blur: boolean) => {
        const out = join(dir, name);
        await renderVideo(item, { format: "png", out, width: 160, fps: 10, ...(blur ? { motionBlur: { shutter: 360, samples: 6 } } : {}) });
        return readdirSync(out).sort().map((f) => readFileSync(join(out, f)));
      };
      const a = await frames(still, "still", false), b = await frames(still, "still-blur", true);
      expect(b.map((x) => x.length)).toEqual(a.map((x) => x.length));
      expect(b.every((x, i) => x.equals(a[i]!))).toBe(true);
      const c = await frames(moving, "move", false), d = await frames(moving, "move-blur", true);
      expect(d[1]!.equals(c[1]!)).toBe(false);
      // A stretch of a graphic: only its frames.
      const r = await renderVideo(moving, { format: "png", out: join(dir, "range"), width: 160, fps: 10, from: 0.1, to: 0.3 });
      expect(r.frames).toBe(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  it("writes pixels as a PNG a reader accepts", () => {
    const px = new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 128]);
    const png = pngEncode(px, 2, 2);
    expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(png.readUInt32BE(16)).toBe(2);
    expect(png.readUInt32BE(20)).toBe(2);
    expect(png.subarray(png.length - 8, png.length - 4).toString("latin1")).toBe("IEND");
  });
});

describe("mcp: moments and films", () => {
  it("searches, lists moments, gives one's spec and makes a film", async () => {
    const server = createMcpServer();
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    const client = new Client({ name: "test", version: "1.0.0" });
    await client.connect(b);
    type Reply = { isError?: boolean; content: Array<{ type: string; text?: string; mimeType?: string }> };
    const call = async (name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as Reply;
    const textOf = (r: Reply) => r.content.filter((c) => c.type === "text").map((c) => c.text).join("\n");
    expect((await client.listTools()).tools.map((t) => t.name)).toEqual(expect.arrayContaining(["motion_search", "motion_moments", "motion_moment", "motion_film"]));
    // A film is written; the Moments are a quick cut and source to learn from, and the instructions say which is which.
    expect(client.getInstructions()).toMatch(/WRITE its scenes/);
    expect(client.getInstructions()).toMatch(/motion_moments \/ motion_moment browse the Moments/);
    expect(textOf(await call("motion_search", { query: "customer quote with stars", limit: 3 }))).toMatch(/moments\/testimonial · proof moment/);
    const ctas = textOf(await call("motion_moments", { role: "cta" }));
    expect(ctas).toMatch(/moments\/cta-button/);
    expect(ctas).not.toMatch(/moments\/stat-punch/);
    expect(ctas).toMatch(/why: /);
    const spec = await call("motion_moment", { moment: "stat-punch", sheet: true });
    expect(spec.content[0]).toMatchObject({ type: "image", mimeType: "image/png" });
    expect(textOf(spec)).toMatch(/Yours to fill/);
    expect((await call("motion_moment", { moment: "essentials/stat" })).isError).toBe(true);
    const film = { volito: 1, aspect: "1:1", fps: 10, scenes: [{ id: "hook", item: "moments/three-word-cut", duration: 1 }, { id: "end", item: "moments/cta-button", duration: 1, transition: "fade" }] };
    const valid = textOf(await call("motion_film", { film }));
    expect(valid).toMatch(/^Valid\./);
    expect(valid).toMatch(/still the example/);
    expect(textOf(await call("motion_film", { film: { volito: 1, scenes: [{ item: "moments/nope" }] } }))).toMatch(/^Not valid\./);
    const preview = await call("motion_film", { film, action: "preview" });
    expect(preview.content[0]).toMatchObject({ type: "image", mimeType: "image/png" });
    const still = await call("motion_film", { film, action: "still", t: 1.2, width: 160 });
    expect(still.content[0]).toMatchObject({ type: "image", mimeType: "image/png" });
    expect(textOf(still)).toMatch(/160×160 at 1\.20 s of 2\.00 s/);
    const dir = mkdtempSync(join(tmpdir(), "volito-mcp-film-"));
    try {
      const out = join(dir, "frames");
      const done = textOf(await call("motion_film", { film, action: "render", format: "png", out, width: 96 }));
      expect(done).toMatch(/2 scenes · 96×96 · 10 fps · 2\.00 s · 20 frames/);
      expect(readdirSync(out).length).toBe(20);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    await client.close();
  }, 120_000);
});
