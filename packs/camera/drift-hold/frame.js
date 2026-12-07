function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), ph = ((t % p.loop) / p.loop) * Math.PI * 2, I = p.intensity;
  var s = ground($, M, { light: [0.5, 0.5], depth: "rings" });
  var cw = Math.min(A.w * 0.86, 1180 * k), ch = Math.min(A.h * 0.62, cw * (A.wide ? 0.46 : 0.9)), x = W / 2 - cw / 2, y = H / 2 - ch / 2, r = Math.min(34 * k, $.style.radius * 1.2), pad = cw * 0.07;
  var lay = setHeadline($, p.text, { x: x + pad, y: 0, maxW: cw - pad * 2, size: 96 * k, lines: 3, anchor: "start" }), kick = String(p.kicker || "").trim(), hk = kick ? 30 * k * 2.6 : 0, ty = y + ch / 2 - (lay.h + hk) / 2;
  lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += ty + hk; }); });
  var m = $.rect(x, y, cw, ch, { r: r, fill: c.surface, stroke: c.line, sw: 1.5 * k, shadow: "lg" });
  if (kick) m += eyebrow($, kick, x + pad, ty, { anchor: "start" }).m;
  lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { m += $.text(w.text, Object.assign({}, w.font, { x: w.x, y: w.y, fill: w.fill })); }); });
  // The band of light: once a loop, clipped to the card.
  var q = (t % p.loop) / p.loop, sp = $.seg(q, 0.55, 0.85), gid = $.uid("dh"), bw = cw * 0.3, sx = x - bw * 1.5 + (cw + bw * 3) * sp;
  if (sp > 0 && sp < 1 && I > 0) { $.def('<linearGradient id="' + gid + '" gradientUnits="userSpaceOnUse" x1="' + $.fx(sx) + '" y1="0" x2="' + $.fx(sx + bw) + '" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="0.5" stop-color="#FFFFFF" stop-opacity="' + ($.style.mode === "light" ? 0.5 : 0.1) + '"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>'); m += $.clip(x, y, cw, ch, r, '<g transform="rotate(18 ' + $.fx(W / 2) + " " + $.fx(H / 2) + ')"><rect x="' + $.fx(sx) + '" y="' + $.fx(y - ch) + '" width="' + $.fx(bw) + '" height="' + $.fx(ch * 3) + '" fill="url(#' + gid + ')"/></g>'); }
  var g = '<g transform="translate(0 ' + $.fx(Math.sin(ph) * 5 * k * I) + ") rotate(" + $.fx(Math.sin(ph) * 0.7 * I) + " " + $.fx(W / 2) + " " + $.fx(H / 2) + ") " + $.tf({ s: 1 + 0.012 * I * Math.sin(ph * 2 + 1), ox: W / 2, oy: H / 2 }) + '">' + m + "</g>";
  return s + M.part("card", { at: tin, "in": "rise", distance: 50, dur: 0.8, ease: "expo", out: "none", box: { x: x, y: y, w: cw, h: ch } }, g);
}
