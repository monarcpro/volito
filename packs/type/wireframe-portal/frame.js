function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.3), P = Math.PI;
  let s = litGround(M, $, t, { rings: false });
  const a = $.case(String(p.text || "")), b = $.case(String(p.second || "")), sub = String(p.sub || ""), cy = H / 2 - (sub ? 26 * k : 0);
  const f = fitFont($, a.length >= b.length ? a : b, "display", Math.min(H * 0.24, 250 * k), A.w * 0.86, { ls: 0.01 });
  // Rings flying out of the middle: each starts as a point and grows past the edges of the frame; spokes hold them together.
  const u = t - tin, burst = $.E.out3($.seg(u, 0, 0.5)), far = Math.hypot(W, H) * 0.62, sides = Math.round(p.sides), n = 9, spin = u * 8;
  const ring = function (r) {
    if (sides < 3) return "M" + $.fx(W / 2 - r) + " " + $.fx(cy) + "a" + $.fx(r) + " " + $.fx(r) + " 0 1 0 " + $.fx(r * 2) + " 0a" + $.fx(r) + " " + $.fx(r) + " 0 1 0 " + $.fx(-r * 2) + " 0Z";
    let d = "";
    for (let i = 0; i < sides; i++) { const q = ((spin + (i * 360) / sides) * P) / 180; d += (i ? "L" : "M") + $.fx(W / 2 + Math.cos(q) * r) + " " + $.fx(cy + Math.sin(q) * r); }
    return d + "Z";
  };
  let wires = "";
  if (u > 0) {
    for (let i = 0; i < n; i++) { const z = ((u * 0.42 + i / n) % 1 + 1) % 1, r = far * z * z * burst + 6 * k; wires += $.path(ring(r), { stroke: i % 3 ? $.rgba(c.fg, 0.5) : c.accent, sw: (1 + 3 * z) * k, op: Math.min(1, z * 5) * (1 - z * z) }); }
    const m = sides >= 3 ? sides : 12;
    let spokes = "";
    for (let i = 0; i < m; i++) { const q = ((spin + (i * 360) / m) * P) / 180; spokes += "M" + $.fx(W / 2 + Math.cos(q) * 20 * k) + " " + $.fx(cy + Math.sin(q) * 20 * k) + "L" + $.fx(W / 2 + Math.cos(q) * far * burst) + " " + $.fx(cy + Math.sin(q) * far * burst); }
    wires += $.path(spokes, { stroke: $.rgba(c.fg, 0.14), sw: 1.5 * k });
  }
  s += M.part("portal", { at: tin, in: "none", out: "fade", vary: false }, wires);
  // The ground behind the title is cleared a little, so the wires do not run through the letters.
  const tw = Math.max($.measure(a, f), $.measure(b, f));
  s += $.rect(W / 2 - tw / 2 - 40 * k, cy - f.size * 0.6, tw + 80 * k, f.size * 1.2, { fill: $.gradient([[0, c.bg, 0.9], [0.7, c.bg, 0.7], [1, c.bg, 0]], { radial: true, r: 0.6 }), op: $.fadeIn(t, tin + 0.4, 0.5) * (1 - $.seg(t, $.dur - 0.6, $.dur - 0.15)) });
  const sw = tin + Number(p.swap), come = $.spring(Math.max(0, u - 0.35), 1.8, 5.5);
  if (u > 0.35 && t < sw + 0.9) s += '<g transform="translate(' + $.fx(W / 2) + " " + $.fx(cy) + ") scale(" + $.fx(Math.max(0.02, Math.min(1.08, come))) + ") translate(" + $.fx(-W / 2) + " " + $.fx(-cy) + ')">' + M.text("first", Object.assign({ at: tin + 0.35, in: "fade", dur: 0.25, out: "flip", split: "letters", stagger: 0.045, outAt: sw, outDur: 0.35, vary: false }, f, { x: W / 2, y: midY($, f, cy), anchor: "middle", fill: c.fg }), a) + "</g>";
  if (b) s += M.text("second", Object.assign({ at: sw + 0.18, in: "flip", split: "letters", stagger: 0.045, dur: 0.4, out: "fade", vary: false }, f, { x: W / 2, y: midY($, f, cy), anchor: "middle", fill: accentInk($) }), b);
  if (sub) { const sf = fitFont($, sub, "mono", 28 * k, A.w * 0.9, { ls: 0.12 }); s += M.text("sub", Object.assign({ at: tin + 1.2, in: "fade", dur: 0.5, out: "fade" }, sf, { x: W / 2, y: cy + f.size * 0.72, anchor: "middle", fill: c.mute }), sub.toUpperCase()); }
  return s;
}
