import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { library } from "../src/node/packs.js";
import { loadFilm, openFilm, closeFilm, renderFilmStill, validateFilm } from "../src/node/film.js";
import { ALL_STYLES } from "../src/engine.js";
import { createFsAdapter } from "../src/sdk/adapters/fs.js";
import {
  EditError,
  type FilmSpec,
  type PatchOp,
  applyPatch,
  createMemoryAdapter,
  editFilm,
  editGraphic,
  getAt,
  libraryFromCatalog,
  libraryFromItems,
  loadLibrary,
  playerPreview,
  pointer,
} from "../src/sdk/index.js";

const lib = libraryFromItems(library().items, { styles: ALL_STYLES.map((s) => s.name) });

const FILM: FilmSpec = {
  volito: 1,
  aspect: "16:9",
  style: "premiere",
  scenes: [
    { id: "hook", item: "moments/question-typed", props: { question: "Still editing by hand?" } },
    { item: "essentials/title-card", props: { title: "Meet Volito" }, transition: "fade" },
    { id: "name", item: "essentials/lower-third", start: "hook.start + 0.5", props: { name: "Ada Lovelace", role: "Engineer" } },
  ],
};

const tmp = mkdtempSync(join(tmpdir(), "volito-sdk-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("JSON Patch", () => {
  it("applies add, remove and replace without touching the original, and inverts them", () => {
    const doc = { a: { b: [1, 2, 3] }, c: "x" };
    const patches: PatchOp[] = [
      { op: "add", path: "/a/b/1", value: 9 },
      { op: "remove", path: "/c" },
      { op: "replace", path: "/a/b/0", value: 0 },
      { op: "add", path: "/d~1e", value: { f: true } },
      { op: "add", path: "/a/b/-", value: 4 },
    ];
    const { doc: next, inverse } = applyPatch(doc, patches);
    expect(next).toEqual({ a: { b: [0, 9, 2, 3, 4] }, "d/e": { f: true } });
    expect(doc).toEqual({ a: { b: [1, 2, 3] }, c: "x" });
    expect(Object.isFrozen(next) && Object.isFrozen(next.a.b)).toBe(true);
    expect(applyPatch(next, inverse).doc).toEqual(doc);
  });

  it("shares what a patch does not touch", () => {
    const doc = applyPatch({ a: { x: 1 }, b: { y: 2 } }, []).doc;
    const next = applyPatch(doc, [{ op: "replace", path: "/a/x", value: 5 }]).doc;
    expect(next.b).toBe(doc.b);
    expect(next.a).not.toBe(doc.a);
  });

  it("refuses bad paths and non-JSON values", () => {
    expect(() => applyPatch({ a: 1 }, [{ op: "replace", path: "/b", value: 1 }])).toThrow(/nothing at \/b/);
    expect(() => applyPatch({ a: [1] }, [{ op: "add", path: "/a/5", value: 1 }])).toThrow(/past the end/);
    expect(() => applyPatch({}, [{ op: "add", path: "/f", value: () => 1 }])).toThrow(/only JSON values/);
    expect(() => applyPatch({}, [{ op: "add", path: "/n", value: Number.NaN }])).toThrow(/finite/);
    expect(pointer("scenes", 2, "a/b~c")).toBe("/scenes/2/a~1b~0c");
    expect(getAt({ "a/b~c": 1 }, "/a~1b~0c")).toBe(1);
  });
});

