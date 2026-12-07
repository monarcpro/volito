import { describe, expect, it } from "vitest";
import { customItem, renderStill, renderVideo } from "../src/index.js";
import { cullOffCanvasLayers, parseTransform, pathBounds } from "../src/node/offcanvas.js";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const W = 1920, H = 1080;
const cull = (svg: string) => cullOffCanvasLayers(svg, W, H);
const kept = (svg: string) => expect(cull(svg)).toBe(svg);
const cut = (svg: string) => expect(cull(svg)).toBe("");

describe("off-canvas layers (resvg aborts on them)", () => {
  it("cuts a layer-making element that lies wholly off the canvas, keeps everything else", () => {
    cut('<rect x="-7" y="-9" width="15" height="19" fill="red" opacity="0.2" transform="translate(1796.9 2227.7) rotate(-464.5)"/>');
    kept('<rect x="100" y="100" width="20" height="20" opacity="0.2"/>');
    kept('<rect x="1900" y="1070" width="60" height="60" opacity="0.2"/>'); // straddles a corner
    kept('<rect x="3000" y="100" width="20" height="20"/>'); // no layer: resvg is fine with it
    kept('<rect x="3000" y="100" width="20" height="20" opacity="1"/>');
    // Every kind of layer.
    for (const a of ['style="opacity:0.5"', 'opacity="50%"', 'clip-path="url(#c)"', 'mask="url(#m)"', 'style="mix-blend-mode:multiply"', 'style="isolation:isolate"'])
      cut(`<g ${a} transform="translate(0 5000)"><circle r="20"/></g>`);
    kept('<g style="mix-blend-mode:normal" transform="translate(0 5000)"><circle r="20"/></g>');
  });

  it("follows nested transforms, keeps siblings, and only cuts the off part", () => {
    const on = '<rect x="10" y="10" width="20" height="20" opacity="0.5"/>';
    const off = '<rect x="10" y="10" width="20" height="20" opacity="0.5"/>';
    expect(cull(`<g transform="scale(2)">${on}<g transform="translate(1000 0)">${off}</g></g>`)).toBe(`<g transform="scale(2)">${on}<g transform="translate(1000 0)"></g></g>`);
    // A shape above the top edge, turned 90° about the centre, lands on the canvas: kept; unturned, it is cut.
    kept('<g transform="rotate(90 960 540)"><rect x="1000" y="-100" width="10" height="10" opacity="0.5"/></g>');
    cut('<rect x="1000" y="-100" width="10" height="10" opacity="0.5"/>');
    cut('<rect x="0" y="0" width="10" height="10" opacity="0.5" transform="matrix(1 0 0 1 -100 -100)"/>');
    expect(parseTransform("translate(10,20) scale(2)")).toEqual([2, 0, 0, 2, 10, 20]);
    expect(parseTransform("translate(10) wobble(3)")).toBeNull();
  });

  it("bounds curves by their control points and arcs by their radii (never too small)", () => {
    // Ends off the canvas, but the curve bulges onto it: kept.
    kept('<path d="M-100,-100 C500,500 600,500 -100,-200" opacity="0.5"/>');
    cut('<path d="M-300,-300 C-200,-250 -150,-260 -100,-200 S-80,-90 -60,-70 Z" opacity="0.5"/>');
    // An arc whose ends are off but whose radius reaches onto the canvas: kept; compact flags read.
    kept('<path d="M-40,500 a60 60 0 01-0.5 0" opacity="0.5"/>');
    expect(pathBounds("M10 10 h20 v30 l-5 5 z")).toEqual([10, 10, 30, 45]);
    expect(pathBounds("m10 10 20 0")).toEqual([10, 10, 30, 10]);
    expect(pathBounds("M10 10 Q 50 -40 90 10 T 170 10")).toEqual([10, -40, 170, 60]);
    expect(pathBounds("M10 10 x")).toBeNull();
  });

  it("bounds a filtered element by its filter's region, and text by its length", () => {
    const blur = '<filter id="blur"><feGaussianBlur stdDeviation="4"/></filter>'; // default region: 10% round the box
    expect(cullOffCanvasLayers('<rect x="-30" y="100" width="40" height="40" filter="url(#blur)"/>', W, H, blur)).not.toBe(""); // its blur reaches x = 0
    expect(cullOffCanvasLayers('<rect x="-900" y="100" width="40" height="40" filter="url(#blur)"/>', W, H, blur)).toBe("");
    // A shadow thrown 600 units right, onto the canvas, from an element 400 units off the left edge: kept.
    const throw600 = '<filter id="far" filterUnits="userSpaceOnUse" x="-500" y="0" width="1200" height="400"><feDropShadow dx="600" dy="0"/></filter>';
    expect(cullOffCanvasLayers('<rect x="-440" y="100" width="40" height="40" filter="url(#far)"/>', W, H, throw600)).not.toBe("");
    expect(cullOffCanvasLayers('<rect x="-440" y="100" width="40" height="40" filter="url(#far)" transform="translate(-2000 0)"/>', W, H, throw600)).toBe("");
    // A filter it cannot read: left alone.
    kept('<rect x="-900" y="100" width="40" height="40" filter="url(#nowhere)"/>');
    kept('<rect x="-900" y="100" width="40" height="40" style="filter: blur(4px)"/>');
    kept('<text x="-300" y="500" font-size="60" opacity="0.5">Hello there</text>'); // long enough to reach x = 0
    cut('<text x="-3000" y="500" font-size="60" opacity="0.5">Hello</text>');
    kept('<text x="-3000" y="500" font-size="60" opacity="0.5"><tspan x="100">Hello</tspan></text>'); // placed by a tspan
    // The runtime's own text, a line per tspan: bounded line by line, so a faded card far off the frame is cut with
    // its label (it was left in, and resvg aborted, as long as any text was inside).
    cut('<text x="5000" y="500" font-size="60" opacity="0.5"><tspan x="5000">Hello</tspan></text>');
    cut('<g transform="translate(6000 0)" opacity="0.25"><rect x="710" y="660" width="288" height="405" rx="22"/><text x="736" y="1034" font-size="30" text-anchor="start"><tspan x="736">Export</tspan></text></g>');
    kept('<text x="5000" y="500" font-size="60" opacity="0.5"><tspan x="5000">One</tspan><tspan x="900" dy="70">Two</tspan></text>'); // its second line is on the frame
    cut('<text x="900" y="-900" font-size="60" opacity="0.5" text-anchor="middle"><tspan x="900">One</tspan><tspan x="900" dy="70">Two</tspan></text>'); // both lines above it
    // Pieces placed another way are not bounded.
    kept('<text x="5000" y="500" font-size="60" opacity="0.5"><tspan x="5000" y="100">Hello</tspan></text>');
    kept('<text x="5000" y="500" font-size="60" opacity="0.5"><tspan x="5000" dy="1.2em">Hello</tspan></text>');
    kept('<text x="5000" y="500" font-size="60" opacity="0.5"><tspan x="5000"><tspan dx="-4000">Hello</tspan></tspan></text>');
  });

  it("leaves what it cannot bound, never looks inside definitions, and gives up on markup it cannot read", () => {
    kept('<use href="#thing" x="5000" opacity="0.5"/>');
    kept('<svg x="5000" opacity="0.5"><rect width="10" height="10"/></svg>');
    kept('<svg x="0" viewBox="0 0 10 10"><rect x="5000" width="10" height="10" opacity="0.5"/></svg>'); // own coordinates
    kept('<g style="transform: translate(5000px)" opacity="0.5"><rect width="10" height="10"/></g>');
    kept('<defs><clipPath id="c"><rect x="5000" width="10" height="10" opacity="0.5"/></clipPath></defs>');
    kept('<g opacity="0.5"><rect x="5000" width="10" height="10"></g>');
  });

  it("is quick on a heavy frame", () => {
    let svg = "";
    for (let i = 0; i < 6000; i++) svg += `<path d="M${i % 1900},${i % 1000} L${(i % 1900) + 20},${(i % 1000) + 5} L${(i % 1900) + 5},${(i % 1000) + 25} Z" fill="#123456" opacity="0.8"/>`;
    const t0 = performance.now();
    expect(cull(svg)).toBe(svg);
    expect(performance.now() - t0).toBeLessThan(400);
  });
});

