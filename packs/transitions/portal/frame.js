function frame(t, $) {
  const p = $.data, k = $.k, W = $.W, H = $.H, M = motion($, t), ph = phases($, t), col = paints($, p.colors), P = Math.PI;
  const cx = ph.before ? (W * p.x) / 100 : W / 2, cy = ph.before ? (H * p.y) / 100 : H / 2, far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * 1.2;
  // A ragged ring of radius r: the edge of the tear, alive.
  const ring = function (r, seed) {
    let d = "";
    for (let i = 0; i <= 72; i++) { const a = (i / 72) * P * 2, w = 1 + 0.06 * Math.sin(a * 7 + t * 9 + seed) + 0.04 * Math.sin(a * 13 - t * 13 + seed * 2) + 0.03 * Math.sin(a * 23 + t * 5); d += (i ? "L" : "M") + $.fx(cx + Math.cos(a) * r * w) + " " + $.fx(cy + Math.sin(a) * r * w); }
    return d + "Z";
  };
  let s = "";
  if (ph.before) {
    // It gathers, then rips open and takes the frame.
    const e = $.E.in3(ph.cover), r = far * e, charge = Math.sin(Math.min(1, ph.cover * 2.5) * P) * 30 * k;
    if (r > 1) s += $.path(ring(r, 1), { fill: col.cover }) + $.path(ring(r, 1), { stroke: col.lead, sw: (26 * (1 - e) + 8) * k, op: 0.95 }) + $.path(ring(r * 1.04, 3), { stroke: col.lead2, sw: 5 * k, op: 0.8 }) + $.path(ring(r * 0.96, 5), { stroke: "#FFFFFF", sw: 3 * k, op: 0.7 });
    if (charge > 0.5) s += $.circle(cx, cy, charge, { fill: "#FFFFFF", op: 0.9 }) + $.circle(cx, cy, charge * 2.4, { fill: col.lead, op: 0.3 });
  } else {
    // Through: the hole opens on the next shot and its rim rushes out past the edges.
    const e = $.E.out3(ph.uncover), r = Math.hypot(W, H) * 0.62 * e;
    if (e < 1) s += frameWithHole($, r > 1 ? ring(r, 2) : "", col.cover) + (r > 1 ? $.path(ring(r, 2), { stroke: col.lead, sw: (8 + 22 * (1 - e)) * k, op: 1 - e * 0.6 }) + $.path(ring(r * 0.97, 4), { stroke: "#FFFFFF", sw: 3 * k, op: 0.8 * (1 - e) }) : "");
  }
  // Sparks thrown off the rim.
  const pr = ph.before ? $.E.in3(ph.cover) * far : Math.hypot(W, H) * 0.62 * $.E.out3(ph.uncover), life = ph.before ? ph.cover : 1 - ph.uncover;
  let sparks = "";
  for (let i = 0; i < 26; i++) { const a = $.hash(i * 3.7) * P * 2 + t * (i % 2 ? 1.4 : -1.1), rr = pr * (1.02 + 0.12 * $.hash(i * 5.3 + Math.floor(t * 12))), x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; if (x > 0 && x < W && y > 0 && y < H) sparks += "M" + $.fx(x) + " " + $.fx(y) + "l" + $.fx(Math.cos(a) * 22 * k) + " " + $.fx(Math.sin(a) * 22 * k); }
  if (sparks && life > 0.05 && life < 0.98) s += $.path(sparks, { stroke: col.lead2, sw: 4 * k, op: 0.9 });
  return M.part("cover", { in: "none", out: "none", vary: false }, s) + cutWord(M, $, t, p.label, col.cover);
}
