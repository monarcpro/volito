function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), n = Math.round(p.count), cx = W / 2, cy = H / 2;
  var s = ground($, M, { light: [0.5, 0.5], depth: "none" });
  var cols = [c.accent, c.accent2, "#7C5CFF", "#22C55E", "#F59E0B", "#EC4899", "#06B6D4"], letters = "AKPTLMSJRNDEHCBVGOYW";
  // A loose ellipse with a hole in the middle for the figure: rings of points, jittered.
  var pts = [], rx = A.w * 0.47, ry = A.h * 0.45, hole = A.wide ? 0.46 : 0.4;
  for (var i = 0; i < n; i++) { var u = (i + 0.5) / n, rr = hole + (1 - hole) * Math.sqrt(u) * (0.9 + 0.1 * $.hash(i * 3.3)), a = i * 2.39996 + $.hash(i * 1.7) * 0.5; pts.push({ x: cx + Math.cos(a) * rx * rr, y: cy + Math.sin(a) * ry * rr, r: Math.min(66 * k, 0.5 * Math.sqrt((Math.PI * rx * ry * (1 - hole * hole)) / n)) * (0.6 + 0.4 * $.hash(i * 5.1)), at: tin + 0.3 + 1.6 * (i / n) }); }
  // Pushed apart until no two touch: a few passes are enough.
  for (var pass = 0; pass < 8; pass++) for (var a1 = 0; a1 < n; a1++) for (var b1 = a1 + 1; b1 < n; b1++) { var ddx = pts[b1].x - pts[a1].x, ddy = pts[b1].y - pts[a1].y, dd = Math.hypot(ddx, ddy) || 1, need = pts[a1].r + pts[b1].r + 8 * k; if (dd < need) { var push = (need - dd) / 2; pts[a1].x -= (ddx / dd) * push; pts[a1].y -= (ddy / dd) * push; pts[b1].x += (ddx / dd) * push; pts[b1].y += (ddy / dd) * push; } }
  var links = "", cloud = "";
  if (p.links) for (var j = 0; j < n; j++) { var best = -1, bd = 1e9; for (var q = 0; q < n; q++) if (q !== j) { var d = Math.hypot(pts[q].x - pts[j].x, pts[q].y - pts[j].y); if (d < bd && q < j) { bd = d; best = q; } } if (best >= 0) { var lp = $.E.out3($.seg(t, pts[j].at + 0.2, pts[j].at + 0.6)); if (lp > 0) links += $.line(pts[best].x, pts[best].y, pts[j].x, pts[j].y, { p: lp, stroke: $.rgba(c.fg, 0.16), sw: 1.5 * k }); } }
  pts.forEach(function (o, i) {
    var e = $.clamp($.spring(t - o.at, 2.4, 6.5), 0, 1.15); if (e <= 0) return;
    var fl = Math.sin(t * 0.8 + i) * 4 * k, col = cols[i % cols.length], ch = letters[(i * 7) % letters.length] + letters[(i * 11 + 3) % letters.length];
    cloud += '<g transform="translate(0 ' + $.fx(fl) + ") " + $.tf({ s: e, ox: o.x, oy: o.y }) + '">' + $.circle(o.x, o.y, o.r, { fill: col, stroke: c.bg, sw: 4 * k }) + textMid($, ch, { size: o.r * 0.72, weight: 700, x: o.x, cy: o.y, anchor: "middle", fill: $.on(col) }) + "</g>";
  });
  s += M.part("links", { "in": "none", out: "none", vary: false }, links) + M.part("cloud", { "in": "none", out: "none", vary: false }, cloud);
  var vf = Object.assign({}, $.font("display"), { ls: -0.04 }), txt = $.counter(t, tin + 0.4, tin + 2.2, p.value, {}) + String(p.suffix || "");
  var vfit = fitFont($, Math.round(p.value).toLocaleString("en-US") + String(p.suffix || ""), "display", 190 * k, rx * hole * 1.7, { ls: -0.04 }), lf = Object.assign({}, $.font("text"), { size: 34 * k, weight: 600 });
  var lines = $.wrap(String(p.label || ""), rx * hole * 1.7, lf).slice(0, 2), g = 26 * k, total = capSize($, vfit) + g + lines.length * lf.size * 1.3, y0 = cy - total / 2;
  void vf;
  s += M.part("proof", { at: tin + 0.3, "in": "fade", dur: 0.5, out: "none", box: { x: cx - rx * hole, y: y0, w: rx * hole * 2, h: total } }, $.text(txt, Object.assign({}, vfit, { x: cx, y: capTopY($, vfit, y0), anchor: "middle", fill: c.fg })) + $.text(lines.join("\n"), Object.assign({}, lf, { x: cx, y: capTopY($, lf, y0 + capSize($, vfit) + g), lh: 1.3, anchor: "middle", fill: c.mute })));
  return s;
}
