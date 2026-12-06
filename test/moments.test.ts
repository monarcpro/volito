import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MOMENTS_FORMAT, describeMoment, isMoment, momentOutline, momentsOf, queryMoments } from "../src/moments.js";
import { ASPECT_NAMES, MOMENT_ROLES, type ItemManifest, manifestProblems } from "../src/pack.js";
import { rankItems, searchWords, stem } from "../src/search.js";
import { checkItem } from "../src/node/check.js";
import { codeFingerprint, exportMoments, libraryManifest, momentSpec, traceEvents } from "../src/node/moments.js";
import { findItem, library } from "../src/node/packs.js";

const lib = library();
const moments = momentsOf(lib.items);

describe("moments", () => {
  it("are a library with every role, each one saying why it works and what is yours to fill", () => {
    expect(moments.length).toBeGreaterThanOrEqual(24);
    for (const role of MOMENT_ROLES) expect(moments.filter((m) => m.moment.role === role).length, role).toBeGreaterThanOrEqual(4);
    for (const m of moments) {
      expect(m.placement, m.ref).toBe("full");
      expect(m.moment.why.length, m.ref).toBeGreaterThan(60);
      expect(Object.keys(m.moment.slots).length, m.ref).toBeGreaterThan(0);
      // It holds to its cut: no exit before the end.
      expect(m.beats?.out, m.ref).toBeGreaterThanOrEqual(m.duration.max ?? m.duration.default);
      // Every beat a creator can move is described.
      for (const b of Object.keys(m.beats ?? {})) if (b !== "out") expect(m.moment.labels?.[b], `${m.ref} beat ${b}`).toBeTruthy();
      expect(m.aspects ?? ASPECT_NAMES, m.ref).toEqual(ASPECT_NAMES);
    }
  });

  it("refuse a moment block that does not hold together", () => {
    const base: ItemManifest = { id: "x", name: "X", description: "x", category: "scene", placement: "full", duration: { default: 4 }, props: { title: { type: "text", default: "Hi" } } };
    expect(manifestProblems({ ...base, moment: { role: "hook", mechanics: ["counter"], slots: { title: "text" }, why: "Because it works." } })).toEqual([]);
    const bad = manifestProblems({ ...base, moment: { role: "intro" as never, mechanics: ["spin" as never], slots: { name: "name" }, why: "" } });
    expect(bad.join(" | ")).toMatch(/moment\.role/);
    expect(bad.join(" | ")).toMatch(/mechanic "spin"/);
    expect(bad.join(" | ")).toMatch(/slot "name" is not one of the item's props/);
    expect(bad.join(" | ")).toMatch(/moment\.why is missing/);
  });

  it("draw without an error or a layout warning at every aspect", async () => {
    const bad: string[] = [];
    for (const m of moments) {
      const rep = await checkItem(m, {});
      for (const a of rep.aspects) {
        for (const e of a.errors) bad.push(`${m.ref} ${a.aspect}: ${e}`);
        for (const w of a.warnings) bad.push(`${m.ref} ${a.aspect}: warning: ${w}`);
        for (const f of a.layout) if (f.level === "warning") bad.push(`${m.ref} ${a.aspect}: [${f.code}] ${f.message}`);
      }
    }
    expect(bad).toEqual([]);
  }, 240_000);

  it("keep their layout in other brands: a light one, a loud one and a serif one", async () => {
    const bad: string[] = [];
    for (const style of ["matinee", "candy", "luxe"]) {
      for (const m of moments) {
        const rep = await checkItem(m, { style, aspects: ["16:9", "9:16"] });
        for (const a of rep.aspects) {
          for (const e of a.errors) bad.push(`${style} ${m.ref} ${a.aspect}: ${e}`);
          for (const f of a.layout) if (f.level === "warning" && f.code !== "low_contrast") bad.push(`${style} ${m.ref} ${a.aspect}: [${f.code}] ${f.message}`);
        }
      }
    }
    expect(bad).toEqual([]);
  }, 300_000);

  it("are found by role, mechanic, slot and plain words", () => {
    expect(queryMoments(lib.items, { role: "cta" }).every((h) => h.item.moment.role === "cta")).toBe(true);
    expect(queryMoments(lib.items, { mechanic: "typewriter" }).map((h) => h.item.id)).toEqual(expect.arrayContaining(["question-typed", "url-type"]));
    expect(queryMoments(lib.items, { slot: "logo" }).map((h) => h.item.id)).toEqual(expect.arrayContaining(["product-reveal", "logo-lockup"]));
    expect(queryMoments(lib.items, { search: "a number that counts up" })[0]!.item.id).toMatch(/stat-punch|metric-wall/);
    expect(queryMoments(lib.items, { search: "customer quote with stars" })[0]!.item.id).toBe("testimonial");
    expect(queryMoments(lib.items, { search: "someone typing a question" })[0]!.item.id).toBe("question-typed");
  });

  it("are measured from their own frames, and described in words", async () => {
    const m = findItem("moments/stat-punch", lib);
    expect(isMoment(m)).toBe(true);
    if (!isMoment(m)) return;
    const spec = await momentSpec(m);
    expect(spec.labels.map((l) => l.name)).toEqual(["in", "count", "land"]);
    expect(spec.slots.find((s) => s.prop === "value")).toMatchObject({ kind: "stat", example: 11 });
    // It settles after the number lands and holds to the cut.
    expect(spec.measure!.settledAt).toBeGreaterThan(1.6);
    expect(spec.measure!.hold).toBeGreaterThan(1);
    expect(spec.measure!.events.some((e) => e.kind === "count")).toBe(true);
    const text = describeMoment(spec);
    expect(text).toMatch(/Why it works:/);
    expect(text).toMatch(/Yours to fill/);
    expect(text).toMatch(/Timeline \(move a label with --beat/);
    expect(text).toMatch(/volito render moments\/stat-punch/);
    expect(momentOutline(m).measure).toBeUndefined();
  });

  it("list as a manifest with a fingerprint each, and write out as clips, stills and sheets", async () => {
    const man = libraryManifest(lib);
    expect(man.format).toBe(MOMENTS_FORMAT);
    expect(man.count).toBe(moments.length);
    expect(Object.values(man.roles).reduce((a, b) => a + b, 0)).toBe(man.count);
    for (const e of man.moments) {
      expect(e.code.sha256, e.ref).toMatch(/^[0-9a-f]{64}$/);
      expect(e.needs.length, e.ref).toBeGreaterThan(0);
    }
    expect(codeFingerprint(moments[0]!)).toEqual(man.moments[0]!.code);
    const dir = mkdtempSync(join(tmpdir(), "volito-moments-"));
    try {
      const r = await exportMoments(lib, { outDir: dir, only: ["moments/three-word-cut"], format: "none", width: 320 });
      expect(r.manifest.count).toBe(1);
      const e = r.manifest.moments[0]!;
      expect(e.still).toBe("three-word-cut/still.png");
      for (const f of [e.still!, e.sheet!, "three-word-cut/spec.json", "manifest.json"]) expect(existsSync(join(dir, f)), f).toBe(true);
      expect(JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")).format).toBe(MOMENTS_FORMAT);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);

  it("start from a template that is a moment and passes its own audit", async () => {
    const item = findItem(join(import.meta.dirname, "../templates/moment"), lib);
    expect(isMoment(item)).toBe(true);
    expect(manifestProblems(JSON.parse(readFileSync(join(import.meta.dirname, "../templates/moment/item.json"), "utf8")) as ItemManifest)).toEqual([]);
    const rep = await checkItem(item, {});
    expect(rep.aspects.map((a) => a.aspect)).toEqual(ASPECT_NAMES);
    for (const a of rep.aspects) {
      expect(a.errors, a.aspect).toEqual([]);
      expect(a.layout, a.aspect).toEqual([]);
    }
  });

  it("name what moves when from a program's trace", () => {
    const events = traceEvents([["pop", 0.2, null, null, 1], ["fade", 0.2, null, null, 1], ["letter", 0.5, null, null, 1], ["letter", 0.55, null, null, 1], ["letter", 0.6, null, null, 1], ["stamp", 1.5, null, null, 1], ["beat", 1, null, null, 1]], 3);
    expect(events).toEqual([{ kind: "pop", at: 0.2, count: 1 }, { kind: "letter", at: 0.5, count: 3 }, { kind: "stamp", at: 1.5, count: 1 }]);
  });
});

describe("search", () => {
  it("compares words without the endings that do not change what they name", () => {
    expect(stem("typing")).toBe(stem("typed"));
    expect(stem("typed")).toBe(stem("type"));
    expect(stem("captions")).toBe(stem("caption"));
    expect(searchWords("a lower-third for the speaker")).toEqual(expect.arrayContaining(["lower-third", "lower", "third", "speaker"]));
  });

  it("ranks the library by what was asked, relatives included", () => {
    const top = (q: string, n = 5) => rankItems(lib.items, q, { limit: n }).map((h) => h.item.ref);
    expect(top("lower third name")).toEqual(expect.arrayContaining(["essentials/lower-third"]));
    expect(top("subscribe button")[0]).toBe("essentials/subscribe");
    // "figure" is not in the library's words; its relatives are.
    expect(top("one big figure", 8).some((r) => /stat|number|kpi|metric/.test(r))).toBe(true);
    expect(top("world map of countries")[0]).toMatch(/world-map|globe/);
    expect(rankItems(lib.items, "")).toEqual([]);
    expect(rankItems(lib.items, "zzzqqq")).toEqual([]);
  });
});