describe("editFilm", () => {
  it("gives every scene an id and opens JSON text", () => {
    const film = editFilm(JSON.stringify(FILM));
    expect(film.scenes().map((s) => s.id)).toEqual(["hook", "s2", "name"]);
    expect(film.doc.scenes[1]).toEqual({ id: "s2", item: "essentials/title-card", props: { title: "Meet Volito" }, transition: "fade" });
    expect(() => editFilm("{")).toThrow(EditError);
    expect(() => editFilm({ volito: 1 } as never)).toThrow(/list of scenes/);
  });

  it("keeps the document frozen and the original untouched", () => {
    const input = structuredClone(FILM);
    const film = editFilm(input);
    film.setProps("hook", { question: "New?" });
    expect(input.scenes[0]!.props).toEqual({ question: "Still editing by hand?" });
    expect(() => {
      (film.doc.scenes[0]!.props as Record<string, unknown>).question = "x";
    }).toThrow(TypeError);
  });

  it("edits props, style, colours, motion, timing and transitions as patches", () => {
    const film = editFilm(FILM, { library: lib });
    const events: PatchOp[][] = [];
    film.on("patch", (e) => events.push(e.patches));
    film.setProps("name", { role: null, name: "Grace Hopper" });
    expect(film.scene("name")!.props).toEqual({ name: "Grace Hopper" });
    expect(events.at(-1)).toEqual([
      { op: "remove", path: "/scenes/2/props/role" },
      { op: "replace", path: "/scenes/2/props/name", value: "Grace Hopper" },
    ]);
    film.setStyle("cobalt").setColors({ accent: "#FF6A3D" }).setColors({ accent: "#2433E8" }, "hook");
    expect(film.doc.style).toBe("cobalt");
    expect(film.doc.colors).toEqual({ accent: "#FF6A3D" });
    expect(film.scene("hook")!.colors).toEqual({ accent: "#2433E8" });
    film.setColors({ accent: null });
    expect(film.doc.colors).toBeUndefined();

    film.setMotion("name", "*", { ease: "bouncy" });
    film.setMotion("name", "*", { speed: 1.2 });
    expect(film.scene("name")!.motion).toEqual({ "*": { ease: "bouncy", speed: 1.2 } });
    film.setMotion("name", "*", { ease: null, speed: null });
    expect(film.scene("name")!.motion).toBeUndefined();

    film.setTiming("s2", { duration: 3, rate: 1.5 });
    expect(film.scene("s2")).toMatchObject({ duration: 3, rate: 1.5 });
    film.setTiming("s2", { rate: null });
    expect(film.scene("s2")!.rate).toBeUndefined();

    film.setTransition("s2", { kind: "push", direction: "up" }).setTransition(null, "fade");
    expect(film.scene("s2")!.transition).toEqual({ kind: "push", direction: "up" });
    expect(film.doc.transition).toBe("fade");
    film.set({ aspect: "9:16", name: "Launch" });
    expect(film.doc).toMatchObject({ aspect: "9:16", name: "Launch" });
  });

  it("swaps a scene between an item and code", () => {
    const film = editFilm(FILM);
    film.setCode("s2", "function frame(t, $) { return ''; }", "full");
    expect(film.scene("s2")).toMatchObject({ code: expect.stringContaining("frame"), placement: "full" });
    expect(film.scene("s2")!.item).toBeUndefined();
    film.setItem("s2", "essentials/headline", { text: "Hi" });
    expect(film.scene("s2")).toEqual({ id: "s2", item: "essentials/headline", props: { text: "Hi" }, transition: "fade" });
  });

  it("adds, moves, duplicates, renames and removes scenes by id", () => {
    const film = editFilm(FILM);
    const id = film.addScene({ item: "essentials/end-card" });
    expect(id).toBe("end-card");
    expect(film.addScene({ item: "essentials/end-card" }, { before: "hook" })).toBe("end-card-2");
    expect(film.scenes().map((s) => s.id)).toEqual(["end-card-2", "hook", "s2", "name", "end-card"]);
    film.moveScene("end-card-2", { after: "end-card" });
    expect(film.scenes().map((s) => s.id)).toEqual(["hook", "s2", "name", "end-card", "end-card-2"]);
    film.moveScene("name", { index: 0 });
    expect(film.scenes()[0]!.id).toBe("name");
    expect(film.duplicateScene("s2")).toBe("s2-2");
    expect(film.indexOf("s2-2")).toBe(film.indexOf("s2") + 1);
    film.removeScene("end-card-2");
    expect(film.scene("end-card-2")).toBeUndefined();
    expect(() => film.addScene({ id: "HOOK", item: "essentials/headline" })).toThrow(/already a scene/);
    expect(() => film.addScene({ id: "prev", item: "essentials/headline" })).toThrow(/prev/);
    expect(() => film.addScene({ id: "bad id!", item: "essentials/headline" })).toThrow(/not a scene id/);
    expect(() => film.moveScene("hook", { after: "hook" })).toThrow(/beside itself/);
  });

  it("rewrites the starts that name a renamed scene, and will not remove a scene others are placed by", () => {
    const film = editFilm({
      volito: 1,
      scenes: [
        { id: "Hook", item: "essentials/headline" },
        { id: "a", item: "essentials/lower-third", start: "hook" },
        { id: "b", item: "essentials/lower-third", start: "HOOK.start + 1.2" },
        { id: "c", item: "essentials/lower-third", start: " hook - 0.4 " },
        { id: "d", item: "essentials/lower-third", start: "hooky" },
        { id: "hooky", item: "essentials/headline" },
      ],
    });
    expect(film.referencesTo("hook").sort()).toEqual(["a", "b", "c"]);
    expect(() => film.removeScene("hook")).toThrow(/"a", "b", "c"/);
    film.renameScene("hook", "opener");
    expect(film.scenes().map((s) => s.scene.start)).toEqual([undefined, "opener", "opener.start + 1.2", " opener - 0.4 ", "hooky", undefined]);
    film.undo();
    expect(film.scene("b")!.start).toBe("HOOK.start + 1.2");
    expect(film.scene("Hook")).toBeDefined();
  });

  it("refuses an edit that would make the film invalid, and says why", () => {
    const film = editFilm(FILM);
    expect(() => film.setTiming("s2", { rate: -1 })).toThrow(EditError);
    const r = film.can({ type: "setTransition", scene: "s2", transition: "sideways" as never });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/scenes\.1\.transition/);
    expect(film.can({ type: "setTiming", scene: "s2", start: "nowhere" })).toMatchObject({ ok: false, reason: expect.stringMatching(/no scene named "nowhere"/) });
    expect(film.can({ type: "setFilm", set: { aspect: "16:9" } })).toEqual({ ok: true });
    expect(() => film.set({ scenes: [] } as never)).toThrow(/addScene/);
    expect(() => film.setScene("s2", { id: "x" } as never)).toThrow(/renameScene/);
    expect(() => film.dispatch({ type: "nope" } as never)).toThrow(/unknown edit/);
    expect(() => film.removeScene("missing")).toThrow(/no scene "missing"/);
    // Nothing changed through all of it.
    expect(film.doc).toEqual(editFilm(FILM).doc);
    // Without strict, the edit goes through and validate() reports it.
    const loose = editFilm(FILM, { strict: false });
    loose.setTiming("s2", { rate: -1 });
    expect(loose.validate().ok).toBe(false);
  });

  it("refuses a circle of starts, with or without a library", () => {
    for (const library of [undefined, lib]) {
      const film = editFilm({ volito: 1, scenes: [{ id: "a", item: "essentials/headline" }, { id: "b", item: "essentials/lower-third", start: "a" }] }, { library });
      expect(film.can({ type: "setTiming", scene: "a", start: "b + 1" })).toMatchObject({ ok: false, reason: expect.stringMatching(/placed by a scene that is placed by it/) });
      expect(film.can({ type: "setTiming", scene: "a", start: 2 })).toEqual({ ok: true });
    }
  });

  it("a film keeps at least one scene", () => {
    const film = editFilm({ volito: 1, scenes: [{ id: "only", item: "essentials/headline" }] });
    expect(() => film.removeScene("only")).toThrow(/at least one scene/);
    const empty = editFilm({ volito: 1, scenes: [] });
    expect(empty.validate().ok).toBe(false);
    empty.addScene({ item: "essentials/headline" });
    expect(empty.validate().errors).toEqual([]);
  });
});

