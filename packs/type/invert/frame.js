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
  const id = $.uid("iv"), on = $.on(c.accent);
  // The word, the line beneath and the block are parts drawn here, so they add no motion of their own until a spec gives them some.
  const still = { "in": "none", out: "none", vary: false };
  const ww = $.measure(word, f), sw = sub ? $.measure(sub, sf) : 0, sy = capTopY($, sf, y0 + cap + g);
  // The copy inside the block (in the colour that reads on it) is the same part as the word, so a move of the word moves both.
  const wordAt = function (fill) {
    return M.part("word", Object.assign({ box: { x: W / 2 - ww / 2, y: y0, w: ww, h: cap } }, still), $.text(word, Object.assign({}, f, { x: W / 2, y: ty, anchor: "middle", fill: fill }))) +
      (sub ? M.part("sub", Object.assign({ box: { x: W / 2 - sw / 2, y: y0 + cap + g, w: sw, h: capSize($, sf) } }, still), $.text(sub, Object.assign({}, sf, { x: W / 2, y: sy, anchor: "middle", fill: fill, op: $.fadeIn(t, tin + 1.2, 0.5) }))) : "");
  };
  // The mask that turns the word is drawn from the block part itself, so it goes wherever the block is moved.
  const block = function (fill) { return M.part("block", Object.assign({ box: { x: 0, y: 0, w: W, h: H } }, still), '<polygon points="' + poly + '" fill="' + fill + '"/>'); };
  const op = $.fadeIn(t, tin, 0.4) * (1 - $.seg(t, tOut, tOut + 0.35));
  const wOp = '<g opacity="' + $.fx(op) + '">';
  s += wOp + wordAt(c.fg) + "</g>";
  s += '<g opacity="' + $.fx(1 - $.seg(t, tOut, tOut + 0.35)) + '">' + block(c.accent) + "</g>";
  s += '<mask id="' + id + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '">' + block("#FFFFFF") + "</mask>";
  s += wOp + '<g mask="url(#' + id + ')">' + wordAt(on) + "</g></g>";
  if (t >= tin + 0.5) $.enter(t, tin + 0.5, { dx: W * 0.8 });
  return s;
}
