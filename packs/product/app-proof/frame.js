function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function cardBox($, x, y, w, h) { return $.rect(x, y, w, h, { r: Math.min(26 * $.k, $.style.radius), fill: $.c.surface, stroke: $.c.line, sw: 1.5 * $.k, shadow: "lg" }); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), feats = listOf(p.features, 3);
  var s = ground($, M, { light: [0.5, 0.4], depth: "arcs" });
  var bf = fitFont($, $.case(p.brand), "display", 150 * k, A.w * 0.9, { ls: -0.04 }), pf = fitFont($, String(p.proof || ""), "text", 38 * k, A.w * 0.9, { weight: 600 }), ff = Object.assign({}, $.font("text"), { size: 34 * k, weight: 600 }), cf = Object.assign({}, $.font("text"), { size: 38 * k, weight: 700 });
  var st = 60 * k, sg = 12 * k, ic = 112 * k, col = A.w < 1000 * k, fw = col ? A.w * 0.8 : Math.min(400 * k, (A.w * 0.94) / Math.max(1, feats.length)), fh = col ? ic + 22 * k : ic + 30 * k + ff.size * 1.3;
  var fH = feats.length ? (col ? feats.length * fh : fh) : 0, cta = String(p.cta || ""), bh = 104 * k;
  var total = capSize($, bf) + 44 * k + st + 26 * k + capSize($, pf) + (fH ? 70 * k + fH : 0) + (cta ? 64 * k + bh : 0), y = H / 2 - total / 2;
  s += M.text("brand", Object.assign({ at: tin, "in": "rise", distance: 30, dur: 0.7, out: "none" }, bf, { x: W / 2, y: capTopY($, bf, y), anchor: "middle", fill: c.fg }), $.case(p.brand));
  y += capSize($, bf) + 44 * k;
  // Five stars: an empty row, and a gold one clipped to the score as it sweeps.
  var sw5 = 5 * st + 4 * sg, sx = W / 2 - sw5 / 2, e = $.E.out3($.seg(t, tin + 0.5, tin + 1.3)), stars = function (fill) { var m = ""; for (var i = 0; i < 5; i++) { var cx = sx + i * (st + sg) + st / 2, cy = y + st / 2, d = ""; for (var j = 0; j < 10; j++) { var a = -Math.PI / 2 + (j * Math.PI) / 5, r = j % 2 ? st * 0.22 : st * 0.5; d += (j ? "L" : "M") + $.fx(cx + Math.cos(a) * r) + " " + $.fx(cy + Math.sin(a) * r); } m += '<path d="' + d + 'Z" fill="' + fill + '"/>'; } return m; };
  s += M.part("stars", { at: tin + 0.35, "in": "fade", dur: 0.4, out: "none", box: { x: sx, y: y, w: sw5, h: st } }, stars($.rgba(c.fg, 0.16)) + $.clip(sx, y, sw5 * (Math.max(0, Math.min(5, p.rating)) / 5) * e, st, 0, stars("#F5B524")));
  y += st + 26 * k;
  s += M.text("stars", Object.assign({ at: tin + 0.8, "in": "fade", dur: 0.5, out: "none" }, pf, { x: W / 2, y: capTopY($, pf, y), anchor: "middle", fill: c.mute }), p.rating.toFixed(1) + " · " + String(p.proof || ""));
  y += capSize($, pf);
  if (fH) {
    y += 70 * k;
    var icons = ["msg", "bolt", "upload"], tw = col ? fw : feats.length * fw;
    feats.forEach(function (label, i) {
      var fx = col ? W / 2 - fw / 2 : W / 2 - tw / 2 + i * fw, fy = col ? y + i * fh : y, m;
      if (col) m = $.rect(fx, fy, ic, ic, { r: ic * 0.28, fill: $.rgba(c.accent, 0.16) }) + $.icon(icons[i % 3], fx + ic * 0.27, fy + ic * 0.27, ic * 0.46, { color: readable($, c.accent, c.bg, 3), sw: 2.2 }) + textMid($, label, Object.assign({}, ff, { size: 34 * k, x: fx + ic + 30 * k, cy: fy + ic / 2, fill: c.fg }));
      else m = $.rect(fx + fw / 2 - ic / 2, fy, ic, ic, { r: ic * 0.28, fill: $.rgba(c.accent, 0.16) }) + $.icon(icons[i % 3], fx + fw / 2 - ic * 0.23, fy + ic * 0.27, ic * 0.46, { color: readable($, c.accent, c.bg, 3), sw: 2.2 }) + $.text($.wrap(label, fw - 20 * k, ff)[0] || "", Object.assign({}, ff, { x: fx + fw / 2, y: capTopY($, ff, fy + ic + 30 * k), anchor: "middle", fill: c.fg }));
      s += M.part("features", { at: tin + 1.2 + i * 0.12, "in": "rise", distance: 24, dur: 0.5, out: "none", box: { x: fx, y: fy, w: fw, h: fh } }, m);
    });
    y += fH;
  }
  if (cta) { y += 64 * k; var bw = $.measure(cta, cf) + 140 * k; s += M.part("cta", { at: tin + 1.8, "in": "pop", dur: 0.5, out: "none", box: { x: W / 2 - bw / 2, y: y, w: bw, h: bh } }, $.rect(W / 2 - bw / 2, y, bw, bh, { r: bh / 2, fill: c.accent, shadow: "lg" }) + textMid($, cta, Object.assign({}, cf, { x: W / 2, cy: y + bh / 2, anchor: "middle", fill: $.on(c.accent) }))); }
  return s;
}
