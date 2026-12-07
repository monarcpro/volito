function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), sats = listOf(p.satellites, 8), n = sats.length, cx = W / 2, cy = H / 2;
  var s = ground($, M, { light: [0.5, 0.5], depth: "none" });
  var R = Math.min(A.w, A.h) * 0.46, f = Object.assign({}, $.font("text"), { size: 34 * k, weight: 700 }), ch = f.size * 2.1;
  // The angle each satellite has turned: at speed, then eased to a stop so they land evenly spaced.
  var tL = Math.max(tin + 1, $.beat("lock", p.lockAt)), run = function (tt) { var d = Math.max(0, tt - tin); return d < tL - tin ? d : (tL - tin) + (1 - Math.exp(-(d - (tL - tin)) * 2.2)) / 2.2; };
  var back = "", front = "";
  var orbit = function (tilt, rxk, ryk) { return '<ellipse cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" rx="' + $.fx(R * rxk) + '" ry="' + $.fx(R * ryk) + '" fill="none" stroke="' + $.rgba(c.fg, 0.2) + '" stroke-width="' + $.fx(1.5 * k) + '" transform="rotate(' + tilt + " " + $.fx(cx) + " " + $.fx(cy) + ')"/>'; };
  var rings = orbit(-16, A.wide ? 1.25 : 0.92, 0.5) + orbit(20, A.wide ? 0.82 : 0.66, 0.34);
  sats.forEach(function (label, i) {
    var outer = i % 2 === 0, tilt = ((outer ? -16 : 20) * Math.PI) / 180, rx = R * (outer ? (A.wide ? 1.25 : 0.92) : (A.wide ? 0.82 : 0.66)), ry = R * (outer ? 0.5 : 0.34);
    var a = (i / n) * Math.PI * 2 + run(t) * (outer ? 0.62 : -0.86), ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
    var x = cx + ex * Math.cos(tilt) - ey * Math.sin(tilt), y = cy + ex * Math.sin(tilt) + ey * Math.cos(tilt), depth = Math.sin(a), sc = 0.82 + 0.18 * (depth + 1) / 2;
    var w = $.measure(label, f) + f.size * 1.7, m = $.rect(x - w / 2, y - ch / 2, w, ch, { r: ch / 2, fill: c.surface, stroke: depth > 0 ? c.accent : c.line, sw: 1.5 * k, shadow: "md" }) + textMid($, label, Object.assign({}, f, { x: x, cy: y, anchor: "middle", fill: c.fg }));
    var g = '<g opacity="' + $.fx((0.6 + 0.4 * (depth + 1) / 2) * $.fadeIn(t, tin + 0.4 + i * 0.08, 0.4)) + '" transform="' + $.tf({ s: sc, ox: x, oy: y }) + '">' + m + "</g>";
    if (depth < 0) back += g; else front += g;
  });
  var NR = R * 0.3, hub = $.circle(cx, cy, NR * 1.5, { fill: $.rgba(c.accent, 0.14) }) + $.circle(cx, cy, NR, { fill: c.surface, stroke: c.accent, sw: 3 * k, shadow: "lg" }) + logoMark($, "logo", p.label, cx, cy, NR * 1.05, { shadow: null });
  s += M.part("orbits", { at: tin + 0.2, "in": "fade", dur: 0.7, out: "none", vary: false }, rings + back);
  s += M.part("center", { at: tin, "in": "pop", dur: 0.6, out: "none", box: { x: cx - NR, y: cy - NR, w: NR * 2, h: NR * 2 } }, hub);
  s += M.part("orbits", { at: tin + 0.2, "in": "fade", dur: 0.7, out: "none", vary: false }, front);
  if (t >= tL) $.pop(t, tL + 0.8);
  return s;
}
