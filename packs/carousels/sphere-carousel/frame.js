function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1);
  let s = M.part("ground", { in: "none", out: "none", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const n = Math.round(p.count), cards = cardsOf($, n), L = { globe: [0.42, 0, 26, 3.1, 1], upright: [0.42, 0, 0, 3.1, 1], tumble: [0.4, 1, 14, 3.1, 1], close: [0.62, 0, 18, 1.5, 1], wide: [0.36, 0, 10, 3.4, 1.7] }[p.look] || [0.42, 0, 26, 3.1, 1];
  const R = Math.min(A.w, A.h) * L[0], cam = R * L[3], tilt = (L[2] * Math.PI) / 180, cx = W / 2, cy = H / 2;
  // The turn: eased swings of a third of a round, so it rests between moves.
  const turn = swings(t, tin + 0.5, 2.2 / p.speed, 0.3) * (Math.PI * 2 / 3) + (t - tin) * 0.08 * p.speed, grow = $.E.out3($.seg(t, tin, tin + 1.1));
  const list = cards.map(function (cd, i) {
    // Evenly over the sphere: a golden-angle spiral from pole to pole.
    const y0 = 1 - ((i + 0.5) / n) * 2, r0 = Math.sqrt(1 - y0 * y0), a = i * 2.39996 + (L[1] ? 0 : turn);
    let x = Math.cos(a) * r0 * L[4], y = y0, z = Math.sin(a) * r0;
    if (L[1]) { const cs = Math.cos(turn), sn = Math.sin(turn), y2 = y * cs - z * sn, z2 = y * sn + z * cs; y = y2; z = z2; }
    const x3 = x * Math.cos(tilt) - y * Math.sin(tilt), y3 = x * Math.sin(tilt) + y * Math.cos(tilt), sc = cam / (cam + z * R);
    return { cd: cd, z: z, x: cx + x3 * R * sc * grow, y: cy + y3 * R * sc * grow, sc: sc };
  }).sort(function (a, b) { return b.z - a.z; });
  const cw = R * (n > 26 ? 0.3 : 0.36), ch = cw * 1.2, title = $.case(p.title), tf = title ? fitFont($, title, "display", 110 * k, R * 1.5, { ls: -0.03 }) : null;
  let back = "", front = "";
  list.forEach(function (q) {
    const w = cw * q.sc, h = ch * q.sc, near = (1 - q.z) / 2, m = cardAt($, t, q.cd, q.x - w / 2, q.y - h / 2, w, h, { caption: near > 0.8, r: 0.08, loose: true }) + $.rect(q.x - w / 2, q.y - h / 2, w, h, { r: Math.min(w, h) * 0.08, fill: c.bg, op: 0.62 * (1 - near) });
    if (q.z > 0) back += m; else front += m;
  });
  s += M.part("cards", { at: tin, in: "fade", dur: 0.5, out: "none", vary: false }, back);
  // The title sits in the middle of the sphere: far cards pass behind it, near ones in front.
  if (tf) s += M.text("title", Object.assign({ at: tin + 0.6, in: "rise", distance: 26, dur: 0.6, out: "none" }, tf, { x: cx, y: midY($, tf, cy), anchor: "middle", fill: c.fg }), title);
  return s + M.part("cards", { at: tin, in: "fade", dur: 0.5, out: "none", vary: false }, front);
}
