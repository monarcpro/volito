function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), nodes = listOf(p.nodes, 8), n = nodes.length;
  var txt = String(p.headline || "").trim(), lay = txt ? setHeadline($, txt, { x: W / 2, y: A.y, maxW: A.w * 0.9, size: 76 * k, lines: 2 }) : null, th = lay ? lay.h + 30 * k : 0;
  var cx = W / 2, cy = A.y + th + (A.h - th) / 2, s = ground($, M, { light: [0.5, cy / H], depth: "rings" });
  if (lay) s += drawHeadline($, M, "headline", lay, tin + 0.1, {});
  var f = Object.assign({}, $.font("text"), { size: 38 * k, weight: 650 }), icons = ["msg", "sparkle", "mic", "image", "waves", "upload", "bolt", "layers"];
  var maxLabel = Math.max.apply(null, nodes.map(function (l) { return $.measure(l, f); })), ch = f.size * 2.3, cw = maxLabel + ch + f.size * 1.3;
  var rx = Math.min((A.w - cw) / 2, A.wide ? A.w * 0.36 : A.w * 0.34), ry = Math.min((A.h - th - ch) / 2, A.wide ? A.h * 0.36 : A.h * 0.38), hubR = Math.min(rx, ry) * 0.36;
  var lines = "", chips = "", ink = readable($, c.accent, c.bg, 3);
  nodes.forEach(function (label, i) {
    var a = -Math.PI / 2 + (i / n) * Math.PI * 2 + (n % 2 ? 0 : Math.PI / n), nx = cx + Math.cos(a) * rx, ny = cy + Math.sin(a) * ry, at = tin + 0.7 + i * 0.22;
    var d = Math.hypot(nx - cx, ny - cy), x1 = cx + ((nx - cx) / d) * hubR * 1.15, y1 = cy + ((ny - cy) / d) * hubR * 1.15, lp = $.E.out3($.seg(t, at, at + 0.45));
    if (lp > 0) lines += $.line(x1, y1, nx, ny, { p: lp, stroke: $.rgba(c.accent, 0.7), sw: 2.5 * k }) + $.circle(x1 + (nx - x1) * lp, y1 + (ny - y1) * lp, 6 * k, { fill: ink });
    var w = $.measure(label, f) + ch + f.size * 1.3, x = nx - w / 2, y = ny - ch / 2, lit = $.seg(t, at + 0.35, at + 0.6);
    var m = $.rect(x, y, w, ch, { r: ch / 2, fill: c.surface, stroke: lit > 0.5 ? c.accent : c.line, sw: (1.5 + lit) * k, shadow: "md" }) + $.circle(x + ch / 2, ny, ch * 0.36, { fill: $.rgba(c.accent, 0.16) }) + $.icon(icons[i % 8], x + ch / 2 - ch * 0.19, ny - ch * 0.19, ch * 0.38, { color: readable($, c.accent, c.surface, 3), sw: 2.2 }) + textMid($, label, Object.assign({}, f, { x: x + ch + f.size * 0.2, cy: ny, fill: c.fg }));
    chips += M.part("nodes", { at: at + 0.3, "in": "pop", dur: 0.45, out: "none", box: { x: x, y: y, w: w, h: ch } }, m);
  });
  s += M.part("lines", { "in": "none", out: "none", vary: false }, lines) + chips;
  var hf = fitFont($, String(p.hub || ""), "text", 30 * k, hubR * 3, { weight: 700 });
  s += M.part("hub", { at: tin + 0.2, "in": "pop", dur: 0.55, out: "none", box: { x: cx - hubR, y: cy - hubR, w: hubR * 2, h: hubR * 2 } }, $.circle(cx, cy, hubR * 1.5, { fill: $.rgba(c.accent, 0.12) }) + $.circle(cx, cy, hubR, { fill: c.surface, stroke: c.accent, sw: 3 * k, shadow: "lg" }) + logoMark($, "logo", p.hub, cx, cy, hubR * 1.05, { shadow: null }));
  if (p.hub && !A.tall) s += M.text("hub", Object.assign({ at: tin + 0.5, "in": "fade", dur: 0.5, out: "none" }, hf, { x: cx, y: capTopY($, hf, cy + hubR * 1.5 + 12 * k), anchor: "middle", fill: c.mute }), String(p.hub));
  return s;
}
