import { afterEach, describe, expect, it, vi } from "vitest";
import { ALL_STYLES } from "../src/engine.js";
import { draftMarkup, partAttr } from "../src/browser/draft.js";
import { normalizeMotion } from "../src/kit.js";
import { findItem, library } from "../src/node/packs.js";
import { closeSession, openSession, sessionFrame } from "../src/node/render.js";
import {
  type CanvasPlayer,
  type Draft,
  type GraphicSpec,
  type HistoryEvent,
  type PatchEvent,
  type SelectionChange,
  ORIGIN_LOCAL,
  ORIGIN_REDO,
  ORIGIN_REMOTE,
  ORIGIN_UNDO,
  PATCH_FORMAT_VERSION,
  canvasPreview,
  editGraphic,
  libraryFromItems,
  partsInCode,
} from "../src/sdk/index.js";

const lib = libraryFromItems(library().items, { styles: ALL_STYLES.map((s) => s.name) });
const SPEC: GraphicSpec = { volito: 1, item: "essentials/lower-third", aspect: "16:9", style: "premiere", props: { name: "Ada Lovelace", role: "Engineer" } };

afterEach(() => {
  vi.useRealTimers();
});

describe("patch events", () => {
  it("carry the format version, the origin and the edits that made them", () => {
    const g = editGraphic(SPEC);
    const events: PatchEvent[] = [];
    g.on("patch", (e) => events.push(e));
    g.setProps({ name: "A" });
    g.batch(
      () => {
        g.setStyle("cobalt");
        g.setProps({ role: "X" });
        g.setStyle("riso");
      },
      { label: "restyle" },
    );
    g.undo();
    g.redo();
    g.applyPatches([{ op: "replace", path: "/aspect", value: "1:1" }]);
    expect(events.map((e) => [e.formatVersion, e.origin, e.opTypes, e.label])).toEqual([
      [1, "local", ["setProps"], undefined],
      [1, "local", ["setStyle", "setProps"], "restyle"],
      [1, "undo", ["setStyle", "setProps"], "restyle"],
      [1, "redo", ["setStyle", "setProps"], "restyle"],
      [1, "remote", [], undefined],
    ]);
    expect(PATCH_FORMAT_VERSION).toBe(1);
    expect([ORIGIN_LOCAL, ORIGIN_UNDO, ORIGIN_REDO, ORIGIN_REMOTE]).toEqual(["local", "undo", "redo", "remote"]);
  });
});

describe("quick edits are one undo step", () => {
  it("joins quick edits of one field, and keeps other fields, pauses and checkpoints apart", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const g = editGraphic(SPEC);
    const depths: number[] = [];
    g.on("history", (h: HistoryEvent) => depths.push(h.undoDepth));
    for (const n of ["G", "Gr", "Gra", "Grace"]) {
      g.setProps({ name: n });
      vi.advanceTimersByTime(120);
    }
    g.setProps({ role: "Admiral" });
    expect(depths).toEqual([1, 1, 1, 1, 2]);
    g.undo();
    expect(g.doc.props).toEqual({ name: "Grace", role: "Engineer" });
    g.undo();
    expect(g.doc.props).toEqual(SPEC.props);
    expect(g.canUndo).toBe(false);

    const slow = editGraphic(SPEC);
    slow.setProps({ name: "A" });
    vi.advanceTimersByTime(301);
    slow.setProps({ name: "B" });
    slow.undo();
    expect(slow.doc.props!.name).toBe("A");

    const marked = editGraphic(SPEC);
    marked.setProps({ name: "A" });
    marked.checkpoint();
    marked.setProps({ name: "B" });
    marked.undo();
    expect(marked.doc.props!.name).toBe("A");

    const off = editGraphic(SPEC, { coalesceMs: 0 });
    off.setProps({ name: "A" });
    off.setProps({ name: "B" });
    off.undo();
    expect(off.doc.props!.name).toBe("A");
  });

  it("never joins an edit made after an undo to the step before it", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const g = editGraphic(SPEC);
    g.setProps({ name: "A" });
    vi.advanceTimersByTime(50);
    g.setStyle("cobalt");
    vi.advanceTimersByTime(50);
    g.undo();
    vi.advanceTimersByTime(50);
    g.setProps({ name: "C" });
    g.undo();
    expect(g.doc.props!.name).toBe("A");
  });

  it("joins quick batches with the same label (a slider that batches)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const g = editGraphic(SPEC);
    for (const d of [5, 6, 7]) {
      g.batch(() => g.set({ duration: d }), { label: "Length" });
      vi.advanceTimersByTime(100);
    }
    g.undo();
    expect(g.doc.duration).toBeUndefined();
  });
});

