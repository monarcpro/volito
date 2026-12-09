import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { findItem, library } from "../src/node/packs.js";
import { renderStill } from "../src/node/render.js";
import { validateSpec } from "../src/node/spec.js";
import { ALL_STYLES } from "../src/engine.js";
import { createFsAdapter } from "../src/sdk/adapters/fs.js";
import {
  CUT_KINDS,
  EditError,
  type GraphicSpec,
  type PatchOp,
  applyPatch,
  createMemoryAdapter,
  editGraphic,
  getAt,
  libraryFromCatalog,
  libraryFromItems,
  loadLibrary,
  playerPreview,
  pointer,
} from "../src/sdk/index.js";

const lib = libraryFromItems(library().items, { styles: ALL_STYLES.map((s) => s.name) });

const SPEC: GraphicSpec = { volito: 1, item: "essentials/lower-third", aspect: "16:9", style: "premiere", props: { name: "Ada Lovelace", role: "Engineer" } };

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

describe("editGraphic", () => {
  it("opens JSON text, keeps the document frozen and the original untouched", () => {
    const g = editGraphic(JSON.stringify(SPEC));
    expect(g.doc).toEqual(SPEC);
    expect(Object.isFrozen(g.doc) && Object.isFrozen(g.doc.props)).toBe(true);
    const mine = structuredClone(SPEC);
    const h = editGraphic(mine);
    h.setProps({ name: "Grace Hopper" });
    expect(mine.props!.name).toBe("Ada Lovelace");
    expect(h.doc.props!.name).toBe("Grace Hopper");
    expect(JSON.parse(h.serialize())).toEqual(h.toJSON());
  });

  it("edits props, style, colours, motion and timing as patches", () => {
    const g = editGraphic(SPEC);
    const seen: PatchOp[][] = [];
    g.on("patch", (e) => seen.push(e.patches));
    g.setProps({ role: "Mathematician", nickname: null });
    g.setStyle("cobalt");
    g.setColors({ accent: "#FF6A3D" });
    g.setMotion("name", { in: "typewriter" });
    g.set({ aspect: "9:16", duration: 5 });
    expect(g.doc).toEqual({ volito: 1, item: "essentials/lower-third", aspect: "9:16", style: "cobalt", props: { name: "Ada Lovelace", role: "Mathematician" }, colors: { accent: "#FF6A3D" }, motion: { name: { in: "typewriter" } }, duration: 5 });
    expect(seen[0]).toEqual([{ op: "replace", path: "/props/role", value: "Mathematician" }]);
    expect(seen).toHaveLength(5);
    // The same edits as data.
    expect(g.can({ type: "setStyle", style: "riso" })).toEqual({ ok: true });
    g.dispatch({ type: "setProps", props: { name: "Ada" } });
    expect(g.doc.props!.name).toBe("Ada");
  });

  it("keeps one source, and a long piece is your own program with its pictures", () => {
    const g = editGraphic(SPEC, { library: lib });
    g.setCode("function frame(t, $) { const D = direct($, t); return D.scenes([{ id: 'one', dur: 2, draw: (t, $) => '' }]); }", "full");
    expect(g.doc.item).toBeUndefined();
    expect(g.doc.placement).toBe("full");
    g.set({ images: { shot: "assets/shot.png" }, sound: { bed: "Dm" } });
    // The sound field of older specs is ignored, with a warning that says what to use instead.
    expect(g.validate().errors).toEqual([]);
    expect(g.validate().warnings.map((w) => `${w.path}: ${w.message}`).join(" ")).toMatch(/^sound: ignored: Volito no longer synthesises sound/);
    g.setItem("essentials/headline");
    expect(g.doc.code).toBeUndefined();
    // Pictures by name are a program's; an item takes its own as props.
    expect(g.can({ type: "setGraphic", set: { duration: -1 } })).toMatchObject({ ok: false });
    expect(() => g.set({ duration: -1 })).toThrow(EditError);
    // The transitions the director's kit knows are named here too, for an editor's menus.
    expect(CUT_KINDS).toContain("whip");
  });

  it("says what a film file is, when given one", () => {
    expect(() => editGraphic({ volito: 1, scenes: [{ item: "essentials/title-card" }] } as never)).toThrow(/film file.*archived in Volito 0\.9/);
  });
});

