function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.3), D = $.dur, cover = p.cover || c.bg;
  const word = $.case(String(p.text || "")), fit = fitLines($, word, Object.assign({}, $.font("display"), { ls: -0.02 }), A.w * 0.94, Math.min(H * 0.42, 460 * k), 80 * k, 2), f = fit.font, lh = f.size * 0.98, sub = String(p.sub || "");
  const bh = fit.lines.length * lh, y0 = H / 2 - bh / 2 - (sub ? 30 * k : 0);
  const words = function (fill) { let m = ""; fit.lines.forEach(function (ln, i) { m += $.text(ln, Object.assign({}, f, { x: W / 2, y: y0 + i * lh, anchor: "middle", fill: fill })); }); return m; };
  const open = p.open ? $.E.inOut3($.seg(t, D - 1.3, D - 0.2)) : 0, hole = $.uid("mr"), sw = $.uid("mr"), gr = $.uid("mr");
  // The field with the letters cut out; opening scales the cut-out up until it is the whole frame.
  $.def('<mask id="' + hole + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><rect width="' + W + '" height="' + H + '" fill="#fff"/><g transform="translate(' + $.fx(W / 2) + " " + $.fx(H / 2) + ") scale(" + $.fx(1 + open * open * 60) + ") translate(" + $.fx(-W / 2) + " " + $.fx(-H / 2) + ')">' + words("#000") + "</g></mask>");
  let s = "";
  if ($.media && $.media.image) s += $.image("image", 0, 0, W, H, { fit: "cover" });
  if (open < 1) s += M.part("field", { at: 0, in: "none", out: "none", vary: false }, '<rect width="' + W + '" height="' + H + '" fill="' + cover + '" mask="url(#' + hole + ')"/>');
  // The fill in the letters, cleared by a soft front moving left to right.
  const g = $.E.inOut2($.seg(t, tin + 0.3, tin + 1.9)), edge = -0.25 + g * 1.5;
  if (g < 1) {
    $.def('<linearGradient id="' + gr + '" x1="0" x2="1" y1="0" y2="0"><stop offset="' + $.fx($.clamp(edge - 0.22)) + '" stop-color="#000"/><stop offset="' + $.fx($.clamp(edge)) + '" stop-color="#fff"/></linearGradient><mask id="' + sw + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><rect width="' + W + '" height="' + H + '" fill="url(#' + gr + ')"/></mask>');
    s += M.part("fill", { at: 0, in: "none", out: "none", vary: false }, '<g mask="url(#' + sw + ')">' + words(c.accent) + "</g>");
  }
  if (sub && open < 0.2) { const sf = fitFont($, sub, "mono", 30 * k, A.w * 0.9, { ls: 0.14 }); s += M.text("sub", Object.assign({ at: tin + 1.5, in: "fade", dur: 0.5, out: "fade", outAt: p.open ? -1.5 : -0.4 }, sf, { x: W / 2, y: y0 + bh + sf.size * 1.2, anchor: "middle", fill: readable($, c.mute, cover, 4.5) }), sub.toUpperCase()); }
  return s;
}
