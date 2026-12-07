function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3);
  let s = litGround(M, $, t);
  const name = $.case(p.text), sub = String(p.sub || ""), maxW = A.w * (A.wide ? 0.8 : 0.92);
  const f = fitFont($, name, "display", Math.min(A.h * 0.3, 280 * k), maxW, { ls: -0.03 });
  const sf = fitFont($, sub, "text", 38 * k, maxW, { weight: 500 });
  const tw = $.measure(name, f), cap = capSize($, f), g = sub ? f.size * 0.34 : 0;
  const y0 = H / 2 - (cap + (sub ? g + capSize($, sf) : 0)) / 2, ty = capTopY($, f, y0);
  // The grid covers the word with a margin; square tiles.
  const cols = Math.max(6, Math.round(p.columns)), bx = W / 2 - tw / 2 - f.size * 0.08, bw = tw + f.size * 0.16, cell = bw / cols;
  const rows = Math.max(2, Math.ceil((cap + f.size * 0.2) / cell)), by = y0 + cap / 2 - (rows * cell) / 2;
  const cols4 = [c.accent, c.accent2, c.fg, $.mix(c.accent, c.bg, 0.5)], q = Math.floor(t * 12);
  let noise = "", holes = "";
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    // A wave from the left, a little later on the lower rows and never quite even.
    const at = tin + 0.7 + i * (1.1 / cols) + r * 0.06 + $.hash(i * 3.1 + r * 7.7) * 0.18, e = $.seg(t, at, at + 0.22);
    const x = bx + i * cell, y = by + r * cell;
    if (e < 1) noise += $.rect(x + cell * 0.5 * e, y + cell * 0.5 * e, cell * (1 - e) + 0.5, cell * (1 - e) + 0.5, { fill: cols4[Math.floor($.hash(i * 1.7 + r * 9.1 + q * 0.37) * 4)], op: $.fadeIn(t, tin + $.hash(i + r * 13) * 0.4, 0.15) });
    if (e > 0) holes += '<rect x="' + $.fx(x) + '" y="' + $.fx(y) + '" width="' + $.fx(cell + 0.5) + '" height="' + $.fx(cell + 0.5) + '"/>';
  }
  let m = noise;
  if (holes) { const id = $.uid("tr"); $.def('<clipPath id="' + id + '">' + holes + "</clipPath>"); m += '<g clip-path="url(#' + id + ')">' + $.text(name, Object.assign({}, f, { x: W / 2 - tw / 2, y: ty, fill: c.fg })) + "</g>"; }
  s += M.part("tiles", { "in": "none", out: "fade", box: { x: bx, y: by, w: bw, h: rows * cell } }, m);
  if (sub) s += M.text("sub", Object.assign({ at: tin + 2.2, "in": "rise", distance: 18, dur: 0.6, out: "fade" }, sf, { x: W / 2, y: capTopY($, sf, y0 + cap + g), anchor: "middle", fill: c.mute }), sub);
  return s;
}
function sound($) { const tin = $.beat("in", 0.3); return { cues: [{ at: tin, kind: "zap", dur: 0.6, level: 0.5 }, { at: tin + 0.7, kind: "type", dur: 1.3, level: 0.6 }, { at: tin + 2.05, kind: "hit", level: 0.8 }] }; }