describe("history and batches", () => {
  it("undoes and redoes to the exact documents, with labels", () => {
    const g = editGraphic(SPEC);
    const states = [g.doc];
    g.setProps({ name: "One" });
    states.push(g.doc);
    g.batch(
      () => {
        g.setStyle("cobalt");
        g.set({ aspect: "9:16" });
      },
      { label: "restyle" },
    );
    states.push(g.doc);
    const history: unknown[] = [];
    g.on("history", (h) => history.push(h));
    expect(g.undo()).toBe(true);
    expect(g.doc).toEqual(states[1]);
    expect(history.at(-1)).toEqual({ canUndo: true, canRedo: true, redoLabel: "restyle", undoDepth: 1, redoDepth: 1 });
    g.undo();
    expect(g.doc).toEqual(states[0]);
    expect(g.undo()).toBe(false);
    g.redo();
    g.redo();
    expect(g.doc).toEqual(states[2]);
    g.undo();
    g.setStyle("riso");
    expect(g.canRedo).toBe(false);
  });

  it("a batch is one change, one undo step, and nothing if it throws", () => {
    const g = editGraphic(SPEC);
    const changes: string[] = [];
    g.on("change", (e) => changes.push(e.origin));
    const before = g.doc;
    expect(() =>
      g.batch(() => {
        g.setStyle("cobalt");
        g.setProps({ name: "?" });
        throw new Error("stop");
      }),
    ).toThrow("stop");
    expect(g.doc).toBe(before);
    expect(changes).toEqual([]);
    g.batch(() => {
      g.setStyle("cobalt");
      g.batch(() => g.setProps({ name: "?" }));
    });
    expect(changes).toEqual(["local"]);
    g.undo();
    expect(g.doc).toEqual(before);
  });

  it("keeps a bounded history, or none", () => {
    // Every edit its own step (quick edits of one field would otherwise be one).
    const g = editGraphic(SPEC, { history: { limit: 2 }, coalesceMs: 0 });
    for (const q of ["1", "2", "3"]) g.setProps({ name: q });
    expect(g.undo() && g.undo()).toBe(true);
    expect(g.undo()).toBe(false);
    expect(g.doc.props!.name).toBe("1");
    const none = editGraphic(SPEC, { history: false });
    none.setStyle("cobalt");
    expect(none.canUndo).toBe(false);
  });

  it("its patches rebuild the document elsewhere, and applyPatches takes them back in", () => {
    const g = editGraphic(SPEC);
    let mirror: GraphicSpec = g.doc;
    g.on("patch", (e) => {
      mirror = applyPatch(mirror, e.patches).doc;
    });
    g.setProps({ role: "Countess" });
    g.setMotion("*", { ease: "bouncy" });
    g.set({ duration: 6 });
    g.undo();
    expect(mirror).toEqual(g.doc);

    const other = editGraphic(SPEC);
    const origins: string[] = [];
    other.on("change", (e) => origins.push(e.origin));
    const patches: PatchOp[] = [];
    g.on("patch", (e) => patches.push(...e.patches));
    g.setProps({ name: "From a teammate" });
    other.applyPatches(patches);
    expect(other.doc.props!.name).toBe("From a teammate");
    expect(origins).toEqual(["remote"]);
    expect(other.canUndo).toBe(false);
  });

  it("clears a history that no longer fits the document", () => {
    const g = editGraphic(SPEC);
    g.setColors({ accent: "#FF6A3D" });
    g.applyPatches([{ op: "remove", path: "/colors" }]);
    expect(() => g.undo()).toThrow(/history was cleared/);
    expect(g.canUndo).toBe(false);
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
    const g = editGraphic(SPEC, { persist: adapter, persistPath: "launch.json", persistDelay: 20 });
    const saved: string[] = [];
    g.on("persist:saved", (e) => saved.push(e.path));
    for (const q of ["a", "b", "c"]) g.setProps({ name: q });
    await g.flush();
    expect(writes).toHaveLength(1);
    expect(JSON.parse(adapter.files.get("launch.json")!).props.name).toBe("c");
    expect(saved).toEqual(["launch.json"]);
    g.setProps({ name: "d" });
    await g.flush();
    expect(writes).toHaveLength(2);
    expect(adapter.files.get("launch.json")!.endsWith("}\n")).toBe(true);
  });

  it("reports a failed save as an event, never as a failed edit", async () => {
    const errors: string[] = [];
    const g = editGraphic(SPEC, { persist: { read: async () => null, write: async () => Promise.reject(new Error("disk full")) }, persistDelay: 0 });
    g.on("persist:error", (e) => errors.push(e.error.message));
    g.setStyle("cobalt");
    await g.flush();
    expect(errors).toEqual(["disk full"]);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const quiet = editGraphic(SPEC, { persist: { read: async () => null, write: async () => Promise.reject(new Error("nope")) }, persistDelay: 0 });
    quiet.setStyle("cobalt");
    await quiet.flush();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/saving graphic\.json failed: nope/));
    warn.mockRestore();
  });

  it("the file adapter writes whole files, keeps versions and stays inside its folder", async () => {
    const fs = createFsAdapter({ root: tmp, versions: 2 });
    const g = editGraphic(SPEC, { persist: fs, persistPath: "pieces/launch.volito.json", persistDelay: 0 });
    for (const s of ["cobalt", "riso", "tomato"]) {
      g.setStyle(s);
      await g.flush();
    }
    const text = readFileSync(join(tmp, "pieces/launch.volito.json"), "utf8");
    expect(JSON.parse(text).style).toBe("tomato");
    expect(await fs.read("pieces/launch.volito.json")).toBe(text);
    expect(await fs.read("pieces/missing.json")).toBeNull();
    const versions = await fs.versions("pieces/launch.volito.json");
    expect(versions).toHaveLength(2);
    expect(JSON.parse(await fs.readVersion("pieces/launch.volito.json", versions[0]!.id)).style).toBe("riso");
    expect(readdirSync(join(tmp, "pieces")).filter((f) => f.endsWith(".tmp"))).toEqual([]);
    await expect(fs.write("../escape.json", "{}")).rejects.toThrow(/outside/);
    await expect(fs.write("/abs.json", "{}")).rejects.toThrow(/relative/);
  });
});

