function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), A = safeArea($);
  var tin = $.beat("in", 0.15), msg = String(p.message || ""), tM = msg ? tin + 0.3 + p.waitFor : 1e9, right = p.side === "right";
  var u = unit($, 0.05), f = { size: u * 0.66, weight: 500 }, h = u * 1.9, dotsW = u * 2.9;
  var lines = msg ? $.wrap(msg, Math.min(A.w * 0.78, u * 11), f).slice(0, 2) : [], mw = msg ? Math.max.apply(null, lines.map(function (l) { return $.measure(l, f); })) + u * 1.5 : dotsW, mh = msg ? lines.length * f.size * 1.4 + u * 0.95 : h;
  // The bubble grows from the dots' size to the message's, from its sender's corner.
  var e = $.clamp($.spring(t - tM, 2.3, 7), 0, 1.08), w = $.lerp(dotsW, mw, e), hh = $.lerp(h, mh, e);
  var anchorX = right ? W / 2 + Math.max(dotsW, mw) / 2 : W / 2 - Math.max(dotsW, mw) / 2, x = right ? anchorX - w : anchorX, y = H / 2 + Math.max(h, mh) / 2 - hh;
  var fill = right ? c.accent : c.surface, ink = right ? $.on(c.accent) : c.fg, r = Math.min(hh / 2, u * 0.95);
  var m = $.rect(x, y, w, hh, { r: r, fill: fill, shadow: "md" });
  // The tail: a small curl at the sender's bottom corner.
  var tx = right ? x + w : x, d = right ? 1 : -1;
  m += $.path("M" + n2(tx - d * r * 0.5) + " " + n2(y + hh - r * 0.9) + "Q" + n2(tx + d * u * 0.05) + " " + n2(y + hh - u * 0.1) + " " + n2(tx + d * u * 0.42) + " " + n2(y + hh + u * 0.04) + "Q" + n2(tx - d * u * 0.1) + " " + n2(y + hh + u * 0.02) + " " + n2(tx - d * r * 0.9) + " " + n2(y + hh - u * 0.12) + "Z", { fill: fill });
  if (e < 0.5) for (var i = 0; i < 3; i++) { var ph = ((t - tin) * 1.5 - i * 0.16) % 1, up = Math.max(0, Math.sin(Math.PI * Math.min(1, ph * 2.2))); m += $.circle(x + dotsW / 2 + (i - 1) * u * 0.62, y + hh / 2 - up * u * 0.22, u * 0.2, { fill: ink, op: (0.4 + 0.6 * up) * (1 - e * 2) }); }
  if (e > 0.3) lines.forEach(function (ln, j) { m += $.text(ln, Object.assign({}, f, { x: x + u * 0.75, y: capTopY($, f, y + u * 0.475 + (f.size * 1.4 - capSize($, f)) / 2 + j * f.size * 1.4), fill: ink, op: $.clamp((e - 0.3) / 0.5) })); });
  if (t >= tin) $.pop(t, tin);
  if (t >= tM) $.pop(t, tM);
  return M.part("bubble", { at: tin, "in": "pop", origin: right ? "bottom-right" : "bottom-left", dur: 0.4, out: "fade", box: { x: x, y: y, w: w, h: hh } }, m);
}
