function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function cardBox($, x, y, w, h) { return $.rect(x, y, w, h, { r: Math.min(26 * $.k, $.style.radius), fill: $.c.surface, stroke: $.c.line, sw: 1.5 * $.k, shadow: "lg" }); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), rows = (p.rows || []).slice(0, 5), n = rows.length;
  var s = ground($, M, { light: [0.5, 0.5], depth: "rings" });
  var order = String(p.turnOn || "").split(/[^0-9]+/).filter(Boolean).map(function (v) { return Number(v) - 1; }).filter(function (v) { return v >= 0 && v < n; });
  var cw = Math.min(A.w * 0.92, 940 * k), pad = 48 * k, head = 110 * k, rh = Math.min(128 * k, (A.h * 0.9 - head - pad) / n), ch = head + n * rh + pad * 0.6, x = W / 2 - cw / 2, y = H / 2 - ch / 2;
  var each = 0.85, when = function (j) { return tin + 1.0 + j * each; }, tf = Object.assign({}, $.font("text"), { size: 42 * k, weight: 750 }), lf = Object.assign({}, $.font("text"), { size: 34 * k, weight: 650 }), hf = Object.assign({}, $.font("text"), { size: 26 * k, weight: 500 });
  var m = cardBox($, x, y, cw, ch) + textMid($, String(p.title || ""), Object.assign({}, tf, { x: x + pad, cy: y + head / 2, fill: c.fg })) + $.icon("gear", x + cw - pad - 44 * k, y + head / 2 - 22 * k, 44 * k, { color: c.mute, sw: 2 }) + $.line(x, y + head, x + cw, y + head, { stroke: c.line, sw: 1.5 * k });
  var tw = 104 * k, thh = 58 * k, targets = [];
  rows.forEach(function (r, i) {
    var cy = y + head + i * rh + rh / 2, j = order.indexOf(i), on = j >= 0 ? $.E.inOut3($.seg(t, when(j), when(j) + 0.3)) : 0, hasHint = String(r.hint || "") && rh > 96 * k;
    if (on > 0) m += $.rect(x + 12 * k, cy - rh / 2 + 6 * k, cw - 24 * k, rh - 12 * k, { r: 16 * k, fill: $.rgba(c.accent, 0.08 * on) });
    var ys = hasHint ? stackY($, [lf, hf], 14 * k, cy) : [midY($, lf, cy)];
    m += $.text($.wrap(String(r.label || ""), cw - pad * 3 - tw, lf)[0] || "", Object.assign({}, lf, { x: x + pad, y: ys[0], fill: c.fg }));
    if (hasHint) m += $.text($.wrap(String(r.hint || ""), cw - pad * 3 - tw, hf)[0] || "", Object.assign({}, hf, { x: x + pad, y: ys[1], fill: c.mute }));
    var tx = x + cw - pad - tw, st = j >= 0 ? $.bump(t, when(j) + 0.05, 0.1, 0.22) : 0, kx = tx + thh / 2 + (tw - thh) * on;
    m += $.rect(tx, cy - thh / 2, tw, thh, { r: thh / 2, fill: $.mix($.mix(c.surface, c.fg, 0.2), c.accent, on) }) + '<ellipse cx="' + $.fx(kx) + '" cy="' + $.fx(cy) + '" rx="' + $.fx((thh / 2 - 6 * k) * (1 + 0.3 * st)) + '" ry="' + $.fx(thh / 2 - 6 * k) + '" fill="#FFFFFF"/>';
    if (i < n - 1) m += $.line(x + pad, cy + rh / 2, x + cw - pad, cy + rh / 2, { stroke: c.line, sw: 1.5 * k });
    targets[i] = [tx + tw / 2, cy + 6 * k];
  });
  s += M.part("card", { at: tin, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: { x: x, y: y, w: cw, h: ch } }, m);
  if (order.length) {
    var pos = glideTo($, t, tin + 0.4, when(0) - 0.08, [x + cw * 0.5, y + ch + 130 * k], targets[order[0]], 0.16), which = null;
    for (var q = 1; q < order.length; q++) if (t >= when(q - 1) + 0.2) pos = glideTo($, t, when(q - 1) + 0.25, when(q) - 0.08, targets[order[q - 1]], targets[order[q]], 0.2);
    var end = when(order.length - 1) + 0.5; if (t > end) pos = glideTo($, t, end, end + 0.7, targets[order[order.length - 1]], [x + cw + 110 * k, y + ch * 0.9], 0.12);
    order.forEach(function (_, q2) { if (t >= when(q2) - 0.1 && t < when(q2) + 0.5) which = when(q2); if (t >= when(q2)) $.pop(t, when(q2)); });
    s += M.part("cursor", { at: tin + 0.4, "in": "fade", dur: 0.2, out: "none" }, pointerAt($, t, pos, which));
  }
  return s;
}