describe("history and batches", () => {
  it("undoes and redoes to the exact documents, with labels", () => {
    const film = editFilm(FILM);
    const states = [film.doc];
    film.setProps("hook", { question: "One?" });
    states.push(film.doc);
    film.batch(
      () => {
        film.setStyle("cobalt");
        film.moveScene("name", { index: 0 });
      },
      { label: "restyle" },
    );
    states.push(film.doc);
    const history: unknown[] = [];
    film.on("history", (h) => history.push(h));
    expect(film.undo()).toBe(true);
    expect(film.doc).toEqual(states[1]);
    expect(history.at(-1)).toEqual({ canUndo: true, canRedo: true, redoLabel: "restyle" });
    film.undo();
    expect(film.doc).toEqual(states[0]);
    expect(film.undo()).toBe(false);
    film.redo();
    film.redo();
    expect(film.doc).toEqual(states[2]);
    film.undo();
    film.setStyle("riso");
    expect(film.canRedo).toBe(false);
  });

  it("a batch is one change, one undo step, and nothing if it throws", () => {
    const film = editFilm(FILM);
    const changes: string[] = [];
    film.on("change", (e) => changes.push(e.origin));
    const before = film.doc;
    expect(() =>
      film.batch(() => {
        film.setStyle("cobalt");
        film.setProps("hook", { question: "?" });
        throw new Error("stop");
      }),
    ).toThrow("stop");
    expect(film.doc).toBe(before);
    expect(changes).toEqual([]);
    film.batch(() => {
      film.setStyle("cobalt");
      film.batch(() => film.setProps("hook", { question: "?" }));
    });
    expect(changes).toEqual(["local"]);
    film.undo();
    expect(film.doc).toEqual(before);
  });

  it("keeps a bounded history, or none", () => {
    const film = editFilm(FILM, { history: { limit: 2 } });
    for (const q of ["1", "2", "3"]) film.setProps("hook", { question: q });
    expect(film.undo() && film.undo()).toBe(true);
    expect(film.undo()).toBe(false);
    expect(film.scene("hook")!.props!.question).toBe("1");
    const none = editFilm(FILM, { history: false });
    none.setStyle("cobalt");
    expect(none.canUndo).toBe(false);
  });

  it("its patches rebuild the document elsewhere, and applyPatches takes them back in", () => {
    const film = editFilm(FILM);
    let mirror: FilmSpec = film.doc;
    film.on("patch", (e) => {
      mirror = applyPatch(mirror, e.patches).doc;
    });
    film.addScene({ item: "essentials/end-card" }, { after: "hook" });
    film.renameScene("s2", "title");
    film.moveScene("name", { index: 1 });
    film.undo();
    expect(mirror).toEqual(film.doc);

    const other = editFilm(FILM);
    const origins: string[] = [];
    other.on("change", (e) => origins.push(e.origin));
    const patches: PatchOp[] = [];
    film.on("patch", (e) => patches.push(...e.patches));
    film.setProps("hook", { question: "From a teammate" });
    other.applyPatches(patches);
    expect(other.scene("hook")!.props!.question).toBe("From a teammate");
    expect(origins).toEqual(["remote"]);
    expect(other.canUndo).toBe(false);
  });

  it("clears a history that no longer fits the document", () => {
    const film = editFilm(FILM);
    film.addScene({ id: "extra", item: "essentials/end-card" });
    film.applyPatches([{ op: "remove", path: "/scenes/3" }]);
    expect(() => film.undo()).toThrow(/history was cleared/);
    expect(film.canUndo).toBe(false);
  });
});

