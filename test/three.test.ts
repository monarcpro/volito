import { Resvg } from "@resvg/resvg-js";
import { describe, expect, it } from "vitest";
import { buildProgram, checkItem, customItem, renderStill } from "../src/index.js";
import { librariesUsed } from "../src/pack.js";
import { findChrome } from "../src/node/three-gl.js";
import "../src/node/setup.js";

/** RGBA at (x, y) of a PNG. */
function at(png: Buffer, x: number, y: number): [number, number, number, number] {
  const img = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"><image width="1920" height="1080" href="data:image/png;base64,${png.toString("base64")}"/></svg>`).render();
  const i = (y * img.width + x) * 4;
  const p = img.pixels;
  return [p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!];
}

const solid = (hex: string) => `data:image/png;base64,${Buffer.from(new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="48"><rect width="64" height="48" fill="${hex}"/></svg>`).render().asPng()).toString("base64")}`;

// A box lit from the top right over a shadow-catching floor, seen from the front and a little above.
const BOX = `
function setup($) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, $.W / $.H, 0.1, 100);
  camera.position.set(0, 1.2, 6); camera.lookAt(0, 0, 0);
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.position.set(2, 6, 3); sun.castShadow = true; scene.add(sun);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), new THREE.MeshStandardMaterial({ color: 0x2060ff, roughness: 0.5 }));
  box.castShadow = true; scene.add(box);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0xdddddd }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.7; floor.receiveShadow = true; scene.add(floor);
  return { scene, camera, box };
}
function frame(t, $) { $.state.box.rotation.y = 0.4 + t * 0.3; return renderThree($, $.state.scene, $.state.camera); }`;

describe("three.js library", () => {
  it("comes with any program that uses THREE or renderThree, with 3D text glyphs", () => {
    expect(librariesUsed("const s = new THREE.Scene();")).toContain("three");
    expect(librariesUsed("return renderThree($, s, c);")).toContain("three");
    expect(librariesUsed("function frame(t, $) { return ''; }")).not.toContain("three");
    const built = buildProgram(customItem(BOX, { duration: 2, placement: "full" }), {});
    expect(built.program.code).toContain("var THREE = ");
    expect(built.program.code).toContain("function renderThree(");
    expect(built.program.code).toContain("var MM_GLYPHS = ");
    expect(built.program.code).not.toContain('VOLITO_THREE_MODE = "gl"');
    expect(buildProgram(customItem(BOX, { duration: 2 }), { three: "webgl" }).program.code).toContain('var VOLITO_THREE_MODE = "gl";');
  });

  it("draws a lit scene as SVG with a shadow on the floor, the same every time, at every aspect", async () => {
    const item = customItem(BOX, { duration: 2, placement: "full" });
    const a = await renderStill(item, { t: 1 });
    const b = await renderStill(item, { t: 1 });
    expect(a.data.equals(b.data)).toBe(true);
    const [r, g, bl] = at(a.data, 1100, 540);
    expect(bl).toBeGreaterThan(r + 40); // the blue box faces the camera in the middle
    expect(bl).toBeGreaterThan(g);
    // The floor right under the light's side of the box is darker than open floor far to the side.
    const open = at(a.data, 1700, 900), shade = at(a.data, 680, 662);
    expect(open[0]).toBeGreaterThan(shade[0] + 15);
    // The floor runs past the camera: clipped at the near plane, it still fills the bottom edge.
    expect(at(a.data, 960, 1075)[3]).toBe(255);
    const report = await checkItem(item, {});
    expect(report.ok).toBe(true);
  }, 60_000);

  it("puts the graphic's pictures on meshes (threeImage) and sets text in the brand's faces (threeText)", async () => {
    const code = `
function setup($) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, $.W / $.H, 0.1, 100);
  camera.position.set(0, 0, 5);
  const card = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), new THREE.MeshBasicMaterial({ map: threeImage($, "pic") }));
  card.position.x = -1.4; card.rotation.y = 0.5; scene.add(card);
  const geo = threeText($, "Hi", { size: 1, depth: 0.2 });
  const word = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x00ff00 }));
  word.position.x = 1.6; scene.add(word);
  return { scene, camera, width: geo.userData.width };
}
function frame(t, $) { return renderThree($, $.state.scene, $.state.camera) + '<desc>' + $.state.width.toFixed(2) + '</desc>'; }`;
    // The pixel probed below sits inside the "i" of the style the test was written in: name it, whatever the default is.
    const r = await renderStill(customItem(code, { duration: 1 }), { t: 0.5, style: "ember", media: { pic: solid("#ff0000") } });
    expect(r.warnings.join(" ")).not.toMatch(/not among/);
    const card = at(r.data, 560, 540);
    expect(card[0]).toBeGreaterThan(200);
    expect(card[1]).toBeLessThan(60);
    const word = at(r.data, 1290, 520);
    expect(word[1]).toBeGreaterThan(200);
    expect(word[0]).toBeLessThan(60);
    const svg = await renderStill(customItem(code, { duration: 1 }), { t: 0.5, style: "ember", media: { pic: solid("#ff0000") }, format: "svg" });
    expect(Number(/<desc>([\d.]+)<\/desc>/.exec(svg.data.toString())?.[1])).toBeGreaterThan(0.8);
  }, 60_000);

  it.skipIf(!findChrome())("draws the same scene with three.js's WebGLRenderer in headless Chrome, identically twice", async () => {
    const item = customItem(BOX, { duration: 2, placement: "full" });
    const svg = await renderStill(item, { t: 1 });
    const gl = await renderStill(item, { t: 1, three: "webgl" });
    const again = await renderStill(item, { t: 1, three: "webgl" });
    expect(gl.data.equals(again.data)).toBe(true);
    // The two routes agree on the box's colour (three.js's own light maths on both).
    const a = at(svg.data, 1100, 540), b = at(gl.data, 1100, 540);
    for (let c = 0; c < 3; c++) expect(Math.abs(a[c]! - b[c]!)).toBeLessThan(40);
    // And WebGL's shadow map darkens the floor under the box too.
    expect(at(gl.data, 1700, 900)[0]).toBeGreaterThan(at(gl.data, 680, 662)[0] + 15);
  }, 120_000);
});