describe("templates (overrides)", () => {
  it("opens with overrides, adds edits to them and returns only the changes", () => {
    const g = editGraphic(SPEC, { overrides: { "props.name": "Sam", style: "cobalt", "props.role": null } });
    expect(g.doc.props).toEqual({ name: "Sam" });
    g.setColors({ accent: "#FF6A3D" });
    g.setMotion("name", { in: "rise" });
    expect(g.getOverrides()).toEqual({ style: "cobalt", "props.name": "Sam", "props.role": null, "colors.accent": "#FF6A3D", "motion.name.in": "rise" });
    // The overrides alone rebuild the same spec from the template.
    expect(editGraphic(SPEC, { overrides: g.getOverrides() }).doc).toEqual(g.doc);
    expect(() => editGraphic(SPEC, { overrides: { bogus: 1 } })).toThrow(/unknown field/);
    expect(() => editGraphic(SPEC, { overrides: { volito: 2 } })).toThrow(/version is fixed/);
  });
});

describe("with the library", () => {
  it("checks items, props, aspects and styles", () => {
    const g = editGraphic(SPEC, { library: lib });
    expect(g.validate()).toEqual({ ok: true, errors: [], warnings: [] });
    expect(() => g.setItem("essentials/nope")).toThrow(/no item "essentials\/nope"/);
    g.setProps({ nickname: "Ada" });
    g.setStyle("not-a-style");
    const r = g.validate();
    expect(r.ok).toBe(true);
    expect(r.warnings.map((w) => w.path)).toEqual(expect.arrayContaining(["props.nickname", "style"]));
    // The library is the one the package ships: no Moments in it.
    expect(lib.item("moments/stat-punch")).toBeUndefined();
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

describe("preview", () => {
  it("hands the spec to player.spec, once per burst", async () => {
    const player: { spec?: unknown; sets: number } = { sets: 0 };
    const counting = new Proxy(player, { set: (t, k, v) => ((t as Record<string | symbol, unknown>)[k] = v, (t.sets += k === "spec" ? 1 : 0), true) });
    const g = editGraphic(SPEC, { preview: playerPreview(counting) });
    g.setStyle("cobalt");
    g.setStyle("riso");
    await Promise.resolve();
    expect((player.spec as GraphicSpec).style).toBe("riso");
    expect(player.sets).toBe(1);
  });
});

describe("what the SDK writes renders", () => {
  it("passes volito's own check and draws a frame", async () => {
    const g = editGraphic(SPEC, { library: lib });
    g.batch(() => {
      g.setProps({ name: "Grace Hopper", role: "Rear admiral" });
      g.setStyle("cobalt");
      g.set({ aspect: "9:16" });
    });
    const spec = g.toJSON();
    expect(validateSpec(spec).errors).toEqual([]);
    const still = await renderStill(findItem(spec.item!), { props: spec.props, style: spec.style, aspect: "9:16", width: 270 });
    expect(still.width).toBe(270);
    expect(still.data.length).toBeGreaterThan(1000);
  });
});
