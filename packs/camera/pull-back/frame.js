function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), tP = Math.max(tin + 0.3, $.beat("pull", p.pullAt)), cards = (p.cards || []).slice(0, 3);
  var s = ground($, M, { light: [0.5, 0.42], depth: "rings" });
  // The settled layout: the headline, the figure under it, the cards beneath.
  var lay = setHeadline($, p.headline, { x: W / 2, y: 0, maxW: A.w * 0.9, size: 76 * k, lines: 2 });
  var df = fitFont($, $.case(p.detail), "display", Math.min(A.h * 0.22, 230 * k), A.w * 0.7, { ls: -0.04 }), dh = capSize($, df);
  var col = !A.wide, cg = 24 * k, n = cards.length, cw = n ? (col ? Math.min(A.w * 0.86, 700 * k) : Math.min(520 * k, (A.w - cg * (n - 1)) / n)) : 0, chh = n ? (col ? 150 * k : 190 * k) : 0, cardsH = n ? (col ? n * chh + (n - 1) * cg : chh) : 0;
  var total = lay.h + 56 * k + dh + (n ? 64 * k + cardsH : 0), y0 = H / 2 - total / 2, dy = y0 + lay.h + 56 * k, dcx = W / 2, dcy = dy + dh / 2;
  lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += y0; }); });
  // The camera: tight on the figure, then back to the whole frame.
  var e = 1 - Math.pow(1 - $.seg(t, tP, tP + 1.5), 3), z0 = Math.min(3.4, (A.w * 0.82) / Math.max(1, $.measure($.case(p.detail), df))), z = z0 + (1 - z0) * e, pan = (H / 2 - dcy) * (1 - e);
  var inner = drawHeadline($, M, "headline", lay, tP + 0.5, {});
  inner += M.part("detail", { at: tin, "in": "fade", dur: 0.5, out: "none", box: { x: dcx - $.measure($.case(p.detail), df) / 2, y: dy, w: $.measure($.case(p.detail), df), h: dh } }, $.text($.case(p.detail), Object.assign({}, df, { x: dcx, y: capTopY($, df, dy), anchor: "middle", fill: readable($, c.accent, $.mix(c.bg, c.accent, 0.4), 3.4) })));
  var cy0 = dy + dh + 64 * k, tw = col ? cw : n * cw + (n - 1) * cg;
  cards.forEach(function (it, i) {
    var x = col ? W / 2 - cw / 2 : W / 2 - tw / 2 + i * (cw + cg), y = col ? cy0 + i * (chh + cg) : cy0, pad = 30 * k, tf = Object.assign({}, $.font("mono"), { size: 24 * k, weight: 700, ls: 0.12 }), bf = fitFont($, String(it.body || ""), "text", 34 * k, cw - pad * 2, { weight: 600 }), ys = stackY($, [tf, bf], 22 * k, y + chh / 2);
    inner += M.part("cards", { at: tP + 0.9 + i * 0.12, "in": "rise", distance: 30, dur: 0.55, out: "none", box: { x: x, y: y, w: cw, h: chh } }, $.rect(x, y, cw, chh, { r: Math.min(22 * k, $.style.radius), fill: c.surface, stroke: c.line, sw: 1.5 * k, shadow: "md" }) + $.text(String(it.title || "").toUpperCase(), Object.assign({}, tf, { x: x + pad, y: ys[0], fill: c.mute })) + $.text(String(it.body || ""), Object.assign({}, bf, { x: x + pad, y: ys[1], fill: c.fg })));
  });
  s += camera($, z, dcx, dcy, 0, pan, inner);
  if (t >= tP) $.enter(t, tP, { dy: 200 });
  return s;
}
