function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.3);
  let s = M.part("ground", { in: "none", out: "none", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H }, glow: false, grid: false }));
  const fit = fitLines($, $.case(String(p.text || "")), Object.assign({}, $.font("display"), { ls: -0.02 }), A.w * 0.84, Math.min(A.h * 0.22, 200 * k), 56 * k, 3), f = fit.font, lh = f.size * 1.05, sub = String(p.sub || "");
  const bh = fit.lines.length * lh, bw = widest($, fit.lines, f), y0 = H / 2 - bh / 2 - (sub ? 26 * k : 0), cy = y0 + bh / 2;
  // The blots: they bloom, hold while the words are slipped in under them, and draw back.
  const bloom = $.E.out3($.seg(t, tin, tin + 1.1)), back = $.E.inOut2($.seg(t, tin + 1.5, tin + 2.9)), size = bloom * (1 - back), under = t >= tin + 1.15;
  if (under) { let w = ""; fit.lines.forEach(function (ln, i) { w += $.text(ln, Object.assign({}, f, { x: W / 2, y: y0 + i * lh, anchor: "middle", fill: c.fg })); }); s += M.part("line", { at: tin + 1.15, in: "none", out: "fade", vary: false }, w); }
  if (size > 0.004) {
    const goo = $.uid("ib"), n = 16;
    $.def('<filter id="' + goo + '" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="' + $.fx(20 * k) + '"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 26 -11"/></filter>');
    let blots = "";
    for (let i = 0; i < n; i++) {
      const h = function (q) { return $.hash(i * 5.71 + q * 13.3 + Number(p.seed) * 1.7); }, late = h(1) * 0.3, e = $.clamp((size - late * (1 - back)) / (1 - late * 0.6));
      const x = W / 2 + ((i + 0.5) / n - 0.5) * bw * 1.02 + (h(2) - 0.5) * bw * 0.08, y = cy + (h(3) - 0.5) * bh * 0.5, r = (bh * 0.62 + bw * 0.045) * (0.75 + 0.5 * h(4)) * e;
      if (r > 0.5) blots += '<ellipse cx="' + $.fx(x) + '" cy="' + $.fx(y) + '" rx="' + $.fx(r) + '" ry="' + $.fx(r * (0.8 + 0.3 * h(5))) + '" fill="' + c.fg + '"/>';
    }
    s += M.part("ink", { at: tin, in: "none", out: "none", vary: false }, '<g filter="url(#' + goo + ')">' + blots + "</g>");
  }
  // Specks thrown clear of the blots: they stay.
  let specks = "";
  for (let i = 0; i < 14; i++) { const h = function (q) { return $.hash(i * 3.3 + q * 7.7 + Number(p.seed) * 5.1); }, a = h(1) * 6.28, d = 0.62 + 0.5 * h(2), at = tin + 0.25 + h(3) * 0.6; if (t >= at) specks += $.circle(W / 2 + Math.cos(a) * bw * 0.55 * d, cy + Math.sin(a) * bh * 0.9 * d, (2 + 7 * h(4)) * k * $.E.out3($.seg(t, at, at + 0.3)), { fill: c.fg }); }
  s += M.part("ink", { at: tin, in: "none", out: "fade", vary: false }, specks);
  if (p.grain) s += $.grain(t, { op: 0.06 });
  if (sub) { const sf = fitFont($, sub, "text", 40 * k, A.w * 0.9, { weight: 500 }); s += M.text("sub", Object.assign({ at: tin + 2.6, in: "rise", distance: 16, dur: 0.5, out: "fade" }, sf, { x: W / 2, y: y0 + bh + sf.size * 0.8, anchor: "middle", fill: c.mute }), sub); }
  return s;
}
