function listOf(v, n) { return (v || []).slice(0, n || 8).map(function (r) { return String(r && typeof r === "object" ? r[Object.keys(r)[0]] : r == null ? "" : r); }).filter(function (s) { return s.trim().length > 0; }); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), A = safeArea($);
  var tin = $.beat("in", 0.15), tOut = $.beat("out", -0.4), rows = listOf(p.rows, 4), u = unit($, 0.05);
  var w = Math.min(W, Math.max(u * 12, A.wide ? u * 13 : W)), pad = u * 0.9, rowH = u * 1.7, tf = { size: u * 0.76, weight: 750 }, rf = { size: u * 0.56, weight: 550 };
  var h = u * 0.9 + u * 1.5 + rows.length * rowH + u * 0.6 + u * 1.5 + pad + (A.tall ? H * 0.04 : 0), x = W / 2 - w / 2, rest = H - h;
  // A real spring: fast up, past the rest by a few percent, back. Out: it drops away accelerating.
  var sp = $.spring(t - tin, 2.2, 6.2), down = $.E.in3($.seg(t, tOut, tOut + 0.35)), y = rest + (1 - sp) * (h + 40 * k) + down * (h + 40 * k);
  var s = M.part("scrim", { "in": "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: "#000000", op: 0.42 * $.clamp(sp) * (1 - down) }));
  var r = u * 1.0, m = '<path d="M' + n2(x) + " " + n2(y + r) + "a" + n2(r) + " " + n2(r) + " 0 0 1 " + n2(r) + " " + n2(-r) + "h" + n2(w - 2 * r) + "a" + n2(r) + " " + n2(r) + " 0 0 1 " + n2(r) + " " + n2(r) + "v" + n2(h + 80 * k) + "h" + n2(-w) + 'Z" fill="' + c.surface + '"/>';
  m += $.rect(W / 2 - u * 0.9, y + u * 0.36, u * 1.8, u * 0.16, { r: u * 0.08, fill: $.rgba(c.fg, 0.24) });
  m += $.text(String(p.title || ""), Object.assign({}, tf, { x: x + pad, y: capTopY($, tf, y + u * 1.15), fill: c.fg }));
  var icons = ["link", "send", "download", "share"], yy = y + u * 2.4;
  rows.forEach(function (label, i) {
    var e = $.E.out3($.seg(t, tin + 0.25 + i * 0.07, tin + 0.6 + i * 0.07)), cy = yy + i * rowH + rowH / 2;
    m += '<g opacity="' + n2(e) + '" transform="translate(0 ' + n2((1 - e) * u * 0.5) + ')">' + $.circle(x + pad + u * 0.52, cy, u * 0.52, { fill: $.rgba(c.accent, 0.15) }) + $.icon(icons[i % 4], x + pad + u * 0.52 - u * 0.27, cy - u * 0.27, u * 0.54, { color: readable($, c.accent, c.surface, 3), sw: 2.2 }) + textMid($, label, Object.assign({}, rf, { x: x + pad + u * 1.45, cy: cy, fill: c.fg })) + "</g>";
    if (i < rows.length - 1) m += $.line(x + pad + u * 1.45, yy + (i + 1) * rowH, x + w - pad, yy + (i + 1) * rowH, { stroke: c.line, sw: 1.5 * k });
  });
  var by = yy + rows.length * rowH + u * 0.6, bh = u * 1.5, af = { size: u * 0.58, weight: 700 };
  m += $.rect(x + pad, by, w - pad * 2, bh, { r: bh / 2, fill: c.accent }) + textMid($, String(p.action || ""), Object.assign({}, af, { x: W / 2, cy: by + bh / 2, anchor: "middle", fill: $.on(c.accent) }));
  if (t >= tin) $.pop(t, tin);
  return s + M.part("sheet", { "in": "none", out: "none", box: { x: x, y: rest, w: w, h: h } }, m);
}
