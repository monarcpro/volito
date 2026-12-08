/** The registry (other names a graphic is known by, each answered in Volito) and the regions library its maps are drawn from. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CUT_KINDS, findItem, library, openSession, registryEntry, registryMap, registryProblems, registryTally } from "../src/index.js";

const root = join(import.meta.dirname, "..");

async function svgAt(ref: string, t: number, props: Record<string, unknown> = {}, aspect: "16:9" | "9:16" = "16:9") {
  const s = await openSession(findItem(ref), { props, aspect, width: 640 });
  return s.runner.frame(t).svg;
}

describe("the registry", () => {
  it("answers every entry, and nothing it points at is missing", () => {
    const map = registryMap(), tally = registryTally();
    expect(map.entries.length).toBe(map.count);
    expect(tally.unmapped).toEqual([]);
    expect(tally.mapped).toBe(tally.entries);
    expect(registryProblems(library().items, CUT_KINDS)).toEqual([]);
    // No name twice.
    expect(new Set(map.entries.map((e) => e.name)).size).toBe(map.entries.length);
  });

  it("a registry name is a way to ask for the graphic", () => {
    expect(findItem("us-map").ref).toBe("data/us-map");
    expect(findItem("hw-title").ref).toBe("sketch/title");
    expect(findItem("vfx-portal").ref).toBe("transitions/portal");
    // A preset is the graphic with its look already chosen.
    const hex = findItem("us-map-bubble");
    expect(hex.ref).toBe("data/us-bubbles");
    const smear = findItem("echo-smear");
    expect(smear.ref).toBe("type/echo-trail");
    expect(smear.props.look!.default).toBe("smear");
    expect(findItem("echo-trail").props.look!.default).toBe("trail");
  });

  it("says plainly when a thing is done another way", () => {
    expect(registryEntry("vfx-shatter")).toMatchObject({ how: "transition", transition: "shatter" });
    expect(registryEntry("beat-timeline")!.how).toBe("kit");
    // What is approximated carries a note saying so.
    for (const name of ["ascii-render-pass", "hw-write-title", "product-turntable", "lottie-character-walk", "caption-parallax-layers"]) expect(registryEntry(name)!.note, name).toBeTruthy();
  });

  it("names no film and no Moment: a transition is one the director's kit draws between scenes", () => {
    const entries = registryMap().entries;
    expect(entries.filter((e) => (e.how as string) === "film" || "film" in e)).toEqual([]);
    expect(entries.filter((e) => e.item?.startsWith("moments/"))).toEqual([]);
    const cuts = entries.filter((e) => e.how === "transition" && !e.transition!.includes("/"));
    expect(cuts.length).toBeGreaterThan(30);
    for (const e of cuts) expect(CUT_KINDS as readonly string[], e.name).toContain(e.transition);
    // The names that pointed at a Moment are answered by a graphic that does the job.
    expect(findItem("cta-close").ref).toBe("promo/cta");
    expect(findItem("testimonial-card").ref).toBe("essentials/quote");
    expect(findItem("logo-outro").ref).toBe("essentials/logo-sting");
  });
});

describe("the regions library", () => {
  it("comes with a program that asks for a country's regions, and only then", () => {
    expect(findItem("data/us-map").libs).toContain("regions");
    expect(findItem("data/india-map").libs).toContain("regions");
    expect(findItem("data/line-chart").libs).not.toContain("regions");
  });

  it("draws the United States, Spain and India by region", async () => {
    const us = await svgAt("data/us-map", 5);
    expect(us).toContain("Orders by state");
    expect((us.match(/<path/g) ?? []).length).toBeGreaterThan(80);
    const es = await svgAt("data/spain-map", 5);
    expect(es).toContain("Instituto Geográfico Nacional");
    expect(es).toContain("Madrid");
    const india = await svgAt("data/india-map", 5);
    expect(india).toContain("DataMeet India community");
    expect(india).toContain("Maharashtra");
  });

  it("knows India's states and territories by their names, old names and codes", async () => {
    // Every name a row may be given lands on a state: nothing is dropped from the ranking.
    const rows = [["Orissa", 9], ["Pondicherry", 8], ["J&K", 7], ["UP", 6], ["MH", 5], ["Ladakh", 4], ["Telangana", 3], ["Uttaranchal", 2]].map(([name, value]) => ({ name, value }));
    const svg = await svgAt("data/india-map", 5, { states: rows, rows: 8 });
    for (const name of ["Odisha", "Puducherry", "Jammu and Kashmir", "Uttar Pradesh", "Maharashtra", "Ladakh", "Telangana", "Uttarakhand"]) expect(svg, name).toContain(name);
  });

  it("puts cities where they are", async () => {
    const lib = readFileSync(join(root, "libs/regions.js"), "utf8");
    const api = new Function(`${lib}; return { regionMap, regionShapes, regionFind, regionTiles };`)() as {
      regionMap: (r: unknown, set: string, o: unknown) => { project(lon: number, lat: number): number[]; regions: { code: string; rings: number[][][] }[]; scale: number; box: { x: number; y: number } };
      regionShapes: (set: string) => { code: string; name: string }[];
      regionFind: (set: string, q: string) => { code: string; name: string } | null;
      regionTiles: () => { code: string }[];
    };
    expect(api.regionShapes("us").length).toBe(51);
    expect(api.regionShapes("spain").length).toBe(19);
    expect(api.regionShapes("india").length).toBe(36);
    expect(new Set(api.regionTiles().map((q) => q.code)).size).toBe(51);
    expect(api.regionFind("india", "new delhi")!.code).toBe("DL");
    expect(api.regionFind("us", "tx")!.name).toBe("Texas");
    expect(api.regionFind("spain", "Cataluña")!.code).toBe("CT");
    // A city lies inside its own region on the fitted map.
    const $ = { W: 1000, H: 1000, fx: (v: number) => String(Math.round(v * 10) / 10) };
    const inside = (pt: number[], ring: number[][]) => {
      let c = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i]!, b = ring[j]!;
        if (a[1]! > pt[1]! !== b[1]! > pt[1]! && pt[0]! < ((b[0]! - a[0]!) * (pt[1]! - a[1]!)) / (b[1]! - a[1]!) + a[0]!) c = !c;
      }
      return c;
    };
    const where = (set: string, lon: number, lat: number) => {
      const m = api.regionMap($, set, { x: 0, y: 0, w: 1000, h: 1000 }), p = m.project(lon, lat);
      // Back from the box to the plane the rings are kept in.
      const plane = [(p[0]! - m.box.x) / m.scale, (p[1]! - m.box.y) / m.scale];
      let x0 = Infinity, y0 = Infinity;
      for (const r of m.regions) for (const g of r.rings) for (const q of g) { x0 = Math.min(x0, q[0]!); y0 = Math.min(y0, q[1]!); }
      const pt = [plane[0]! + x0, plane[1]! + y0];
      return m.regions.filter((r) => r.rings.some((g) => inside(pt, g))).map((r) => r.code).join(",");
    };
    expect(where("us", -87.63, 41.88)).toBe("IL");
    expect(where("us", -149.9, 61.22)).toBe("AK");
    expect(where("us", -157.86, 21.31)).toBe("HI");
    expect(where("spain", -3.7, 40.42)).toBe("MD");
    expect(where("spain", -15.43, 28.12)).toBe("CN");
    expect(where("india", 79.09, 21.15)).toBe("MH");
    expect(where("india", 77.58, 34.15)).toBe("LA");
    expect(where("india", 93.61, 27.08)).toBe("AR");
  });
});
