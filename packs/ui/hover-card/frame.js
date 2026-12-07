function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), A = safeArea($);
  var tin = $.beat("in", 0.15), u = unit($, 0.05), w = Math.min(A.w * 0.9, u * 12), h = u * 7.2, x = W / 2 - w / 2, y = H / 2 - h / 2;
  // The pointer walks a slow figure across the card: in from a corner, round, and out.
  var tt = t - tin - 0.6, on = $.seg(t, tin + 0.5, tin + 1.0) * (1 - $.seg(t, $.dur - 1.3, $.dur - 0.8));
  var px = W / 2 + Math.sin(tt * 1.5) * w * 0.4 * on + (1 - on) * w * 0.7, py = H / 2 + Math.sin(tt * 2.3 + 0.6) * h * 0.36 * on + (1 - on) * h * 0.9;
  var nx = Math.max(-1, Math.min(1, (px - W / 2) / (w / 2))) * on, ny = Math.max(-1, Math.min(1, (py - H / 2) / (h / 2))) * on;
  var tilt = p.effect === "tilt", r = Math.min(u * 0.8, Math.max(12 * k, $.style.radius));
  var layer = function (depth, m) { return tilt ? '<g transform="translate(' + n2(-nx * depth * u) + " " + n2(-ny * depth * u) + ')">' + m + "</g>" : m; };
  var pad = u * 0.9, ef = Object.assign({}, $.font("mono"), { size: u * 0.42, weight: 700, ls: 0.12 }), tf = { size: u * 0.82, weight: 750 }, bf = { size: u * 0.52, weight: 500 };
  var m = $.rect(x, y, w, h, { r: r, fill: c.surface, stroke: c.line, sw: 1.5 * k, shadow: "lg" });
  if (!tilt) {
    // The spotlight: a soft light under the pointer, clipped to the card, and a border lit where it is nearest.
    var gid = $.uid("hc"), bid = $.uid("hb");
    $.def('<radialGradient id="' + gid + '" gradientUnits="userSpaceOnUse" cx="' + n2(px) + '" cy="' + n2(py) + '" r="' + n2(w * 0.5) + '"><stop offset="0" stop-color="' + c.accent + '" stop-opacity="' + n2(0.34 * on) + '"/><stop offset="1" stop-color="' + c.accent + '" stop-opacity="0"/></radialGradient>');
    $.def('<radialGradient id="' + bid + '" gradientUnits="userSpaceOnUse" cx="' + n2(px) + '" cy="' + n2(py) + '" r="' + n2(w * 0.42) + '"><stop offset="0" stop-color="' + c.accent + '" stop-opacity="' + n2(on) + '"/><stop offset="1" stop-color="' + c.accent + '" stop-opacity="0"/></radialGradient>');
    m += $.clip(x, y, w, h, r, '<rect x="' + n2(x) + '" y="' + n2(y) + '" width="' + n2(w) + '" height="' + n2(h) + '" fill="url(#' + gid + ')"/>');
    m += '<rect x="' + n2(x) + '" y="' + n2(y) + '" width="' + n2(w) + '" height="' + n2(h) + '" rx="' + n2(r) + '" fill="none" stroke="url(#' + bid + ')" stroke-width="' + n2(3.5 * k) + '"/>';
  }
  var eb = String(p.eyebrow || "").toUpperCase(), ew = $.measure(eb, ef) + ef.size * 0.12 * eb.length + u * 0.7, eh = u * 0.92;
  var lines = $.wrap(String(p.title || ""), w - pad * 2, tf).slice(0, 2), body = $.wrap(String(p.body || ""), w - pad * 2, bf).slice(0, 2);
  var yy = y + pad, front = "";
  if (eb) { front += $.rect(x + pad, yy, ew, eh, { r: eh / 2, fill: $.rgba(c.accent, 0.16) }) + $.text(eb, Object.assign({}, ef, { x: x + pad + ew / 2, y: midY($, ef, yy + eh / 2), anchor: "middle", fill: readable($, c.accent, c.surface, 4.5) })); yy += eh + u * 0.6; }
  var mid = "";
  lines.forEach(function (ln, i) { mid += $.text(ln, Object.assign({}, tf, { x: x + pad, y: capTopY($, tf, yy + i * tf.size * 1.14), fill: c.fg })); });
  yy += lines.length * tf.size * 1.14 + u * 0.3;
  var back = "";
  body.forEach(function (ln, i) { back += $.text(ln, Object.assign({}, bf, { x: x + pad, y: capTopY($, bf, yy + i * bf.size * 1.45), fill: c.mute })); });
  m += layer(0.1, back) + layer(0.22, mid) + layer(0.36, front);
  var card = tilt ? '<g transform="translate(' + n2(W / 2) + " " + n2(H / 2) + ") skewY(" + n2(-nx * 2.4) + ") skewX(" + n2(-ny * 1.6) + ") scale(" + n2(1 - Math.abs(nx) * 0.025) + " " + n2(1 - Math.abs(ny) * 0.03) + ") translate(" + n2(-W / 2) + " " + n2(-H / 2) + ')">' + m + "</g>" : m;
  var s = M.part("card", { at: tin, "in": "rise", distance: 34, dur: 0.55, out: "fade", box: { x: x, y: y, w: w, h: h } }, card);
  if (on > 0.02) s += M.part("cursor", { "in": "none", out: "fade" }, '<g opacity="' + n2(on) + '">' + $.cursor(px, py, { scale: 2.3 * k }) + "</g>");
  return s;
}
