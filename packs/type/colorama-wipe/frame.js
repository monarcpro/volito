function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.3), D = $.dur;
  let s = litGround(M, $, t, { rings: false });
  const fit = fitLines($, $.case(String(p.text || "")), Object.assign({}, $.font("display"), { ls: -0.03 }), A.w * 0.9, Math.min(A.h * 0.2, 170 * k), 48 * k, 3), f = fit.font, lh = f.size * 1.06;
  const sub = String(p.sub || ""), sf = sub ? fitFont($, sub, "text", 40 * k, A.w * 0.9, { weight: 500 }) : null, bh = fit.lines.length * lh + (sf ? sf.size * 1.9 : 0), y0 = H / 2 - bh / 2;
  const tan = Math.tan((Number(p.lean) * Math.PI) / 180), bw = W * 0.2 * Number(p.width), span = W + bw * 2 + Math.abs(tan) * H;
  // Two passes of the front: in at the start, away at the end.
  const g1 = $.E.inOut2($.seg(t, tin, tin + 1.3)), g2 = p.leave ? $.E.inOut2($.seg(t, D - 1.25, D - 0.1)) : 0, f1 = -bw - Math.abs(tan) * H / 2 + g1 * span, f2 = -bw - Math.abs(tan) * H / 2 + g2 * span;
  const lean = function (a, b) { return "M" + $.fx(a - tan * H / 2) + " 0L" + $.fx(b - tan * H / 2) + " 0L" + $.fx(b + tan * H / 2) + " " + H + "L" + $.fx(a + tan * H / 2) + " " + H + "Z"; };
  const words = function (fill, extra) {
    let m = "";
    fit.lines.forEach(function (ln, i) { m += $.text(ln, Object.assign({}, f, { x: W / 2, y: y0 + i * lh, anchor: "middle", fill: fill }, extra || {})); });
    return m;
  };
  // Clean type lives between the two fronts.
  const cl = $.uid("cw");
  $.def('<clipPath id="' + cl + '"><path d="' + lean(g2 > 0 ? f2 + bw * 0.5 : -W, f1 - bw * 0.5) + '"/></clipPath>');
  s += M.part("line", { at: tin, in: "none", out: "none", vary: false }, '<g clip-path="url(#' + cl + ')">' + words(c.fg) + "</g>");
  // In the band: the same letters, blurred and run through the colours.
  const band = function (front, on) {
    if (!on) return "";
    const gid = $.uid("cw"), bl = $.uid("cw"), cp = $.uid("cw"), off = (t * 0.6) % 1, stops = [c.accent, "#FF3D9A", "#FFD23D", "#3DFFD0", "#3D7BFF", c.accent2, c.accent];
    $.def('<linearGradient id="' + gid + '" gradientUnits="userSpaceOnUse" x1="' + $.fx(front - bw) + '" x2="' + $.fx(front + bw) + '" y1="0" y2="0" spreadMethod="repeat" gradientTransform="translate(' + $.fx(off * bw * 2) + ' 0)">' + stops.map(function (q, i) { return '<stop offset="' + $.fx(i / (stops.length - 1)) + '" stop-color="' + q + '"/>'; }).join("") + "</linearGradient>" +
      '<filter id="' + bl + '" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="' + $.fx(16 * k) + " " + $.fx(3 * k) + '"/></filter><clipPath id="' + cp + '"><path d="' + lean(front - bw * 0.5, front + bw * 0.5) + '"/></clipPath>');
    return '<g clip-path="url(#' + cp + ')"><g filter="url(#' + bl + ')">' + words("url(#" + gid + ")") + "</g>" + '<g opacity="0.55">' + words("url(#" + gid + ")") + "</g></g>" +
      $.path("M" + $.fx(front - tan * H / 2) + " 0L" + $.fx(front + tan * H / 2) + " " + H, { stroke: "#FFFFFF", sw: 3 * k, op: 0.5 });
  };
  s += M.part("band", { at: tin, in: "none", out: "none", vary: false }, band(f1, g1 > 0 && g1 < 1) + band(f2, g2 > 0 && g2 < 1));
  if (sf) s += M.text("sub", Object.assign({ at: tin + 1.1, in: "rise", distance: 18, dur: 0.5, out: "fade", outAt: p.leave ? -1.3 : -0.4 }, sf, { x: W / 2, y: y0 + fit.lines.length * lh + sf.size * 0.7, anchor: "middle", fill: c.mute }), sub);
  return s;
}
