function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), chips = listOf(p.chips, 10), n = chips.length, cx = W / 2, cy = H / 2;
  var s = ground($, M, { light: [0.5, 0.5], depth: "none" });
  var f = Object.assign({}, $.font("mono"), { size: 32 * k, weight: 700, ls: 0.08 }), ch = f.size * 2.2;
  var maxW = Math.max.apply(null, chips.map(function (l) { return $.measure(l.toUpperCase(), f) + f.size * 0.08 * l.length; })) + f.size * 1.6;
  var rx0 = Math.min((A.w - maxW) / 2, A.w * 0.4), ry0 = Math.min((A.h - ch) / 2, A.h * (A.tall ? 0.36 : 0.4));
  var tC = tin + 0.8 + n * 0.14 + 0.9, close = p.closeIn ? $.E.inOut3($.seg(t, tC, tC + 0.9)) : 0, rx = rx0 * (1 - 0.22 * close), ry = ry0 * (1 - 0.22 * close);
  var ring = '<ellipse cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" rx="' + $.fx(rx) + '" ry="' + $.fx(ry) + '" fill="none" stroke="' + $.rgba(c.fg, 0.16) + '" stroke-width="' + $.fx(1.5 * k) + '" stroke-dasharray="' + $.fx(4 * k) + " " + $.fx(10 * k) + '"/>';
  s += M.part("ring", { at: tin + 0.3, "in": "fade", dur: 0.8, out: "none", vary: false }, ring);
  var turn = (t - tin) * 0.05;
  chips.forEach(function (label, i) {
    var a = -Math.PI / 2 + (i / n) * Math.PI * 2 + turn, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry, txt = label.toUpperCase(), w = $.measure(txt, f) + f.size * 0.08 * txt.length + f.size * 1.6;
    s += M.part("chips", { at: tin + 0.8 + i * 0.14, "in": "pop", dur: 0.45, out: "none", box: { x: x - w / 2, y: y - ch / 2, w: w, h: ch } }, $.rect(x - w / 2, y - ch / 2, w, ch, { r: ch / 2, fill: c.bg, stroke: $.rgba(c.fg, 0.4), sw: 1.5 * k }) + $.text(txt, Object.assign({}, f, { x: x, y: midY($, f, y), anchor: "middle", fill: c.fg })));
  });
  // The centre: a disc in the accent with the words on it, lit a little more as the ring closes.
  var cf = fitFont($, $.case(p.center), "display", 86 * k, Math.min(rx0, ry0) * 1.05, { ls: -0.03 }), R = Math.min(rx0, ry0) * 0.44;
  s += M.part("center", { at: tin, "in": "pop", dur: 0.6, out: "none", box: { x: cx - R, y: cy - R, w: R * 2, h: R * 2 } }, $.circle(cx, cy, R * (1.32 + 0.1 * close), { fill: $.rgba(c.accent, 0.14 + 0.1 * close) }) + $.circle(cx, cy, R, { fill: c.accent, shadow: "lg" }) + $.text($.case(p.center), Object.assign({}, fitFont($, $.case(p.center), "display", 86 * k, R * 1.6, { ls: -0.03 }), { x: cx, y: midY($, fitFont($, $.case(p.center), "display", 86 * k, R * 1.6, { ls: -0.03 }), cy), anchor: "middle", fill: $.on(c.accent) })));
  void cf;
  if (p.closeIn && t >= tC) $.pop(t, tC + 0.6);
  return s;
}
