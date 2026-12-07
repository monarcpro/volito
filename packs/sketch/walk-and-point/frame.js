function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15), P = Math.PI, left = p.from !== "right", dir = left ? 1 : -1;
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  // The figure's size, where it stops, and the card it points at.
  const fh = Math.min(A.h * 0.56, A.w * 0.5), floor = A.y + A.h * 0.84, stopX = left ? A.x + A.w * 0.22 : A.x + A.w * 0.78, n = Math.round(p.steps), walk = n * 0.34, t0 = tin + 0.2, t1 = t0 + walk;
  const u = $.clamp((t - t0) / walk), e = u * (2 - u), x = stopX - dir * (1 - e) * (A.w * 0.3 + fh * 0.6), ph = e * n * P, stopped = t >= t1, arrive = $.E.out3($.seg(t, t1, t1 + 0.35));
  const leg = fh * 0.36, body = fh * 0.3, head = fh * 0.105, hipY = floor - leg * (0.98 - 0.04 * Math.abs(Math.sin(ph)) * (1 - arrive)), shY = hipY - body, lean = 4 * dir * (1 - arrive), boil = Math.floor(t * 8 + 1e-6);
  const j = function (q) { return ($.hash(boil * 1.3 + q * 7.1) - 0.5) * 3 * k; }, sw = 7 * k, ink = c.fg;
  const limb = function (x1, y1, ang, len, bend, seed) {
    // Two bones from a joint: the angle from straight down, the elbow or knee bent by 'bend'.
    const a1 = ((ang + bend * 0.5) * P) / 180, a2 = ((ang - bend * 0.5) * P) / 180, mx = x1 + Math.sin(a1) * len / 2, my = y1 + Math.cos(a1) * len / 2, ex = mx + Math.sin(a2) * len / 2, ey = my + Math.cos(a2) * len / 2;
    return { d: "M" + $.fx(x1 + j(seed)) + " " + $.fx(y1 + j(seed + 1)) + "Q" + $.fx(mx + j(seed + 2)) + " " + $.fx(my + j(seed + 3)) + " " + $.fx(ex) + " " + $.fx(ey), end: [ex, ey] };
  };
  // Legs swing against each other while it walks, the leading knee bending; standing, they settle a little apart.
  const swing = 30 * (1 - arrive), l1 = limb(x, hipY, Math.sin(ph) * swing * dir + 5 * arrive, leg, Math.max(0, Math.cos(ph)) * 26 * (1 - arrive) * dir, 1), l2 = limb(x, hipY, -Math.sin(ph) * swing * dir - 5 * arrive, leg, Math.max(0, -Math.cos(ph)) * 26 * (1 - arrive) * dir, 5);
  const sx = x + Math.sin((lean * P) / 180) * body, point = $.E.out3($.seg(t, t1 + 0.25, t1 + 0.75));
  // Arms: they swing with the walk; then one comes up to point and the other rests.
  const a1 = limb(sx, shY + 6 * k, -Math.sin(ph) * 28 * dir * (1 - point) + dir * (62 + 30 * 1) * point * 1.0, body * 1.05, -dir * 20 * (1 - point), 9), a2 = limb(sx, shY + 6 * k, Math.sin(ph) * 28 * dir * (1 - arrive) - dir * 14 * arrive, body * 1.0, dir * 18, 13);
  let fig = $.path(l1.d, { stroke: ink, sw: sw }) + $.path(l2.d, { stroke: ink, sw: sw }) + $.path("M" + $.fx(x + j(20)) + " " + $.fx(hipY) + "L" + $.fx(sx + j(21)) + " " + $.fx(shY), { stroke: ink, sw: sw }) + $.path(a2.d, { stroke: ink, sw: sw }) + $.path(a1.d, { stroke: ink, sw: sw });
  const hx = sx + dir * head * 0.2, hy = shY - head * 1.25;
  fig += $.ink(t, null, $.hand.circle(hx, hy, head, head, { turns: 1.08, rough: 2.2 * k, boil: t, seed: 3 }), { color: ink, sw: sw, fill: c.bg }) + $.circle(hx + dir * head * 0.42, hy - head * 0.1, 3.4 * k, { fill: ink }) + $.path("M" + $.fx(hx + dir * head * 0.2) + " " + $.fx(hy + head * 0.42) + "q" + $.fx(dir * head * 0.24) + " " + $.fx(head * 0.14 * arrive) + " " + $.fx(dir * head * 0.48) + " 0", { stroke: ink, sw: 4 * k });
  fig += '<ellipse cx="' + $.fx(x) + '" cy="' + $.fx(floor + 8 * k) + '" rx="' + $.fx(fh * 0.16) + '" ry="' + $.fx(7 * k) + '" fill="' + $.rgba(c.fg, 0.12) + '"/>';
  s += M.part("figure", { at: t0, in: "none", out: "fade", vary: false }, fig);
  // The card: drawn once the figure has stopped, the words written on it, a mark where the hand points.
  const cw = Math.min(A.w * 0.5, 820 * k), ch = Math.min(A.h * 0.42, cw * 0.56), cx0 = left ? A.x + A.w - cw - A.w * 0.03 : A.x + A.w * 0.03, cy0 = floor - fh * 0.92, ca = t1 + 0.2, title = String(p.title || ""), line = String(p.line || "");
  const tf = fitFace($, title, { family: "Caveat", weight: 700, size: 84 * k }, cw - 80 * k), lf = fitFace($, line, { family: "Patrick Hand", weight: 400, size: 42 * k }, cw - 80 * k);
  let card = $.ink(t, ca, $.hand.rect(cx0, cy0, cw, ch, { rough: 3.4 * k, boil: t, seed: 2 }), { color: ink, sw: 6 * k, dur: 0.6, fill: c.surface, pen: "marker" });
  card += $.write(t, ca + 0.6, title, Object.assign({}, tf, { x: cx0 + 40 * k, y: cy0 + ch * 0.2, fill: c.fg, cps: 22, pen: "marker" })) + $.ink(t, ca + 0.7 + title.length / 22, squiggle($, cx0 + 40 * k, cy0 + ch * 0.2 + tf.size * 1.08, Math.min(cw - 80 * k, $.measure(title, tf)), { seed: 4, boil: t }), { color: c.accent, sw: 6 * k, dur: 0.35 });
  if (line) card += $.write(t, ca + 1.1 + title.length / 22, line, Object.assign({}, lf, { x: cx0 + 40 * k, y: cy0 + ch * 0.2 + tf.size * 1.4, fill: c.fg, cps: 26 }));
  return s + M.part("card", { at: ca, in: "none", out: "fade" }, card);
}
