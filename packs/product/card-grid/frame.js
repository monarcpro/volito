function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), items = (p.items || []).slice(0, 9), n = items.length;
  var s = ground($, M, { light: [0.5, 0.3], depth: "grid" }), hd = headTop($, M, p.headline, tin);
  s += hd.m;
  var list = p.layout === "list", cols = list ? 1 : A.wide ? (n <= 4 ? 2 : 3) : n <= 3 ? 1 : 2, rows = Math.ceil(n / cols);
  var top = A.y + hd.h, gap = 22 * k, areaH = A.y + A.h - top, cw = Math.min((A.w - gap * (cols - 1)) / cols, list ? 900 * k : 1e9), ch = Math.min((areaH - gap * (rows - 1)) / rows, list ? 170 * k : cw * (A.tall ? 0.98 : 0.72));
  var gw = cols * cw + (cols - 1) * gap, gh = rows * ch + (rows - 1) * gap, x0 = W / 2 - gw / 2, y0 = top + (areaH - gh) / 2;
  var icons = ["msg", "bolt", "tag", "image", "mic", "upload", "sparkle", "layers", "chart"];
  items.forEach(function (it, i) {
    var col = i % cols, row = Math.floor(i / cols), x = x0 + col * (cw + gap), y = y0 + row * (ch + gap);
    var rk = p.order === "reading" ? i : p.order === "diagonal" ? col + row : p.order === "center" ? Math.hypot(col - (cols - 1) / 2, row - (rows - 1) / 2) * 1.4 : $.hash(i * 3.7 + 1) * n * 0.7;
    var at = tin + 0.35 + rk * p.gap, lit = $.seg(t, at + 0.25, at + 0.5) * (1 - $.seg(t, at + 0.9, at + 1.3)), m;
    if (list) {
      var ic = ch * 0.56, pad = ch * 0.22, tf = Object.assign({}, $.font("text"), { size: Math.max(28 * k, ch * 0.22), weight: 700 }), bf = Object.assign({}, $.font("text"), { size: Math.max(24 * k, ch * 0.17), weight: 500 }), ys = stackY($, [tf, bf], ch * 0.12, y + ch / 2);
      m = $.rect(x, y, cw, ch, { r: Math.min(22 * k, $.style.radius), fill: c.surface, stroke: lit > 0.5 ? c.accent : c.line, sw: (1.5 + lit) * k, shadow: "md" }) + $.rect(x + pad, y + ch / 2 - ic / 2, ic, ic, { r: ic * 0.28, fill: $.rgba(c.accent, 0.16) }) + $.icon(icons[i % 9], x + pad + ic * 0.25, y + ch / 2 - ic * 0.25, ic * 0.5, { color: readable($, c.accent, c.surface, 3), sw: 2.2 });
      m += $.text($.wrap(String(it.title || ""), cw - pad * 3 - ic, tf)[0] || "", Object.assign({}, tf, { x: x + pad * 2 + ic, y: ys[0], fill: c.fg })) + $.text($.wrap(String(it.body || ""), cw - pad * 3 - ic, bf)[0] || "", Object.assign({}, bf, { x: x + pad * 2 + ic, y: ys[1], fill: c.mute }));
    } else m = featureCard($, x, y, cw, ch, { icon: icons[i % 9], title: it.title, body: it.body, lit: lit });
    s += M.part("cards", { at: at, "in": "rise", distance: 36, dur: 0.5, ease: "out", out: "none", box: { x: x, y: y, w: cw, h: ch } }, m);
  });
  return s;
}
