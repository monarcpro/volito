function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3), tOut = $.beat("out", -0.5);
  let s = litGround(M, $, t, { strength: 0.6 });
  const word = $.case(p.text), sub = String(p.sub || ""), maxW = A.w * (A.wide ? 0.86 : 0.94);
  const f = fitFont($, word, "display", Math.min(A.h * 0.42, 400 * k), maxW, { ls: -0.045 });
  const sf = fitFont($, sub, "text", 40 * k, maxW * 0.6, { weight: 500 });
  const cap = capSize($, f), g = sub ? f.size * 0.26 : 0, y0 = H / 2 - (cap + (sub ? g + capSize($, sf) : 0)) / 2, ty = capTopY($, f, y0);
  // The block's leading edge: past the rest point, back, and settled; it leans.
  const sweep = $.E.out5($.seg(t, tin + 0.5, tin + 1.5)), back = $.E.inOut3($.seg(t, tin + 1.5, tin + 2.3));
  const edge = W * (-0.12 + (Math.min(1, p.rest + 0.28) + 0.12) * sweep - (Math.min(1, p.rest + 0.28) - p.rest) * back) + W * 0.012 * Math.sin((t - tin) * 0.9) * back;
  const lean = H * 0.09, poly = "0,0 " + $.fx(edge + lean) + ",0 " + $.fx(edge - lean) + "," + H + " 0," + H;
  const id = $.uid("iv");
  $.def('<clipPath id="' + id + '"><polygon points="' + poly + '"/></clipPath>');
  const on = $.on(c.accent), wordAt = function (fill) { return $.text(word, Object.assign({}, f, { x: W / 2, y: ty, anchor: "middle", fill: fill })) + (sub ? $.text(sub, Object.assign({}, sf, { x: W / 2, y: capTopY($, sf, y0 + cap + g), anchor: "middle", fill: fill, op: $.fadeIn(t, tin + 1.2, 0.5) })) : ""); };
  const op = $.fadeIn(t, tin, 0.4) * (1 - $.seg(t, tOut, tOut + 0.35));
  const wOp = '<g opacity="' + $.fx(op) + '">';
  s += wOp + wordAt(c.fg) + "</g>";
  s += '<g opacity="' + $.fx(1 - $.seg(t, tOut, tOut + 0.35)) + '"><polygon points="' + poly + '" fill="' + c.accent + '"/></g>';
  s += wOp + '<g clip-path="url(#' + id + ')">' + wordAt(on) + "</g></g>";
  if (t >= tin + 0.5) $.enter(t, tin + 0.5, { dx: W * 0.8 });
  return s;
}
