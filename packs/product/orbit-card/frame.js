function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.2), D = $.dur, P = Math.PI;
  let s = stageOn($, M, { light: [0.5, 0.5], depth: "none" });
  const head = String(p.headline || ""), hh = head ? 130 * k : 0, cx = W / 2, cy = A.y + hh + (A.h - hh) / 2, R = Math.min(A.w * 0.3, (A.h - hh) * 0.36), n = Math.round(p.dots), spin = t * 0.32, tilt = 0.36, grow = $.E.out3($.seg(t, tin, tin + 1.1));
  if (head) { const lay = setHeadline($, head, { x: W / 2, y: A.y, maxW: A.w * 0.92, size: 80 * k, lines: 2 }); s += drawHeadline($, M, "headline", lay, tin + 0.3, {}); }
  // The dots, evenly over the sphere; far ones small and dim, near ones large.
  let far = "", mid = "", near = "";
  for (let i = 0; i < n; i++) {
    const y0 = 1 - ((i + 0.5) / n) * 2, r0 = Math.sqrt(1 - y0 * y0), a = i * 2.39996 + spin, x = Math.cos(a) * r0, z = Math.sin(a) * r0, y2 = y0 * Math.cos(tilt) - z * Math.sin(tilt), z2 = y0 * Math.sin(tilt) + z * Math.cos(tilt);
    const dot = "M" + $.fx(cx + x * R * grow) + " " + $.fx(cy + y2 * R * grow) + "h0.01";
    if (z2 > 0.3) far += dot; else if (z2 > -0.3) mid += dot; else near += dot;
  }
  const back = $.path(far, { stroke: $.mix(c.bg, c.fg, 0.3), sw: 4 * k }) + $.path(mid, { stroke: $.mix(c.bg, c.fg, 0.55), sw: 6 * k }), front = $.path(near, { stroke: c.fg, sw: 8.5 * k });
  // The card on its orbit: a tilted ring wider than the sphere. Behind, it is drawn under the near dots.
  const a = -P / 2 + ((t - tin) / Math.max(1, D - tin)) * P * 2 * Number(p.laps), cw = Math.min(A.w * 0.46, 560 * k), ch = cw * 0.52, OR = Math.min(R * 1.75, W / 2 - cw * 0.56), ox = Math.cos(a) * OR, oz = Math.sin(a) * R * 1.75, oy = -oz * 0.24, sc = 1.9 / (1.9 + oz / R * 0.55);
  const card = M.part("card", { at: tin + 0.6, in: "pop", dur: 0.5, out: "fade", box: { x: cx + ox * sc - cw / 2, y: cy + oy - ch / 2, w: cw, h: ch } }, $.g({ op: oz > 0 ? 0.55 : 1, transform: $.tf({ s: sc, ox: cx + ox * sc, oy: cy + oy }) }, featureCard($, cx + ox * sc - cw / 2, cy + oy - ch / 2, cw, ch, { title: String(p.title || ""), body: String(p.body || ""), icon: "sparkle" })));
  const sphere = M.part("sphere", { at: tin, in: "fade", dur: 0.6, out: "fade", vary: false }, back + (oz > 0 ? "" : front));
  return s + (oz > 0 ? sphere + card + M.part("sphere", { at: tin, in: "fade", dur: 0.6, out: "fade", vary: false }, front) : sphere + card);
}
