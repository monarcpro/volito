function frame(t, $) {
  const p = $.data, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.3), V = videoColors($);
  const word = $.case(String(p.text || "")), f = fitFont($, word, "display", Math.min(H * 0.34, 420 * k), A.w * 0.94, { ls: -0.03 }), cy = (H * Number(p.y)) / 100, n = Math.round(p.layers);
  // It lands stretched tall and settles to its own height.
  const g = $.spring(Math.max(0, t - tin), 2.2, 6.5), sy = 1 + (Number(p.stretch) - 1) * (1 - Math.min(1.08, g)), ph = (t - tin) * 0.5 * Number(p.drift);
  let back = "";
  for (let i = n; i >= 1; i--) {
    // Each copy sits a step higher and smaller, and sways a little later than the one in front.
    const d = i / (n + 1), at = tin + 0.12 * i, a = $.E.out3($.seg(t, at, at + 0.5)), sc = 1 - d * 0.16, y = cy - f.size * 0.36 * i * a + Math.sin(ph - i * 0.5) * 12 * k * d, x = W / 2 + Math.sin(ph * 0.7 - i * 0.4) * 22 * k * d;
    if (a <= 0) continue;
    back += '<g transform="translate(' + $.fx(x) + " " + $.fx(y) + ") scale(" + $.fx(sc) + " " + $.fx(sc * (1 + (sy - 1) * 0.5)) + ')">' + $.text(word, Object.assign({}, f, { x: 0, y: midY($, f, 0), anchor: "middle", fill: "none", stroke: V.text, sw: 3 * k / sc, op: a * (0.75 - d * 0.5), within: { x: -1e5, y: -1e5, w: 2e5, h: 2e5 } })) + "</g>";
  }
  let s = M.part("layers", { at: tin, in: "none", out: "fade" }, back);
  if (t >= tin) s += M.part("word", { at: tin, in: "none", out: "fade", box: { x: W / 2 - $.measure(word, f) / 2, y: cy - f.size / 2, w: $.measure(word, f), h: f.size } },
    '<g transform="translate(' + $.fx(W / 2) + " " + $.fx(cy) + ") scale(1 " + $.fx(sy) + ')"' + " " + videoShadow($, f.size) + ">" + $.text(word, Object.assign({}, f, { x: 0, y: midY($, f, 0), anchor: "middle", fill: V.text, within: { x: -1e5, y: -1e5, w: 2e5, h: 2e5 } })) + "</g>");
  return s;
}
