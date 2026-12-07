function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), caps = listOf(p.captions, 5), n = caps.length;
  var s = ground($, M, { light: [0.5, 0.46], depth: "beams" });
  var cf = Object.assign({}, $.font("mono"), { size: 30 * k, weight: 700, ls: 0.1 }), capH = cf.size * 3.2;
  var ph = A.h - capH, ps = phoneSize(ph), cy = A.y + ph / 2, gap = ps.w * (A.wide ? 1.16 : 1.08), kinds = ["home", "stats", "list", "player", "profile"];
  // The rail's place, in screens: each advance is a throw that lands with a long soft tail.
  var each = p.hold + 0.6, pos = 0;
  for (var i = 1; i < n; i++) { var ts = tin + 0.6 + (i - 1) * each + p.hold, u = $.seg(t, ts, ts + 0.6); pos += 1 - Math.pow(1 - u, 4); if (t >= ts) $.enter(t, ts, { dx: gap }); }
  var rail = "", order = [];
  for (var j = 0; j < n; j++) order.push(j);
  order.sort(function (a, b) { return Math.abs(b - pos) - Math.abs(a - pos); });
  order.forEach(function (j) {
    var off = j - pos, near = Math.max(0, 1 - Math.abs(off)), sc = 0.76 + 0.24 * near, x = W / 2 + off * gap - ps.w / 2;
    if (x > W + ps.w || x + ps.w < -ps.w) return;
    var m = phone($, x, cy - ph / 2, ps.w, appScreen($, kinds[j % 5], { t: t, from: tin + 0.6 + j * each, tint: j % 2 ? c.accent2 : c.accent })) + $.rect(x, cy - ph / 2, ps.w, ps.h, { r: ps.w * 0.15, fill: $.rgba("#000000", 0.42 * (1 - near)) });
    rail += '<g transform="' + $.tf({ s: sc, ox: x + ps.w / 2, oy: cy }) + '">' + m + "</g>";
  });
  s += M.part("rail", { at: tin, "in": "rise", distance: 80, dur: 0.8, ease: "expo", out: "none", box: { x: W / 2 - ps.w / 2, y: cy - ph / 2, w: ps.w, h: ph } }, rail);
  // The caption: the old one leaves upward as the new one comes up, in a fixed window.
  var idx = Math.min(n - 1, Math.round(pos)), fr = pos - Math.floor(pos), cyc = A.y + A.h - capH * 0.32, lo = Math.floor(pos), cap = "";
  for (var q = 0; q < 2; q++) { var ci = lo + q; if (ci >= n) continue; var label = (ci + 1) + " / " + n + "   " + String(caps[ci]).toUpperCase(), e = q === 0 ? 1 - fr : fr; if (e > 0.02) cap += '<g opacity="' + $.fx(e) + '" transform="translate(0 ' + $.fx((q === 0 ? -fr : 1 - fr) * cf.size * 1.2) + ')">' + $.text(label, Object.assign({}, fitFont($, label, "mono", cf.size, A.w * 0.8, { weight: 700, ls: 0.1 }), { x: W / 2, y: midY($, cf, cyc), anchor: "middle", fill: c.fg })) + "</g>"; }
  void idx;
  s += M.part("caption", { at: tin + 0.4, "in": "fade", dur: 0.4, out: "none", box: { x: A.x, y: cyc - cf.size, w: A.w, h: cf.size * 2 } }, cap);
  return s;
}
