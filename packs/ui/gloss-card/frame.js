function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), A = safeArea($);
  var tin = $.beat("in", 0.15), u = unit($, 0.05), w = Math.min(A.w * 0.88, u * 11), h = u * 6.6, x = W / 2 - w / 2, y = H / 2 - h / 2, r = Math.min(u * 0.9, Math.max(12 * k, $.style.radius));
  var gid = $.uid("gc");
  $.def('<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + $.mix(c.accent, "#000000", 0.1) + '"/><stop offset="1" stop-color="' + $.mix(c.accent, c.accent2, 0.75) + '"/></linearGradient>');
  var on = $.on(c.accent), pad = u * 0.95, ef = Object.assign({}, $.font("mono"), { size: u * 0.44, weight: 700, ls: 0.14 }), tf = fitFont($, $.case(p.title), "display", u * 1.9, w - pad * 2, { ls: -0.03 }), bf = { size: u * 0.54, weight: 500 };
  var m = $.rect(x, y, w, h, { r: r, fill: "url(#" + gid + ")", shadow: "lg" }) + $.rect(x + 2 * k, y + 2 * k, w - 4 * k, h - 4 * k, { r: r - 2 * k, fill: "none", stroke: $.rgba("#FFFFFF", 0.28), sw: 2 * k });
  m += $.icon("crown", x + w - pad - u * 1.3, y + pad - u * 0.1, u * 1.3, { color: $.rgba(on, 0.9), sw: 2 });
  m += $.text(String(p.eyebrow || "").toUpperCase(), Object.assign({}, ef, { x: x + pad, y: capTopY($, ef, y + pad + u * 0.1), fill: on, op: 0.85 }));
  m += $.text($.case(p.title), Object.assign({}, tf, { x: x + pad, y: capTopY($, tf, y + h - pad - capSize($, bf) - u * 0.5 - capSize($, tf)), fill: on }));
  m += $.text($.wrap(String(p.body || ""), w - pad * 2, bf)[0] || "", Object.assign({}, bf, { x: x + pad, y: capTopY($, bf, y + h - pad - capSize($, bf)), fill: on, op: 0.86 }));
  // The streak: one pass, a little after the landing.
  var q = $.E.inOut2($.seg(t, tin + 0.55, tin + 1.3)), lid = $.uid("gs"), bw = w * 0.22, sx = x - bw * 2 + (w + bw * 4) * q;
  $.def('<linearGradient id="' + lid + '" gradientUnits="userSpaceOnUse" x1="' + n2(sx) + '" y1="0" x2="' + n2(sx + bw) + '" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.5"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>');
  var gloss = q > 0 && q < 1 ? $.clip(x, y, w, h, r, '<g transform="rotate(' + n2(p.angle) + " " + n2(W / 2) + " " + n2(H / 2) + ')"><rect x="' + n2(sx) + '" y="' + n2(y - h) + '" width="' + n2(bw) + '" height="' + n2(h * 3) + '" fill="url(#' + lid + ')"/></g>') : "";
  var s = M.part("card", { at: tin, "in": "slam", dur: 0.42, out: "fade", box: { x: x, y: y, w: w, h: h } }, m);
  return s + M.part("gloss", { "in": "none", out: "fade", vary: false }, gloss);
}
function sound($) { var tin = $.beat("in", 0.15); return { cues: [{ at: tin + 0.2, kind: "hit", level: 0.9 }, { at: tin + 0.6, kind: "shimmer", dur: 0.9, level: 0.6 }] }; }
