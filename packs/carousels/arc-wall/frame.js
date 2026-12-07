function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1);
  let s = M.part("ground", { in: "none", out: "none", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const head = headOf($, M, t, tin, A);
  s += head.s;
  const n = Math.round(p.count), cards = cardsOf($, n), capH = 90 * k, room = { y: head.y, h: A.y + A.h - head.y - capH };
  // Card width (of the frame), the angle between neighbours, and how far the arc bends them back.
  const L = { arc: [0.34, 30, 1], deep: [0.3, 40, 1.5], flat: [0.3, 18, 0.5], close: [0.52, 34, 1.1], panorama: [0.2, 22, 0.9] }[p.look] || [0.34, 30, 1];
  const cw = Math.min(A.w * L[0] * (A.wide ? 1 : 1.7), room.h * 0.72), ch = Math.min(room.h, cw * 1.3), step = (L[1] * Math.PI) / 180, R = cw / (2 * Math.sin(step / 2)) * 1.02, cy = room.y + room.h / 2;
  const pos = swings(t, tin + 0.7, Math.max(0.5, p.pace), 0.4), draw = [];
  for (let j = -Math.ceil(n / 2); j <= Math.ceil(n / 2); j++) {
    const i = (((Math.round(pos) + j) % n) + n) % n, off = Math.round(pos) + j - pos, a = off * step;
    if (Math.abs(a) > Math.PI * 0.6) continue;
    // On a circle round the camera: sideways by sin, back by 1 − cos; a card seen at an angle is narrower.
    const x = W / 2 + Math.sin(a) * R, depth = (1 - Math.cos(a)) * L[2], sc = 1 / (1 + depth * 0.9), sx = Math.max(0.12, Math.cos(a));
    draw.push({ i: i, a: a, x: x, sc: sc, sx: sx, depth: depth });
  }
  draw.sort(function (q1, q2) { return q2.depth - q1.depth; });
  let wall = "";
  draw.forEach(function (q) {
    const w = cw * q.sc, h = ch * q.sc, front = Math.abs(q.a) < step * 0.5, m = cardAt($, t, cards[q.i], q.x - w / 2, cy - h / 2, w, h, { caption: false, r: 0.06, loose: true }) + $.rect(q.x - w / 2, cy - h / 2, w, h, { r: Math.min(w, h) * 0.06, fill: c.bg, op: Math.min(0.7, q.depth * 0.9) });
    // Turned toward the middle: squeezed across, and leaning so its far edge is shorter.
    wall += '<g transform="translate(' + $.fx(q.x) + " " + $.fx(cy) + ") skewY(" + $.fx(-Math.sin(q.a) * 9) + ") scale(" + $.fx(q.sx) + " 1) translate(" + $.fx(-q.x) + " " + $.fx(-cy) + ')">' + m + "</g>";
    void front;
  });
  s += M.part("wall", { at: tin + 0.15, in: "rise", distance: 60, dur: 0.8, ease: "expo", out: "none", vary: false, box: { x: W / 2 - cw / 2, y: cy - ch / 2, w: cw, h: ch } }, wall);
  const fr = cards[((Math.round(pos) % n) + n) % n], settle = $.clamp(1 - Math.abs(pos - Math.round(pos)) * 2.4);
  if (fr.title) { const lf = fitFont($, $.case(fr.title), "display", 50 * k, A.w * 0.9, { ls: -0.02 }), tg = String(fr.tag || "").toUpperCase(), tgf = Object.assign({}, $.font("mono"), { size: 24 * k, weight: 700, ls: 0.12 }), ny = A.y + A.h - capH + 22 * k; s += M.part("name", { at: tin + 0.9, in: "fade", dur: 0.4, out: "none" }, '<g opacity="' + $.fx(settle) + '">' + $.text($.case(fr.title), Object.assign({}, lf, { x: W / 2, y: capTopY($, lf, ny), anchor: "middle", fill: c.fg })) + (tg ? $.text(tg, Object.assign({}, tgf, { x: W / 2, y: capTopY($, tgf, ny + capSize($, lf) + 18 * k), anchor: "middle", fill: c.mute })) : "") + "</g>"); }
  return s;
}
