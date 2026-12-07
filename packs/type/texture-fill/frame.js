function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3);
  // The materials carry their own colours, so they sit on a dark stage whatever the brand.
  let s = M.part("ground", { "in": "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: "#0B0B0E" }) + $.glow(t, W / 2, H * 0.46, { r: Math.max(W, H) * 0.5, color: "#FFFFFF", a: 0.07 }));
  const word = String(p.text || "").toUpperCase(), sub = String(p.sub || ""), maxW = A.w * (A.wide ? 0.88 : 0.94);
  const f = fitFont($, word, "display", Math.min(A.h * 0.46, 430 * k), maxW, { ls: -0.03 });
  const sf = fitFont($, sub, "text", 40 * k, maxW * 0.7, { weight: 500 });
  const cap = capSize($, f), g = sub ? f.size * 0.24 : 0, y0 = H / 2 - (cap + (sub ? g + capSize($, sf) : 0)) / 2, ty = capTopY($, f, y0);
  // Each texture: the noise (frequency across and down, octaves, kind), how it drifts, and the ramp from its dark to its light.
  const T = {
    lava: { kind: "turbulence", fx: 0.0045, fy: 0.008, oct: 3, dx: 26, dy: -60, ramp: [["0.42 0.72 0.98 1 1", "0.04 0.12 0.36 0.78 1", "0.02 0.02 0.04 0.16 0.7"]] },
    marble: { kind: "turbulence", fx: 0.004, fy: 0.012, oct: 4, dx: 14, dy: 10, ramp: [["0.98 0.9 0.55 0.95 1", "0.98 0.9 0.56 0.95 1", "0.97 0.92 0.62 0.96 1"]] },
    metal: { kind: "fractalNoise", fx: 0.0015, fy: 0.06, oct: 3, dx: 90, dy: 0, ramp: [["0.25 0.55 0.92 0.5 0.8", "0.27 0.58 0.95 0.52 0.83", "0.3 0.62 1 0.56 0.88"]] },
    wood: { kind: "fractalNoise", fx: 0.002, fy: 0.045, oct: 2, dx: 30, dy: 0, ramp: [["0.36 0.62 0.45 0.72 0.52", "0.2 0.4 0.26 0.48 0.3", "0.1 0.2 0.12 0.26 0.14"]] },
    concrete: { kind: "fractalNoise", fx: 0.02, fy: 0.02, oct: 4, dx: 8, dy: 6, ramp: [["0.45 0.62 0.7 0.78 0.6", "0.45 0.62 0.7 0.78 0.6", "0.46 0.63 0.71 0.79 0.61"]] },
    rock: { kind: "turbulence", fx: 0.012, fy: 0.014, oct: 5, dx: 10, dy: 14, ramp: [["0.16 0.34 0.52 0.42 0.66", "0.14 0.3 0.46 0.38 0.6", "0.13 0.26 0.4 0.33 0.54"]] },
  }[p.texture] || null;
  const tex = T || { kind: "turbulence", fx: 0.0045, fy: 0.008, oct: 3, dx: 26, dy: -60, ramp: [["0.42 0.72 0.98 1 1", "0.04 0.12 0.36 0.78 1", "0.02 0.02 0.04 0.16 0.7"]] };
  const dx = t * tex.dx * k * p.flow, dy = t * tex.dy * k * p.flow, sc = 1 / Math.max(0.5, k), tw = $.measure(word, f), pad = f.size * 0.2;
  const id = $.uid("tx"), r = tex.ramp[0];
  // The noise lives in the group's own space; the group is shifted one way and the word the other, so the texture flows through still letters.
  $.def('<filter id="' + id + '" filterUnits="userSpaceOnUse" x="' + $.fx(W / 2 - tw / 2 - pad + dx) + '" y="' + $.fx(ty - pad + dy) + '" width="' + $.fx(tw + pad * 2) + '" height="' + $.fx(f.size + pad * 2) + '" color-interpolation-filters="sRGB"><feTurbulence type="' + tex.kind + '" baseFrequency="' + (tex.fx * sc).toFixed(5) + " " + (tex.fy * sc).toFixed(5) + '" numOctaves="' + tex.oct + '" seed="11" result="n"/><feColorMatrix in="n" type="matrix" values="0.6 0.6 0 0 -0.1  0.6 0.6 0 0 -0.1  0.6 0.6 0 0 -0.1  0 0 0 0 1" result="g"/><feComponentTransfer in="g" result="c"><feFuncR type="table" tableValues="' + r[0] + '"/><feFuncG type="table" tableValues="' + r[1] + '"/><feFuncB type="table" tableValues="' + r[2] + '"/></feComponentTransfer><feComposite in="c" in2="SourceAlpha" operator="in"/></filter>');
  const m = '<g transform="translate(' + $.fx(-dx) + " " + $.fx(-dy) + ')" filter="url(#' + id + ')">' + $.text(word, Object.assign({}, f, { within: { x: -1e5, y: -1e5, w: 2e5, h: 2e5 }, x: W / 2 + dx, y: ty + dy, anchor: "middle", fill: "#FFFFFF" })) + "</g>";
  s += M.part("word", { at: tin, "in": "push", dur: 0.9, ease: "expo", out: "fade", box: { x: W / 2 - tw / 2, y: ty, w: tw, h: f.size } }, m);
  if (sub) s += M.text("sub", Object.assign({ at: tin + 0.7, "in": "rise", distance: 18, dur: 0.6, out: "fade" }, sf, { x: W / 2, y: capTopY($, sf, y0 + cap + g), anchor: "middle", fill: "rgba(255,255,255,0.72)" }), sub);
  return s;
}