describe("saving", () => {
  it("writes the latest state once after a burst of edits, in order", async () => {
    const adapter = createMemoryAdapter();
    const writes: string[] = [];
    const write = adapter.write;
    adapter.write = async (p, d) => {
      writes.push(d);
      await new Promise((r) => setTimeout(r, 5));
      return write(p, d);
    };
    const film = editFilm(FILM, { persist: adapter, persistPath: "launch.json", persistDelay: 20 });
    const saved: string[] = [];
    film.on("persist:saved", (e) => saved.push(e.path));
    for (const q of ["a", "b", "c"]) film.setProps("hook", { question: q });
    await film.flush();
    expect(writes).toHaveLength(1);
    expect(JSON.parse(adapter.files.get("launch.json")!).scenes[0].props.question).toBe("c");
    expect(saved).toEqual(["launch.json"]);
    film.setProps("hook", { question: "d" });
    await film.flush();
    expect(writes).toHaveLength(2);
    expect(adapter.files.get("launch.json")!.endsWith("}\n")).toBe(true);
  });

  it("reports a failed save as an event, never as a failed edit", async () => {
    const errors: string[] = [];
    const film = editFilm(FILM, { persist: { read: async () => null, write: async () => Promise.reject(new Error("disk full")) }, persistDelay: 0 });
    film.on("persist:error", (e) => errors.push(e.error.message));
    film.setStyle("cobalt");
    await film.flush();
    expect(errors).toEqual(["disk full"]);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const quiet = editFilm(FILM, { persist: { read: async () => null, write: async () => Promise.reject(new Error("nope")) }, persistDelay: 0 });
    quiet.setStyle("cobalt");
    await quiet.flush();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/saving film\.json failed: nope/));
    warn.mockRestore();
  });

  it("the file adapter writes whole files, keeps versions and stays inside its folder", async () => {
    const fs = createFsAdapter({ root: tmp, versions: 2 });
    const film = editFilm(FILM, { persist: fs, persistPath: "films/launch.film.json", persistDelay: 0 });
    for (const s of ["cobalt", "riso", "tomato"]) {
      film.setStyle(s);
      await film.flush();
    }
    const text = readFileSync(join(tmp, "films/launch.film.json"), "utf8");
    expect(JSON.parse(text).style).toBe("tomato");
    expect(await fs.read("films/launch.film.json")).toBe(text);
    expect(await fs.read("films/missing.json")).toBeNull();
    const versions = await fs.versions("films/launch.film.json");
    expect(versions).toHaveLength(2);
    expect(JSON.parse(await fs.readVersion("films/launch.film.json", versions[0]!.id)).style).toBe("riso");
    expect(readdirSync(join(tmp, "films")).filter((f) => f.endsWith(".tmp"))).toEqual([]);
    await expect(fs.write("../escape.json", "{}")).rejects.toThrow(/outside/);
    await expect(fs.write("/abs.json", "{}")).rejects.toThrow(/relative/);
  });
});