describe("whose edits go on the undo stack", () => {
  it("keeps only the tracked origins", () => {
    const g = editGraphic(SPEC, { trackedOrigins: [ORIGIN_LOCAL, "replay"] });
    g.dispatch({ type: "setStyle", style: "cobalt" }, { origin: "ai" });
    expect(g.canUndo).toBe(false);
    g.setStyle("riso");
    expect(g.canUndo).toBe(true);
    g.applyPatches([{ op: "replace", path: "/aspect", value: "1:1" }], { origin: "replay" });
    g.undo();
    expect(g.doc.aspect).toBe("16:9");
    g.applyPatches([{ op: "replace", path: "/aspect", value: "9:16" }]);
    g.undo();
    expect(g.doc.aspect).toBe("9:16");
    expect(g.doc.style).toBe("cobalt");
  });

  it("lets a host keep the history, with its own origins as the loop guard", () => {
    const g = editGraphic(SPEC, { history: false });
    const undos: PatchEvent[] = [];
    const redos: PatchEvent[] = [];
    g.on("patch", (e) => {
      if (e.origin === "host:undo" || e.origin === "host:redo") return;
      undos.push(e);
      redos.length = 0;
    });
    const hostUndo = () => {
      const e = undos.pop();
      if (!e) return;
      g.applyPatches(e.inversePatches, { origin: "host:undo" });
      redos.push(e);
    };
    const hostRedo = () => {
      const e = redos.pop();
      if (!e) return;
      g.applyPatches(e.patches, { origin: "host:redo" });
      undos.push(e);
    };
    g.setProps({ name: "A" });
    g.setStyle("cobalt");
    hostUndo();
    expect(g.doc.style).toBe("premiere");
    hostUndo();
    expect(g.doc).toEqual(SPEC);
    hostRedo();
    hostRedo();
    expect(g.doc.props!.name).toBe("A");
    expect(g.doc.style).toBe("cobalt");
    expect(undos.length).toBe(2);
    expect(g.canUndo).toBe(false);
  });
});

describe("reading a spec", () => {
  const spec: GraphicSpec = {
    ...SPEC,
    motion: { "*": { ease: "bouncy" }, name: { in: "typewriter" }, ghost: { in: "pop" } },
    media: { talk: "talk.mp4", logo: "assets/logo.png?v=2", grade: "film.cube", bed: "https://x.test/music.mp3", odd: "thing" },
  };

  it("gets values by pointer, dot path or segments", () => {
    const g = editGraphic(spec);
    expect(g.get("/props/name")).toBe("Ada Lovelace");
    expect(g.get("props.name")).toBe("Ada Lovelace");
    expect(g.get(["props", "name"])).toBe("Ada Lovelace");
    expect(g.get("/motion/*/ease")).toBe("bouncy");
    expect(g.get("props.nope")).toBeUndefined();
    expect(g.get("props.name.length")).toBeUndefined();
    expect(g.get("")).toBe(g.doc);
  });

  it("lists the source, props, parts, motion and media as an inspector needs them", () => {
    const g = editGraphic(spec, { library: lib });
    expect(g.source).toMatchObject({ kind: "item", item: "essentials/lower-third", facts: { ref: "essentials/lower-third" } });
    const props = g.props();
    expect(props.map((p) => p.name)).toEqual(["name", "role", "side", "look"]);
    expect(props[0]).toMatchObject({ name: "name", value: "Ada Lovelace", set: true, known: true, type: "text", default: "Priya Sharma", maxLength: 32 });
    expect(props[2]).toMatchObject({ name: "side", value: "left", set: false, known: true, options: ["left", "right"] });
    const parts = g.parts();
    expect(parts.map((p) => [p.name, p.known])).toEqual([
      ["scrim", true],
      ["spine", true],
      ["plate", true],
      ["name", true],
      ["role", true],
      ["ghost", false],
    ]);
    expect(parts[3]).toEqual({ name: "name", description: "the name", motion: { in: "typewriter" }, known: true });
    expect(g.motionOf("name")).toEqual({ ease: "bouncy", in: "typewriter" });
    expect(g.motionOf("plate")).toEqual({ ease: "bouncy" });
    expect(g.media().map((m) => [m.name, m.kind])).toEqual([
      ["talk", "video"],
      ["logo", "image"],
      ["grade", "lut"],
      ["bed", "audio"],
      ["odd", "unknown"],
    ]);

    // Without the library it lists what the spec has, and says nothing about what the item has.
    const bare = editGraphic(spec);
    expect(bare.source).toEqual({ kind: "item", item: "essentials/lower-third" });
    expect(bare.props()).toEqual([
      { name: "name", value: "Ada Lovelace", set: true },
      { name: "role", value: "Engineer", set: true },
    ]);
    expect(bare.parts().map((p) => [p.name, p.known])).toEqual([
      ["name", undefined],
      ["ghost", undefined],
    ]);
  });

  it("reads the parts your own code gives its kit", () => {
    const code = `function frame(t, $) {
  const M = motion($, t);
  return M.part("card", { box: { x: 0, y: 0, w: 10, h: 10 } }, "") + M.text('title', { size: 40 }, $.data.title) + $.text("Hello", {});
}`;
    const g = editGraphic({ volito: 1, code });
    expect(g.source).toEqual({ kind: "code", code });
    expect(g.parts().map((p) => p.name)).toEqual(["card", "title"]);
    expect(partsInCode("const k = $.motion($, t); k.part('a'); M.part('b'); x.k.part('c')")).toEqual(["a"]);
    expect(editGraphic({ volito: 1 }).source).toEqual({ kind: "none" });
  });
});