describe("renders that used to abort the process", () => {
  // Confetti that fades while it flies off the frame: before, resvg aborted the whole process at the first
  // frame where a faded piece was wholly off the canvas.
  const confetti = `
function frame(t, $) {
  let s = "";
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, v = 900 + (i % 7) * 120;
    const x = 960 + Math.cos(a) * v * t, y = 540 + Math.sin(a) * v * t + 900 * t * t;
    s += '<rect x="-8" y="-12" width="16" height="24" fill="#FF6A3D" opacity="' + Math.max(0.05, 1 - t / 3).toFixed(3) + '" transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + (t * 400 + i * 30).toFixed(1) + ')"/>';
    s += '<g opacity="0.6" transform="translate(' + (x * 1.5).toFixed(1) + ' ' + (y * 1.5).toFixed(1) + ')"><circle r="10" fill="#1F2BE0"/></g>';
    s += '<text x="' + (x * 2).toFixed(1) + '" y="' + (y * 2).toFixed(1) + '" font-size="30" opacity="0.5" font-family="Inter">bye</text>';
  }
  return s;
}`;

  it("renders every frame of graphics whose faded parts leave the frame, and draws the same picture", async () => {
    const dir = mkdtempSync(join(tmpdir(), "volito-offcanvas-"));
    try {
      const item = customItem(confetti, { duration: 2.5 });
      const r = await renderVideo(item, { format: "png", width: 480, fps: 12, out: join(dir, "frames") });
      expect(readdirSync(join(dir, "frames")).length).toBe(30);
      expect(r.warnings.filter((w) => /abort|panic/i.test(w))).toEqual([]);
      // The cut parts were invisible: a frame equals one drawn without them.
      const late = await renderStill(item, { t: 2.4, width: 480 });
      const none = await renderStill(customItem("function frame() { return ''; }", { duration: 2.5 }), { t: 2.4, width: 480 });
      expect(late.data.equals(none.data)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
