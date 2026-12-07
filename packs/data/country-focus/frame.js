function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15);
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H }, glow: false }));
  const cn = worldFind(p.country);
  if (!cn) return s + M.text("label", Object.assign({ at: tin, in: "fade" }, $.font("text"), { size: 40 * k, x: W / 2, y: H / 2, anchor: "middle", fill: c.mute }), "No country called " + String(p.country));
  // How big the country is decides how far in the camera goes.
  let lo0 = 1e9, lo1 = -1e9, la0 = 1e9, la1 = -1e9;
  cn.rings.forEach(function (r) { r.forEach(function (q) { lo0 = Math.min(lo0, q[0]); lo1 = Math.max(lo1, q[0]); la0 = Math.min(la0, q[1]); la1 = Math.max(la1, q[1]); }); });
  const span = Math.max(Math.min(lo1 - lo0, 60), (la1 - la0) * 1.7, 2), zmax = Math.min(16, Math.max(1.6, 62 / span)) * Number(p.zoom), g = $.E.inOut3($.seg(t, tin + 0.5, tin + 2.4)), zoom = Math.exp(Math.log(1) + (Math.log(zmax) - Math.log(1)) * g);
  const m = worldMap($, { x: 0, y: 0, w: W, h: H, center: [cn.c[0] * g, cn.c[1] * g * 0.9 + 12 * (1 - g)], zoom: zoom * (A.wide ? 1.05 : A.tall ? 2.4 : 1.6) });
  let land = "";
  m.countries.forEach(function (q) { if (q !== cn) land += $.path(m.path(q), { fill: $.rgba(c.fg, 0.1), stroke: c.bg, sw: k }); });
  s += M.part("map", { at: tin, in: "fade", dur: 0.6, out: "fade", vary: false }, land) + M.part("highlights", { at: tin, in: "none", out: "fade", vary: false }, $.path(m.path(cn), { fill: $.mix($.mix(c.bg, c.fg, 0.2), c.accent, $.seg(g, 0.35, 0.9)), stroke: c.bg, sw: 1.5 * k }));
  if (Number(p.wash) > 0) s += M.part("wash", { at: tin, in: "none", out: "fade", vary: false }, $.rect(0, 0, W, H, { fill: $.gradient([[0, c.accent, 0], [0.55, c.accent, 0.1 * Number(p.wash) * g], [1, c.accent, 0.42 * Number(p.wash) * g]], { radial: true, r: 0.75 }) }));
  // The ring: scrawled round where the country now is, twice over.
  const a = m.project(lo0, la1), b = m.project(lo1, la0), ct = m.project(cn.c[0], cn.c[1]), rx = Math.min(W * 0.3, Math.max(60 * k, Math.abs(b[0] - a[0]) * 0.62)), ry = Math.min(H * 0.3, Math.max(50 * k, Math.abs(b[1] - a[1]) * 0.66)), ra = tin + 2.3;
  s += M.part("ring", { at: ra, in: "none", out: "fade" }, $.ink(t, ra, $.hand.circle(ct[0], ct[1], rx, ry, { turns: 2.1, rough: 5 * k, seed: 3 }), { color: c.red, sw: 8 * k, dur: 0.7 }));
  // The label: a tag on the side with more room, a line from it to the ring.
  const label = $.case(String(p.label || "")), line = String(p.line || "");
  if (label) {
    const lf = fitFont($, label, "display", 68 * k, A.w * 0.4), sf = line ? fitFont($, line, "text", 30 * k, Math.max(A.w * 0.4, 420 * k), { weight: 500 }) : null, tw = Math.max($.measure(label, lf), sf ? $.measure(line, sf) : 0) + 64 * k, th = lf.size * 1.3 + (sf ? sf.size * 1.5 : 0) + 40 * k;
    const right = ct[0] < W * 0.52, lx = Math.max(A.x, Math.min(A.x + A.w - tw, right ? ct[0] + rx + 60 * k : ct[0] - rx - 60 * k - tw)), ly = Math.max(A.y, Math.min(A.y + A.h - th, ct[1] - ry - th * 0.2)), la = ra + 0.6;
    s += M.part("label", { at: la, in: "pop", origin: right ? "left" : "right", out: "fade", box: { x: lx, y: ly, w: tw, h: th } }, $.line(right ? lx : lx + tw, ly + th / 2, ct[0] + (right ? rx * 0.8 : -rx * 0.8), ct[1] - ry * 0.4, { stroke: c.red, sw: 4 * k }), $.rect(lx, ly, tw, th, { r: 14 * k, fill: c.surface, stroke: c.red, sw: 4 * k, shadow: "md" }),
      $.text(label, Object.assign({}, lf, { x: lx + 32 * k, y: ly + 20 * k, fill: c.fg })), sf ? $.text(line, Object.assign({}, sf, { x: lx + 32 * k, y: ly + 20 * k + lf.size * 1.25, fill: c.mute })) : "");
  }
  if (p.source) { const ff = Object.assign({}, $.font("mono"), { size: 20 * k }); s += M.text("label", Object.assign({ at: tin + 1, in: "fade", dur: 0.5 }, ff, { x: A.x, y: A.y + A.h - ff.size * 1.2, fill: c.mute }), String(p.source)); }
  return s;
}