describe("templates (overrides)", () => {
  it("opens with overrides, adds edits to them and returns only the changes", () => {
    const film = editFilm(FILM, { overrides: { "scenes.hook.props.question": "Tired of keyframes?", style: "cobalt", "scenes.name.props.role": null } });
    expect(film.scene("hook")!.props!.question).toBe("Tired of keyframes?");
    expect(film.scene("name")!.props).toEqual({ name: "Ada Lovelace" });
    film.setColors({ accent: "#FF6A3D" }, "s2");
    film.setMotion("hook", "question", { in: "typewriter" });
    expect(film.getOverrides()).toEqual({
      style: "cobalt",
      "scenes.hook.props.question": "Tired of keyframes?",
      "scenes.hook.motion.question.in": "typewriter",
      "scenes.s2.colors.accent": "#FF6A3D",
      "scenes.name.props.role": null,
    });
    // The overrides alone rebuild the same film from the template.
    expect(editFilm(FILM, { overrides: film.getOverrides() }).doc).toEqual(film.doc);
  });

  it("keeps the template's scenes as they are", () => {
    const film = editFilm(FILM, { overrides: {} });
    expect(film.can({ type: "removeScene", scene: "s2" })).toMatchObject({ ok: false, reason: expect.stringMatching(/template mode/) });
    expect(() => film.addScene({ item: "essentials/end-card" })).toThrow(/template mode/);
    expect(() => editFilm(FILM, { overrides: { "scenes.nope.props.x": 1 } })).toThrow(/no scene "nope"/);
    expect(() => editFilm(FILM, { overrides: { bogus: 1 } })).toThrow(/unknown film field/);
  });
});

describe("with the library", () => {
  it("places overlays and full-frame scenes exactly", () => {
    const film = editFilm(FILM, { library: lib });
    const tl = film.timeline();
    expect(tl.errors).toEqual([]);
    expect(tl.warnings).toEqual([]);
    const hook = tl.scenes[0]!, title = tl.scenes[1]!, name = tl.scenes[2]!;
    expect(title.start).toBeCloseTo(hook.end, 3);
    expect(name.start).toBeCloseTo(0.5, 3);
    expect(name.track).toBe(1);
    expect(film.duration).toBeCloseTo(title.end, 3);
    // Without a library the timeline is a guess, and says so.
    expect(editFilm(FILM).timeline().warnings.length).toBeGreaterThan(0);
  });

  it("finds scenes by item, pack, placement, words, track, transition and code", () => {
    const film = editFilm(FILM, { library: lib });
    film.addScene({ id: "mine", code: "function frame(t, $) { return ''; }" });
    expect(film.find({ item: "lower-third" })).toEqual(["name"]);
    expect(film.find({ pack: "essentials" })).toEqual(["s2", "name"]);
    expect(film.find({ placement: "overlay" })).toEqual(["name", "mine"]);
    expect(film.find({ text: "ADA" })).toEqual(["name"]);
    expect(film.find({ track: 1 })).toEqual(["name", "mine"]);
    expect(film.find({ transition: "fade" })).toEqual(["s2"]);
    expect(film.find({ code: true })).toEqual(["mine"]);
  });

  it("checks items, props, aspects and styles", () => {
    const film = editFilm(FILM, { library: lib });
    expect(film.validate()).toEqual({ ok: true, errors: [], warnings: [] });
    expect(() => film.setItem("s2", "essentials/nope")).toThrow(/no item "essentials\/nope"/);
    film.setProps("name", { nickname: "Ada" });
    film.setStyle("not-a-style");
    const r = film.validate();
    expect(r.ok).toBe(true);
    expect(r.warnings.map((w) => w.path)).toEqual(expect.arrayContaining(["scenes.2.props.nickname", "style"]));
  });

  it("builds a library from a catalog, and loads one with fetch", async () => {
    const catalog = { format: 1, styles: ["cobalt"], packs: [{ id: "demo", entries: [{ id: "card", name: "Card", placement: "full" as const, duration: { default: 3 }, props: { title: { type: "text", maxLength: 10 } } }] }] };
    const l = libraryFromCatalog(catalog);
    expect(l.item("card")?.ref).toBe("demo/card");
    expect(l.item("demo/card")?.duration.default).toBe(3);
    const asked: string[] = [];
    const fake = (async (url: string) => {
      asked.push(url);
      return url.endsWith("catalog.json") ? new Response("missing", { status: 404 }) : new Response(JSON.stringify(catalog));
    }) as unknown as typeof fetch;
    const loaded = await loadLibrary("https://example.test/volito/", fake);
    expect(asked).toEqual(["https://example.test/volito/dist/catalog.json", "https://example.test/volito/dist/registry.json"]);
    expect(loaded.styles()).toEqual(["cobalt"]);
    // From a page, a folder relative to it.
    vi.stubGlobal("location", { href: "https://site.test/docs/sdk" });
    asked.length = 0;
    await loadLibrary("/assets/volito/", fake);
    expect(asked[0]).toBe("https://site.test/assets/volito/dist/catalog.json");
    vi.unstubAllGlobals();
  });
});