/** A player that answers the way <volito-player> does, page px = graphic px. */
function fakePlayer(size = { width: 1920, height: 1080 }) {
  const drafts: Array<[Draft | null, { untilRebuild?: boolean }]> = [];
  const selections: string[][] = [];
  const player: Omit<CanvasPlayer, "graphicSize"> & { graphicSize: { width: number; height: number }; spec?: unknown } = {
    graphicSize: size,
    toGraphicPoint: (x, y) => ({ x, y }),
    partAt: (x, y) => (x < 500 ? { part: "name", x, y } : null),
    isProvablyEmptyAt: (x) => x >= 500,
    setDraft: (d, o) => void drafts.push([d, o ?? {}]),
    setSelection: (parts) => void selections.push([...parts]),
  };
  return { player, drafts, selections };
}

describe("editing on the canvas", () => {
  it("finds parts, keeps a selection and says when it changes", () => {
    const { player, selections } = fakePlayer();
    const preview = canvasPreview(player);
    editGraphic(SPEC, { preview });
    expect(preview.partAt(100, 100)).toBe("name");
    expect(preview.partAt(900, 100)).toBeNull();
    expect(preview.isProvablyEmptyAt(900, 0)).toBe(true);
    const seen: SelectionChange[] = [];
    const stop = preview.onSelectionChange((e) => seen.push(e));
    preview.select(["name"]);
    preview.select(["name"]);
    preview.select(["role", "name"], { additive: true });
    expect(preview.selection).toEqual(["name", "role"]);
    expect(seen).toEqual([
      { selection: ["name"], previous: [] },
      { selection: ["name", "role"], previous: ["name"] },
    ]);
    expect(selections.at(-1)).toEqual(["name", "role"]);
    stop();
    preview.select([]);
    expect(seen.length).toBe(2);
    expect(selections.at(-1)).toEqual([]);
  });

  it("moves a part on screen while dragging and changes the document once, when the drag ends", async () => {
    const { player, drafts } = fakePlayer();
    const preview = canvasPreview(player);
    const g = editGraphic(SPEC, { preview });
    const labels: Array<string | undefined> = [];
    g.on("history", (h) => labels.push(h.undoLabel));
    const changes: string[] = [];
    g.on("change", (e) => changes.push(e.origin));

    expect(preview.beginDrag("name", 100, 100)).toBe(true);
    preview.dragTo(150, 80);
    preview.dragTo(160, 70);
    expect(g.doc.motion).toBeUndefined();
    expect(changes).toEqual([]);
    expect(drafts.at(-1)).toEqual([{ part: "name", dx: 60, dy: -30 }, {}]);
    expect(preview.draft).toEqual({ part: "name", dx: 60, dy: -30 });

    expect(preview.commitPreview()).toBe(true);
    expect(g.doc.motion).toEqual({ name: { offset: { x: 60, y: -30 } } });
    expect(drafts.at(-1)).toEqual([{ part: "name", dx: 60, dy: -30 }, { untilRebuild: true }]);
    expect(changes).toEqual(["local"]);
    expect(labels.at(-1)).toBe("Move name");
    expect(preview.draft).toBeNull();
    await Promise.resolve();
    expect(player.spec).toBe(g.doc);

    // A second drag adds to the offset; graphic px are px at 1080 (a 4K frame moves half as many units).
    player.graphicSize = { width: 3840, height: 2160 };
    preview.beginDrag("name", 0, 0);
    preview.dragTo(100, 0);
    preview.commitPreview();
    expect(g.doc.motion!.name!.offset).toEqual({ x: 110, y: -30 });
    g.undo();
    expect(g.doc.motion!.name!.offset).toEqual({ x: 60, y: -30 });
    g.undo();
    expect(g.doc.motion).toBeUndefined();
  });

  it("cancels a drag, ignores a drag that went nowhere, and starts from the offset every part has", () => {
    const { player, drafts } = fakePlayer();
    const preview = canvasPreview(player);
    const g = editGraphic({ ...SPEC, motion: { "*": { offset: { x: 10, y: 0 } } } }, { preview });
    preview.beginDrag("name", 0, 0);
    preview.dragTo(50, 50);
    preview.cancelPreview();
    expect(drafts.at(-1)).toEqual([null, {}]);
    expect(g.canUndo).toBe(false);
    preview.beginDrag("name", 0, 0);
    expect(preview.commitPreview()).toBe(false);
    expect(g.canUndo).toBe(false);
    preview.applyDraft({ part: "name", dx: 5, dy: 0 });
    preview.commitPreview();
    expect(g.doc.motion).toEqual({ "*": { offset: { x: 10, y: 0 } }, name: { offset: { x: 15, y: 0 } } });
  });

  it("lets go of the player when the document is disposed", () => {
    const { player, selections } = fakePlayer();
    const preview = canvasPreview(player);
    const g = editGraphic(SPEC, { preview });
    preview.select(["name"]);
    g.dispose();
    expect(selections.at(-1)).toEqual([]);
    preview.select(["role"]);
    expect(selections.at(-1)).toEqual([]);
  });
});

