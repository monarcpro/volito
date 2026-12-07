function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15);
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const str = String(p.text || ""), B = { x: A.x + A.w * 0.05, y: A.y + A.h * 0.14, w: A.w * 0.9, h: A.h * 0.72 }, cx = B.x + B.w / 2, cy = B.y + B.h / 2, R = Math.min(B.w, B.h) / 2, P = Math.PI;
  const at = function (u) {
    if (p.path === "circle") { const a = P / 2 + u * P * 2; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; }
    if (p.path === "spiral") { const a = P / 2 + u * P * 4.5, r = R * (1 - 0.7 * u); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
    // Heights are held to the width, so a tall frame does not turn the line too sharply for the letters.
    if (p.path === "arch") { const a = P + 0.32 + u * (P - 0.64), ry = Math.min(B.h * 0.72, B.w * 0.6); return [cx + (B.w / 2) * Math.cos(a), cy + ry * 0.5 + ry * Math.sin(a)]; }
    if (p.path === "hill") { const d = (u - 0.5) / 0.22, hh = Math.min(B.h * 0.5, B.w * 0.4); return [B.x + B.w * u, cy + hh * 0.45 - Math.exp(-d * d) * hh]; }
    if (p.path === "rise") { const hh = Math.min(B.h * 0.6, B.w * 0.5); return [B.x + B.w * u, cy + hh / 2 - hh * u * u * (3 - 2 * u)]; }
    return [B.x + B.w * u, cy + Math.sin(u * P * (A.tall ? 2 : 3)) * Math.min(B.h * 0.2, B.w * 0.16)];
  };
  // The path as points, with the distance along it at each.
  const N = 420, pts = [], acc = [0];
  for (let i = 0; i <= N; i++) { pts.push(at(i / N)); if (i) acc.push(acc[i - 1] + Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2))); }
  const L = acc[N], w100 = $.measure(str, penFace(100)) || 1, f = penFace(Math.max(30 * k, Math.min(Number(p.size) * k, (0.9 * L) / w100 * 100))), cap = capSize($, f);
  if (p.guide) s += M.part("guide", { at: tin, in: "fade", dur: 0.6, out: "fade", vary: false }, $.path("M" + pts.map(function (q) { return $.fx(q[0]) + " " + $.fx(q[1]); }).join("L"), { stroke: $.rgba(c.fg, 0.28), sw: 3 * k, dash: $.fx(3 * k) + " " + $.fx(13 * k) }));
  const chars = Array.from(str), t0 = tin + 0.45, cps = Math.max(Number(p.speed), chars.length / Math.max(1, $.dur - t0 - 1.3));
  let d = Math.max(0, (L - $.measure(str, f)) / 2), j = 0, out = "", end = pts[0];
  chars.forEach(function (ch, i) {
    const adv = $.measure(ch, f), mid = Math.min(L, d + adv / 2);
    d += adv;
    while (j < N - 1 && acc[j + 1] < mid) j++;
    const u = (mid - acc[j]) / Math.max(1e-6, acc[j + 1] - acc[j]), x = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, y = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u;
    end = [x, y];
    const a = (Math.atan2(pts[j + 1][1] - pts[j][1], pts[j + 1][0] - pts[j][0]) * 180) / P, ta = t0 + i / cps;
    if (ch === " " || t < ta) return;
    out += '<g transform="translate(' + $.fx(x) + " " + $.fx(y) + ") rotate(" + $.fx(a) + ") scale(" + $.fx(Math.max(0.05, $.pop(t, ta))) + ')">' + $.text(ch, Object.assign({}, f, { x: 0, y: capTopY($, f, -cap), anchor: "middle", fill: c.fg, within: { x: -1e5, y: -1e5, w: 2e5, h: 2e5 } })) + "</g>";
  });
  s += M.part("letters", { at: t0, in: "none", out: "fade" }, out);
  // A small star where the writing stops.
  const sa = t0 + chars.length / cps + 0.15, star = [];
  for (let i = 0; i <= 5; i++) { const a = -P / 2 + (i * P * 4) / 5; star.push([end[0] + 64 * k + Math.cos(a) * 26 * k, end[1] - 50 * k + Math.sin(a) * 26 * k]); }
  if (p.path !== "circle") s += M.part("mark", { at: sa, in: "none", out: "fade" }, $.ink(t, sa, star, { color: c.accent, sw: 5 * k, dur: 0.45 }));
  return s;
}