describe("editGraphic", () => {
  it("edits one spec, keeps one source and validates it", () => {
    const g = editGraphic({ volito: 1, item: "essentials/lower-third", props: { name: "Priya" } }, { library: lib });
    g.setProps({ role: "Designer" }).setStyle("cobalt").set({ aspect: "9:16", duration: 5 });
    expect(g.doc).toEqual({ volito: 1, item: "essentials/lower-third", props: { name: "Priya", role: "Designer" }, style: "cobalt", aspect: "9:16", duration: 5 });
    g.set({ code: "function frame(t, $) { return ''; }" });
    expect(g.doc.item).toBeUndefined();
    g.setItem("essentials/headline");
    expect(g.doc.code).toBeUndefined();
    expect(() => g.set({ duration: -1 })).toThrow(EditError);
    expect(() => editGraphic(FILM as never)).toThrow(/editFilm/);
    const t = editGraphic({ volito: 1, item: "essentials/lower-third" }, { overrides: { "props.name": "Sam" } });
    t.setMotion("name", { in: "rise" });
    expect(t.getOverrides()).toEqual({ "props.name": "Sam", "motion.name.in": "rise" });
  });
});

describe("preview", () => {
  it("hands a film to player.film and a spec to player.spec, once per burst", async () => {
    const player: { film?: unknown; spec?: unknown; sets: number } = { sets: 0 };
    const counting = new Proxy(player, { set: (t, k, v) => ((t as Record<string | symbol, unknown>)[k] = v, (t.sets += k === "film" || k === "spec" ? 1 : 0), true) });
    const film = editFilm(FILM, { preview: playerPreview(counting) });
    film.setStyle("cobalt");
    film.setStyle("riso");
    await Promise.resolve();
    expect((player.film as FilmSpec).style).toBe("riso");
    expect(player.sets).toBe(1);
    const g = editGraphic({ volito: 1, item: "essentials/headline" }, { preview: playerPreview(counting) });
    g.setProps({ text: "Hi" });
    await Promise.resolve();
    expect((player.spec as { props: unknown }).props).toEqual({ text: "Hi" });
  });
});

describe("what the SDK writes renders", () => {
  it("passes volito's own film check and draws a frame", async () => {
    const film = editFilm(FILM, { library: lib });
    film.batch(() => {
      film.setProps("name", { name: "Grace Hopper", role: "Rear admiral" });
      film.setTransition("s2", { kind: "push", direction: "left" });
      film.addScene({ item: "essentials/end-card", props: { title: "volito.dev" } }, { after: "s2" });
      film.renameScene("s2", "title");
      film.set({ aspect: "9:16" });
    });
    const report = validateFilm(film.toJSON());
    expect(report.errors).toEqual([]);
    const fs = await openFilm(loadFilm(film.toJSON() as unknown as Record<string, unknown>), library(), { width: 270 });
    try {
      expect(fs.duration).toBeCloseTo(film.duration, 2);
      const still = await renderFilmStill(fs, fs.duration / 2);
      expect(still.width).toBe(270);
      expect(still.data.length).toBeGreaterThan(1000);
    } finally {
      await closeFilm(fs);
    }
  });
});
