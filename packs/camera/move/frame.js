function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), D = $.dur, u = $.E.inOut2($.seg(t, 0, D)), a = p.amount;
  var z = 1.14, dx = 0, dy = 0, sk = 0;
  if (p.move === "zoom in") z = 1.02 + 0.2 * a * u; else if (p.move === "zoom out") z = 1.02 + 0.2 * a * (1 - u);
  else if (p.move === "slide left") dx = W * 0.06 * a * (0.5 - u) * 2; else if (p.move === "slide right") dx = -W * 0.06 * a * (0.5 - u) * 2;
  else { sk = (u - 0.5) * 5 * a; z = 1.16; }
  var pic;
  if ($.media && $.media.image) pic = $.image("image", 0, 0, W, H, { fit: "cover" });
  else pic = stage($, { light: [0.62, 0.38], depth: "grid" }) + windowUI($, W * 0.16, H * 0.16, W * 0.68, H * 0.68, { url: "your picture goes here" }).m + dashboard($, 9, { x: W * 0.16, y: H * 0.16 + Math.max(52 * k, Math.min(64 * k, H * 0.68 * 0.09)), w: W * 0.68, h: H * 0.68 - Math.max(52 * k, Math.min(64 * k, H * 0.68 * 0.09)) }, {}).m;
  var g = '<g transform="translate(' + $.fx(W / 2 + dx) + " " + $.fx(H / 2 + dy) + ") skewY(" + $.fx(sk) + ") scale(" + n5(z) + ") translate(" + $.fx(-W / 2) + " " + $.fx(-H / 2) + ')">' + pic + "</g>";
  var s = M.part("picture", { "in": "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: "#000000" }) + g);
  if (p.pulse) { var q = $.bump(t, tin, 0.3, 1.1), vid = $.uid("mv"); $.def('<radialGradient id="' + vid + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(W / 2) + '" cy="' + $.fx(H / 2) + '" r="' + $.fx(Math.hypot(W, H) * 0.56) + '"><stop offset="0.55" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="' + $.fx(0.3 + 0.4 * q) + '"/></radialGradient>'); s += M.part("edges", { "in": "none", out: "none", vary: false }, '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#' + vid + ')"/>'); }
  var cap = String(p.caption || "");
  if (cap) { var f = fitFont($, cap, "text", 36 * k, A.w * 0.8, { weight: 700 }), tw = $.measure(cap, f) + 56 * k, th = f.size * 2.1, cy = A.y + A.h - th; s += M.part("caption", { at: tin + 0.5, "in": "rise", distance: 20, dur: 0.5, out: "none", box: { x: W / 2 - tw / 2, y: cy, w: tw, h: th } }, $.rect(W / 2 - tw / 2, cy, tw, th, { r: th / 2, fill: "rgba(10,12,16,0.78)" }) + textMid($, cap, Object.assign({}, f, { x: W / 2, cy: cy + th / 2, anchor: "middle", fill: "#FFFFFF" }))); }
  return s;
}
