function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2);
  var s = ground($, M, { light: [0.5, 0.5], depth: "grid" });
  var ww = Math.min(A.w * 0.96, A.h * 0.94 * (A.wide ? 1.6 : 0.95)), wh = Math.min(A.h * 0.94, ww / (A.wide ? 1.6 : 0.95)), wx = W / 2 - ww / 2, wy = H / 2 - wh / 2;
  // The tool keeps its own dark colours: a design tool reads as one in any brand.
  var bg = "#17181D", panel = "#1F2128", line = "rgba(255,255,255,0.09)", ink = "#E7E9EE", mute = "rgba(231,233,238,0.5)", acc = readable($, c.accent, bg, 3.5);
  var bar = Math.max(52 * k, wh * 0.075), tb = Math.max(64 * k, ww * 0.055), side = A.wide ? ww * 0.2 : 0, r = Math.min(20 * k, $.style.radius);
  var f = Object.assign({}, $.font("text"), { size: Math.max(24 * k, bar * 0.42), weight: 600 }), mf = Object.assign({}, $.font("mono"), { size: Math.max(22 * k, bar * 0.36), weight: 700 });
  var m = $.rect(wx, wy, ww, wh, { r: r, fill: bg, stroke: line, sw: 1.5 * k, shadow: "lg" });
  for (var i = 0; i < 3; i++) m += $.circle(wx + bar * 0.6 + i * bar * 0.42, wy + bar / 2, bar * 0.13, { fill: "rgba(255,255,255,0.2)" });
  m += textMid($, String(p.title || ""), Object.assign({}, f, { x: wx + ww / 2, cy: wy + bar / 2, anchor: "middle", fill: mute })) + $.line(wx, wy + bar, wx + ww, wy + bar, { stroke: line, sw: 1.5 * k });
  m += $.rect(wx, wy + bar, tb, wh - bar, { fill: panel }) + $.line(wx + tb, wy + bar, wx + tb, wy + wh, { stroke: line, sw: 1.5 * k });
  ["arrowUp", "wrench", "grid", "image", "search"].forEach(function (ic, j) { var cy = wy + bar + tb * (0.7 + j * 0.95), on = j === 1; if (cy > wy + wh - tb * 0.5) return; if (on) m += $.rect(wx + tb * 0.16, cy - tb * 0.34, tb * 0.68, tb * 0.68, { r: tb * 0.18, fill: acc }); m += $.icon(ic, wx + tb / 2 - tb * 0.2, cy - tb * 0.2, tb * 0.4, { color: on ? $.on(acc) : mute, sw: 2.2 }); });
  if (side) {
    var sx = wx + ww - side; m += $.rect(sx, wy + bar, side, wh - bar, { fill: panel }) + $.line(sx, wy + bar, sx, wy + wh, { stroke: line, sw: 1.5 * k });
    m += $.text("LAYERS", Object.assign({}, mf, { x: sx + side * 0.1, y: capTopY($, mf, wy + bar + side * 0.1), fill: mute, ls: 0.12 }));
    [String(p.label || ""), "Fill / gradient", "Guides"].forEach(function (lb, j) { var ly = wy + bar + side * 0.24 + j * f.size * 2.3; if (j === 0) m += $.rect(sx + side * 0.05, ly - f.size * 0.3, side * 0.9, f.size * 1.9, { r: 8 * k, fill: $.rgba(acc, 0.22) }); m += $.rect(sx + side * 0.1, ly + f.size * 0.2, f.size * 0.9, f.size * 0.9, { r: 4 * k, fill: j === 0 ? acc : "rgba(255,255,255,0.18)" }) + textMid($, $.wrap(lb, side * 0.66, f)[0] || "", Object.assign({}, f, { x: sx + side * 0.1 + f.size * 1.4, cy: ly + f.size * 0.65, fill: j === 0 ? ink : mute })); });
  }
  s += M.part("window", { at: tin, "in": "rise", distance: 60, dur: 0.8, ease: "expo", out: "none", box: { x: wx, y: wy, w: ww, h: wh } }, m);
  // The canvas, and on it a closed shape of five points drawn in turn.
  var cx0 = wx + tb, cw = ww - tb - side, cy0 = wy + bar, chh = wh - bar, ccx = cx0 + cw / 2, ccy = cy0 + chh / 2, R = Math.min(cw, chh) * 0.3;
  var dots = "";
  for (var gx = cx0 + 30 * k; gx < cx0 + cw; gx += 44 * k) for (var gy = cy0 + 30 * k; gy < cy0 + chh; gy += 44 * k) dots += '<circle cx="' + $.fx(gx) + '" cy="' + $.fx(gy) + '" r="' + $.fx(1.6 * k) + '" fill="rgba(255,255,255,0.1)"/>';
  var pts = [[-0.9, 0.35], [-0.35, -0.9], [0.6, -0.75], [1, 0.25], [0.1, 0.95]].map(function (q) { return [ccx + q[0] * R, ccy + q[1] * R]; }), n = pts.length, each = 0.55, t0 = tin + 1.0;
  // Smooth handles: each point's tangent follows its neighbours.
  var tan = pts.map(function (_, i) { var a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; return [(b[0] - a[0]) * 0.22, (b[1] - a[1]) * 0.22]; });
  var draw = "", done = Math.min(n, Math.floor((t - t0) / each) + 1), closeP = $.seg(t, t0 + n * each, t0 + n * each + 0.4);
  if (t >= t0) {
    var d = "M" + $.fx(pts[0][0]) + " " + $.fx(pts[0][1]);
    for (var j2 = 1; j2 < done; j2++) d += "C" + $.fx(pts[j2 - 1][0] + tan[j2 - 1][0]) + " " + $.fx(pts[j2 - 1][1] + tan[j2 - 1][1]) + " " + $.fx(pts[j2][0] - tan[j2][0]) + " " + $.fx(pts[j2][1] - tan[j2][1]) + " " + $.fx(pts[j2][0]) + " " + $.fx(pts[j2][1]);
    if (closeP > 0) d += "C" + $.fx(pts[n - 1][0] + tan[n - 1][0]) + " " + $.fx(pts[n - 1][1] + tan[n - 1][1]) + " " + $.fx(pts[0][0] - tan[0][0]) + " " + $.fx(pts[0][1] - tan[0][1]) + " " + $.fx(pts[0][0]) + " " + $.fx(pts[0][1]) + "Z";
    draw += '<path d="' + d + '" fill="' + (closeP >= 1 ? $.rgba(acc, 0.2 * $.seg(t, t0 + n * each + 0.4, t0 + n * each + 0.8)) : "none") + '" stroke="' + acc + '" stroke-width="' + $.fx(4 * k) + '" stroke-linejoin="round"/>';
    for (var q2 = 0; q2 < done; q2++) {
      var newest = q2 === done - 1 && closeP < 1, pop = $.clamp($.spring(t - t0 - q2 * each, 2.6, 7), 0, 1.2), a2 = 10 * k * pop;
      if (newest) draw += $.line(pts[q2][0] - tan[q2][0], pts[q2][1] - tan[q2][1], pts[q2][0] + tan[q2][0], pts[q2][1] + tan[q2][1], { stroke: ink, sw: 1.5 * k }) + $.circle(pts[q2][0] - tan[q2][0], pts[q2][1] - tan[q2][1], 6 * k, { fill: bg, stroke: ink, sw: 2 * k }) + $.circle(pts[q2][0] + tan[q2][0], pts[q2][1] + tan[q2][1], 6 * k, { fill: bg, stroke: ink, sw: 2 * k });
      draw += $.rect(pts[q2][0] - a2, pts[q2][1] - a2, a2 * 2, a2 * 2, { r: 2 * k, fill: newest ? acc : "#FFFFFF", stroke: acc, sw: 2.5 * k });
      if (t >= t0 + q2 * each) $.pop(t, t0 + q2 * each);
    }
    if (closeP >= 1) { var e = $.E.out3($.seg(t, t0 + n * each + 0.45, t0 + n * each + 0.85)), bx0 = ccx - R * 1.06, by0 = ccy - R * 1.06, bs = R * 2.12; draw += '<g opacity="' + $.fx(e) + '">' + $.rect(bx0, by0, bs, bs, { fill: "none", stroke: acc, sw: 2 * k }) + [[0, 0], [1, 0], [0, 1], [1, 1]].map(function (h2) { return $.rect(bx0 + h2[0] * bs - 7 * k, by0 + h2[1] * bs - 7 * k, 14 * k, 14 * k, { fill: "#FFFFFF", stroke: acc, sw: 2 * k }); }).join("") + $.rect(bx0, by0 - mf.size * 1.9, $.measure(Math.round(bs / k) + " × " + Math.round(bs / k), mf) + 24 * k, mf.size * 1.6, { r: 4 * k, fill: acc }) + $.text(Math.round(bs / k) + " × " + Math.round(bs / k), Object.assign({}, mf, { x: bx0 + 12 * k, y: midY($, mf, by0 - mf.size * 1.1), fill: $.on(acc) })) + "</g>"; }
    // The pen: at the newest point, moving on to the next.
    var cur = Math.min(n - 1, done - 1), nxt = (cur + 1) % n, mv = $.E.inOut3($.clamp(((t - t0) - cur * each - each * 0.35) / (each * 0.65))), pp = closeP > 0 && closeP < 1 ? pts[0] : done >= n ? [pts[n - 1][0] + (pts[0][0] - pts[n - 1][0]) * mv, pts[n - 1][1] + (pts[0][1] - pts[n - 1][1]) * mv] : [pts[cur][0] + (pts[nxt][0] - pts[cur][0]) * mv, pts[cur][1] + (pts[nxt][1] - pts[cur][1]) * mv];
    if (closeP < 1) draw += $.cursor(pp[0], pp[1], { scale: 2.2 * k });
  }
  var tool = String(p.tool || "").toUpperCase();
  if (tool) draw += $.rect(cx0 + 20 * k, cy0 + 20 * k, $.measure(tool, mf) + mf.size * 0.1 * tool.length + 28 * k, mf.size * 1.9, { r: 6 * k, fill: "rgba(255,255,255,0.08)" }) + $.text(tool, Object.assign({}, mf, { x: cx0 + 34 * k, y: midY($, mf, cy0 + 20 * k + mf.size * 0.95), fill: mute, ls: 0.1 }));
  s += M.part("drawing", { at: tin + 0.5, "in": "fade", dur: 0.4, out: "none", vary: false, box: { x: cx0, y: cy0, w: cw, h: chh } }, $.clip(cx0, cy0, cw, chh, 0, dots + draw));
  return s;
}
