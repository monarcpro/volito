function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), items = listOf(p.items, 16), n = items.length, cx = W / 2, cy = H / 2;
  var s = ground($, M, { light: [0.5, 0.5], tone: c.red, strength: 0.5 + 0.5 * $.seg(t, tin, tin + 3), depth: "none" });
  var f = Object.assign({}, $.font("text"), { size: 36 * k, weight: 650 }), ch = f.size * 2.2, icons = ["mail", "clock", "alert", "msg", "dollar", "chat", "database", "bell", "send", "upload", "wrench", "phone"];
  // They arrive faster and faster: each gap shorter than the last.
  var line = String(p.line || ""), tLine = tin + 3.3, span = 2.6, crowd = "";
  var calm = line ? $.E.inOut3($.seg(t, tLine, tLine + 0.7)) : 0;
  for (var i = 0; i < n; i++) {
    var at = tin + 0.35 + span * (1 - Math.pow(1 - i / n, 1.9)), a = i * 2.39996 + 0.5, ring = 0.44 + 0.32 * ((i * 7) % 5) / 4;
    var rx = (A.w / 2) * ring * (A.wide ? 1 : 0.78), ry = (A.h / 2) * ring * (A.wide ? 0.92 : 1), tx = cx + Math.cos(a) * rx, ty = cy + Math.sin(a) * ry;
    var e = $.clamp($.spring(t - at, 2 * p.intensity + 0.6, 6), 0, 1.1); if (e <= 0) continue;
    var fromX = cx + Math.cos(a) * Math.max(W, H) * 0.9, fromY = cy + Math.sin(a) * Math.max(W, H) * 0.9, shake = Math.sin(t * (9 + i) + i) * 3 * k * p.intensity * (1 - calm);
    // Drawn at its resting place; the flight in (and out again) is the group's own move.
    var x = tx, y = ty, mx = (fromX - tx) * (1 - e) + shake + (tx - cx) * calm * 1.6, my = (fromY - ty) * (1 - e) + (ty - cy) * calm * 1.6, w = $.measure(items[i], f) + ch + f.size * 1.1, urgent = i % 3 === 0;
    var m = $.rect(x - w / 2, y - ch / 2, w, ch, { r: ch * 0.3, fill: c.surface, stroke: urgent ? c.red : c.line, sw: 1.5 * k, shadow: "md" }) + $.circle(x - w / 2 + ch / 2, y, ch * 0.32, { fill: urgent ? c.red : $.rgba(c.fg, 0.14) }) + $.icon(icons[i % 12], x - w / 2 + ch / 2 - ch * 0.17, y - ch * 0.17, ch * 0.34, { color: urgent ? "#FFFFFF" : c.fg, sw: 2.2 }) + textMid($, items[i], Object.assign({}, f, { x: x - w / 2 + ch + f.size * 0.1, cy: y, fill: c.fg }));
    crowd += '<g opacity="' + $.fx(Math.min(1, e * 2) * (1 - calm)) + '" transform="translate(' + $.fx(mx) + " " + $.fx(my) + ") rotate(" + $.fx(((i * 37) % 13) - 6) + " " + $.fx(x) + " " + $.fx(y) + ')">' + m + "</g>";
    if (t >= at && t < at + 0.1) $.pop(t, at);
  }
  s += M.part("crowd", { "in": "none", out: "none", vary: false }, crowd);
  var R = Math.min(A.w, A.h) * 0.12, cf = fitFont($, $.case(p.center), "display", 64 * k, R * 1.6, { ls: -0.02 }), squeeze = 1 - 0.06 * $.seg(t, tin + 1, tin + 3) * (1 - calm);
  s += M.part("center", { at: tin, "in": "pop", dur: 0.5, out: "none", box: { x: cx - R, y: cy - R, w: R * 2, h: R * 2 } }, '<g opacity="' + $.fx(1 - calm) + '" transform="' + $.tf({ s: squeeze, ox: cx, oy: cy }) + '">' + $.circle(cx, cy, R, { fill: c.fg, shadow: "lg" }) + $.text($.case(p.center), Object.assign({}, cf, { x: cx, y: midY($, cf, cy), anchor: "middle", fill: c.bg })) + "</g>");
  if (line) { var lay = setHeadline($, line, { x: cx, y: 0, maxW: A.w * 0.86, size: 96 * k, lines: 3 }); lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += cy - lay.h / 2; }); }); s += drawHeadline($, M, "line", lay, tLine + 0.35, {}); }
  return s;
}
function sound($) { var tin = $.beat("in", 0.2), cues = [{ at: tin + 0.3, kind: "riser", dur: 2.8, level: 0.8 }]; for (var i = 0; i < 12; i++) cues.push({ at: tin + 0.35 + 2.6 * (1 - Math.pow(1 - i / 12, 1.9)), kind: i % 3 ? "pop" : "ding", note: ["E5", "G5", "A5"][i % 3], level: 0.5, pan: i % 2 ? 0.5 : -0.5 }); if ($.data.line) cues.push({ at: tin + 3.3, kind: "sub", level: 0.8 }, { at: tin + 3.5, kind: "swell", dur: 0.9 }); return { cues: cues }; }