describe("parts in the frame", () => {
  it("reads an offset in every form the kit takes", () => {
    const { motion, warnings } = normalizeMotion({ parts: { a: { offset: "12,-4" }, b: { offset: [3, 4] }, c: { offset: { x: "5" } }, d: { offset: "nope" } } });
    expect(motion.parts).toEqual({ a: { offset: { x: 12, y: -4 } }, b: { offset: { x: 3, y: 4 } }, c: { offset: { x: 5, y: 0 } }, d: {} });
    expect(warnings).toEqual(['d.offset: give { x, y } in px at 1080 (or "x,y")']);
  });

  it("tags each part's markup with its name, and an offset moves the part", async () => {
    const item = findItem("essentials/lower-third")!;
    const plain = await openSession(item, { width: 640 });
    const moved = await openSession(item, { width: 640, motion: { name: { offset: { x: 100, y: -20 } } } });
    try {
      const t = 2;
      const a = sessionFrame(plain, t).svg;
      const b = sessionFrame(moved, t).svg;
      for (const part of ["plate", "name", "role"]) expect(a).toContain(`<g data-part="${part}">`);
      expect(b).toMatch(/<g data-part="name"><g transform="translate\(100 -20\)/);
      expect(a).not.toMatch(/<g data-part="name"><g transform="translate\(100 -20\)/);
    } finally {
      await closeSession(plain);
      await closeSession(moved);
    }
  });

  it("shows a draft by moving the part's group, and nothing else", () => {
    const svg = '<g data-part="name"><text>A</text></g><g data-part="role"><text>B</text></g><g data-part="name"><text>C</text></g>';
    expect(draftMarkup(svg, { part: "name", dx: 12.345, dy: -3 })).toBe('<g data-part="name" transform="translate(12.35 -3)"><text>A</text></g><g data-part="role"><text>B</text></g><g data-part="name" transform="translate(12.35 -3)"><text>C</text></g>');
    expect(draftMarkup(svg, { part: "name", dx: 0, dy: 0 })).toBe(svg);
    expect(draftMarkup(svg, { part: "nope", dx: 5, dy: 5 })).toBe(svg);
    expect(draftMarkup(svg, null)).toBe(svg);
    expect(partAttr('a"<b>&')).toBe("a&quot;&lt;b&gt;&amp;");
  });
});
