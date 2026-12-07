function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t);
  const ph = phases($, t), col = paints($, p.colors), n = Math.round(p.bands), bh = H / n, pal = [col.lead, col.cover, col.lead2];
  let s = "";
  for (let i = 0; i < n; i++) {
    // Each band is one zigzag stroke as tall as the band, drawn left to right and back on the next.
    const y0 = i * bh - bh * 0.1, lag = (i / n) * 0.55, a = $.E.inOut2($.clamp((ph.cover - lag) / 0.45)), b = $.E.inOut2($.clamp((ph.uncover - lag) / 0.45)), zig = 13, pts = [];
    for (let j = 0; j <= zig; j++) { const u = j / zig, x = (i % 2 ? 1 - u : u) * (W + 120 * k) - 60 * k; pts.push([x + ($.hash(i * 7 + j * 3.1) - 0.5) * 30 * k, y0 + (j % 2 ? bh * 1.15 : 0) + ($.hash(i * 5 + j * 9.7) - 0.5) * 24 * k]); }
    let d = ""; pts.forEach(function (q, j) { d += (j ? "L" : "M") + $.fx(q[0]) + " " + $.fx(q[1]); });
    let len = 0; for (let j = 1; j < pts.length; j++) len += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
    // Drawn on from its start; rubbed out from its start too, so the stroke shortens from behind.
    const from = ph.before ? 0 : b, to = ph.before ? a : 1; if (to - from <= 0.001) continue;
    s += '<path d="' + d + '" fill="none" stroke="' + pal[i % 3] + '" stroke-width="' + $.fx(bh * 0.62) + '" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="' + $.fx(len * (to - from)) + " " + $.fx(len * 2) + '" stroke-dashoffset="' + $.fx(-len * from) + '"/>';
  }
  // Behind the strokes, a solid ground for the moment of the cut: marker never quite fills.
  const solid = ph.before ? $.clamp((ph.cover - 0.82) / 0.18) : 1 - $.clamp(ph.uncover / 0.16);
  if (solid > 0) s = $.rect(0, 0, W, H, { fill: col.cover, op: solid }) + s;
  return M.part("cover", { in: "none", out: "none", vary: false }, s) + cutWord(M, $, t, p.label, col.cover);
}
