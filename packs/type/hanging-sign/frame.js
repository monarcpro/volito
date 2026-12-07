function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3);
  let s = litGround(M, $, t, { y: 0.3 });
  const txt = $.case(p.text), kick = String(p.kicker || "").trim().toUpperCase();
  const f = fitFont($, txt, "display", Math.min(A.h * 0.16, 136 * k), A.w * (A.wide ? 0.5 : 0.76), { ls: -0.03 });
  const kf = Object.assign({}, $.font("mono"), { size: 28 * k, ls: 0.14, weight: 700 });
  const padX = f.size * 0.55, padY = f.size * 0.42, gap = kick ? f.size * 0.22 : 0;
  const bw = Math.max($.measure(txt, f), kick ? $.measure(kick, kf) * 1.2 : 0) + padX * 2, bh = padY * 2 + capSize($, f) + (kick ? gap + capSize($, kf) : 0);
  const px = W / 2, py = Math.max(A.y, H * 0.14), cord = Math.min(H * 0.24, 250 * k), by = py + cord, bx = px - bw / 2;
  // A damped swing about the pin; it drops in on the first frames.
  const dt = Math.max(0, t - tin), ang = p.swing * Math.exp(-1.15 * dt) * Math.cos(dt * 4.4), drop = $.E.out3($.seg(t, tin - 0.2, tin + 0.25));
  const ink = accentInk($), holeY = by + 22 * k, inset = bw * 0.16;
  let m = $.line(px, py, bx + inset, holeY, { stroke: $.rgba(c.fg, 0.55), sw: 3 * k }) + $.line(px, py, bx + bw - inset, holeY, { stroke: $.rgba(c.fg, 0.55), sw: 3 * k });
  m += $.rect(bx, by, bw, bh, { r: Math.min(18 * k, $.style.radius), fill: c.surface, stroke: c.line, sw: 2 * k, shadow: "lg" });
  m += $.circle(bx + inset, holeY, 6 * k, { fill: $.rgba(c.fg, 0.45) }) + $.circle(bx + bw - inset, holeY, 6 * k, { fill: $.rgba(c.fg, 0.45) });
  const ys = kick ? stackY($, [kf, f], gap, by + bh / 2 + 8 * k) : [0, midY($, f, by + bh / 2 + 8 * k)];
  if (kick) m += $.text(kick, Object.assign({}, kf, { x: px, y: ys[0], anchor: "middle", fill: ink }));
  m += $.text(txt, Object.assign({}, f, { x: px, y: ys[1], anchor: "middle", fill: c.fg }));
  const g = '<g opacity="' + $.fx(Math.min(1, drop * 2)) + '" transform="translate(0 ' + $.fx(-(1 - drop) * (by + bh)) + ") rotate(" + $.fx(ang) + " " + $.fx(px) + " " + $.fx(py) + ')">' + m + "</g>";
  s += M.part("sign", { "in": "none", out: "fade", box: { x: bx, y: py, w: bw, h: cord + bh } }, g + $.circle(px, py, 9 * k, { fill: ink }));
  $.pop(t, tin);
  return s;
}
