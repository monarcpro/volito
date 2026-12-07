function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), v = videoColors($);
  var tin = $.beat("in", 0.15), rows = (p.readouts || []).slice(0, 6), k2 = k * (A.tall ? 1.15 : 1);
  var f = Object.assign({}, $.font("mono"), { size: 34 * k2, weight: 700, ls: 0.06 }), sh = videoShadow($, f.size), s = "";
  var x0 = A.x, x1 = W - A.x, y0 = A.y, y1 = A.y + A.h, inset = p.brackets ? 36 * k2 : 0;
  if (p.brackets) {
    var L = Math.min(W, H) * 0.07, dp = M.progress("brackets", { at: tin, "in": "fade", dur: 0.7, ease: "out" })["in"];
    var b = function (x, y, dx, dy) { return $.path("M" + $.fx(x) + " " + $.fx(y + dy * L) + "V" + $.fx(y) + "H" + $.fx(x + dx * L), { stroke: v.text, sw: 3.5 * k2, fill: "none", draw: dp }); };
    s += $.g({ extra: sh }, M.part("brackets", { "in": "none", out: "fade", box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } }, b(x0, y0, 1, 1) + b(x1, y0, -1, 1) + b(x0, y1, 1, -1) + b(x1, y1, -1, -1)));
  }
  var title = String(p.title || "").toUpperCase(), row = f.size * 1.75;
  if (title) { var on = Math.floor(Math.max(0, t - tin) * 1.6) % 2 === 0; s += $.g({ extra: sh }, M.part("title", { at: tin + 0.2, "in": "fade", dur: 0.3, out: "fade", box: { x: x0 + inset, y: y0 + inset, w: $.measure(title, f) + 40 * k2, h: row } }, $.circle(x0 + inset + f.size * 0.28, y0 + inset + row / 2, f.size * 0.28, { fill: v.accent, op: on ? 1 : 0.3 }) + $.text(title, Object.assign({}, f, { x: x0 + inset + f.size * 0.95, y: midY($, f, y0 + inset + row / 2), fill: v.text })))); }
  // Readouts sit on a dark plate at the bottom left, so they read on any footage; each value ticks on in its turn.
  var lw = Math.max.apply(null, rows.map(function (r) { return $.measure(String(r.label || "").toUpperCase(), f) + f.size * 0.06 * String(r.label || "").length; })), vw = Math.max.apply(null, rows.map(function (r) { return $.measure(String(r.value || ""), f) + f.size * 0.06 * String(r.value || "").length; }));
  var pad = 22 * k2, pw = lw + vw + f.size * 1.6 + pad * 2, ph = rows.length * row + pad * 1.4, px = x0 + inset, py = y1 - inset - ph;
  var plate = $.rect(px, py, pw, ph, { r: 10 * k2, fill: "rgba(8,10,14,0.9)", stroke: "rgba(255,255,255,0.16)", sw: 1.5 * k2 });
  rows.forEach(function (r, i) {
    var at = tin + 0.5 + i * 0.22, cy = py + pad * 0.7 + i * row + row / 2, hot = i === Math.round(p.emphasize) - 1, val = String(r.value || ""), e = $.seg(t, at, at + 0.4), num = /^(-?\d+(\.\d+)?)(.*)$/.exec(val);
    var shown = num ? (Number(num[1]) * $.E.out3(e)).toFixed((num[1].split(".")[1] || "").length) + num[3] : val.slice(0, Math.round(val.length * e));
    plate += $.text(String(r.label || "").toUpperCase(), Object.assign({}, f, { x: px + pad, y: midY($, f, cy), fill: "rgba(255,255,255,0.62)", op: $.fadeIn(t, at - 0.1, 0.25) })) + $.text(shown, Object.assign({}, f, { x: px + pw - pad, y: midY($, f, cy), anchor: "end", fill: hot ? readable($, c.accent, "#0A0C10", 4.5) : "#FFFFFF", op: e > 0 ? 1 : 0 }));
    if (t >= at) $.bump(t, at);
  });
  s += M.part("readouts", { at: tin + 0.35, "in": "fade", dur: 0.35, out: "fade", box: { x: px, y: py, w: pw, h: ph } }, plate);
  return s;
}
