function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), has = !!($.media && $.media.image), ph = H * (p.frame ? 0.92 : 1), pw = ph * 0.5625, px = W / 2 - pw / 2, py = H / 2 - ph / 2;
  // The picture, drawn wherever it is asked for: the creator's, or a portrait stand-in.
  var pic = function (x, y, w, h) {
    if (has) return $.image("image", x, y, w, h, { fit: "cover" });
    var gid = $.uid("vf"); $.def('<linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + $.mix(c.accent, "#FFFFFF", 0.2) + '"/><stop offset="0.6" stop-color="' + c.accent + '"/><stop offset="1" stop-color="' + $.mix(c.accent, c.accent2, 0.8) + '"/></linearGradient>');
    return '<rect x="' + $.fx(x) + '" y="' + $.fx(y) + '" width="' + $.fx(w) + '" height="' + $.fx(h) + '" fill="url(#' + gid + ')"/>' + $.circle(x + w / 2, y + h * 0.38, w * 0.2, { fill: $.rgba("#FFFFFF", 0.85) }) + '<path d="M' + $.fx(x + w * 0.14) + " " + $.fx(y + h) + "Q" + $.fx(x + w * 0.14) + " " + $.fx(y + h * 0.58) + " " + $.fx(x + w / 2) + " " + $.fx(y + h * 0.58) + "Q" + $.fx(x + w * 0.86) + " " + $.fx(y + h * 0.58) + " " + $.fx(x + w * 0.86) + " " + $.fx(y + h) + 'Z" fill="' + $.rgba("#FFFFFF", 0.85) + '"/>';
  };
  var fill = "";
  if (p.fill === "mirror") { var mw = pw, n = Math.ceil((W / 2 - pw / 2) / mw) + 1; for (var i = 1; i <= n; i++) for (var sgn = -1; sgn <= 1; sgn += 2) { var x0 = W / 2 + sgn * (pw / 2 + (i - 1) * mw) + (sgn < 0 ? -mw : 0), flip = i % 2 === 1; fill += flip ? '<g transform="translate(' + $.fx(2 * x0 + mw) + ' 0) scale(-1 1)">' + pic(x0, py, mw, ph) + "</g>" : pic(x0, py, mw, ph); } fill += $.rect(0, 0, W, H, { fill: "#000000", op: 0.5 }); }
  else if (p.fill === "copies") { var cw = pw * 0.86, chh = ph * 0.86, gap = 26 * k, cnt = Math.ceil((W / 2 - pw / 2) / (cw + gap)) + 1; fill += $.rect(0, 0, W, H, { fill: c.bg }); for (var j = 1; j <= cnt; j++) for (var sg = -1; sg <= 1; sg += 2) { var cx = W / 2 + sg * (pw / 2 + gap + (j - 1) * (cw + gap) + cw / 2); fill += $.clip(cx - cw / 2, H / 2 - chh / 2, cw, chh, 22 * k, pic(cx - cw / 2, H / 2 - chh / 2, cw, chh)); } fill += $.rect(0, 0, W, H, { fill: c.bg, op: 0.62 }); }
  else { var fid = $.uid("vb"), bw = W * 1.16, bh2 = bw / 0.5625; $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="' + $.fx(-W * 0.1) + '" y="' + $.fx(-H * 0.1) + '" width="' + $.fx(W * 1.2) + '" height="' + $.fx(H * 1.2) + '"><feGaussianBlur stdDeviation="' + $.fx(46 * k) + '"/></filter>'); fill += $.clip(0, 0, W, H, 0, '<g filter="url(#' + fid + ')">' + pic(W / 2 - bw / 2, H / 2 - bh2 / 2, bw, bh2) + "</g>") + $.rect(0, 0, W, H, { fill: "#000000", op: 0.34 }); }
  var s = M.part("fill", { "in": "none", out: "none", vary: false }, fill);
  var r = p.frame ? Math.min(34 * k, $.style.radius * 1.2) : 0, drift = 1 + 0.03 * $.seg(t, tin, $.dur);
  s += M.part("picture", { at: tin, "in": "rise", distance: 40, dur: 0.7, ease: "expo", out: "none", box: { x: px, y: py, w: pw, h: ph } }, (p.frame ? $.rect(px, py, pw, ph, { r: r, fill: "#000000", shadow: "lg" }) : "") + $.clip(px, py, pw, ph, r, '<g transform="' + $.tf({ s: drift, ox: W / 2, oy: H / 2 }) + '">' + pic(px, py, pw, ph) + "</g>"));
  var cap = String(p.caption || "");
  if (cap) { var f = Object.assign({}, $.font("text"), { size: 30 * k, weight: 700 }), tw = $.measure(cap, f) + 44 * k, th = f.size * 2, cy = py + ph - th - 30 * k; s += M.part("caption", { at: tin + 0.6, "in": "pop", dur: 0.45, out: "none", box: { x: W / 2 - tw / 2, y: cy, w: tw, h: th } }, $.rect(W / 2 - tw / 2, cy, tw, th, { r: th / 2, fill: "rgba(10,12,16,0.78)" }) + textMid($, cap, Object.assign({}, fitFont($, cap, "text", f.size, pw * 0.86, { weight: 700 }), { x: W / 2, cy: cy + th / 2, anchor: "middle", fill: "#FFFFFF" }))); }
  return s;
}
