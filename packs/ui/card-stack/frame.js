function listOf(v, n) { return (v || []).slice(0, n || 8).map(function (r) { return String(r && typeof r === "object" ? r[Object.keys(r)[0]] : r == null ? "" : r); }).filter(function (s) { return s.trim().length > 0; }); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), A = safeArea($);
  var tin = $.beat("in", 0.15), cards = listOf(p.cards, 5), n = cards.length, u = unit($, 0.05);
  var w = Math.min(A.w * 0.84, u * 10.5), h = u * 2.2, step = h * 0.88, total = h + (n - 1) * step, y0 = H / 2 - total / 2, f = { size: u * 0.62, weight: 650 }, nf = Object.assign({}, $.font("mono"), { size: u * 0.46, weight: 700 });
  var s = "";
  cards.forEach(function (label, i) {
    var at = tin + i * p.gap, e = p.ease === "smooth" ? $.E.inOut3($.seg(t, at, at + 0.6)) : p.ease === "snappy" ? $.E.out5($.seg(t, at, at + 0.35)) : $.clamp($.spring(t - at, 2.2, 6.2), 0, 1.12);
    if (e <= 0) return;
    var top = i === n - 1, x = W / 2 - w / 2 + (i - (n - 1) / 2) * u * 0.34, y = y0 + i * step, rot = (i - (n - 1) / 2) * 1.6;
    var fill = top ? c.accent : c.surface, ink = top ? $.on(c.accent) : c.fg;
    var m = $.rect(x, y, w, h, { r: Math.min(u * 0.6, Math.max(10 * k, $.style.radius)), fill: fill, stroke: top ? c.accent : c.line, sw: 1.5 * k, shadow: "lg" });
    m += $.circle(x + u * 1.25, y + h / 2, u * 0.56, { fill: top ? $.rgba(ink, 0.2) : $.rgba(c.accent, 0.16) }) + textMid($, String(i + 1), Object.assign({}, nf, { x: x + u * 1.25, cy: y + h / 2, anchor: "middle", fill: top ? ink : readable($, c.accent, c.surface, 3) }));
    m += textMid($, $.wrap(label, w - u * 3.2, f)[0] || "", Object.assign({}, f, { x: x + u * 2.2, cy: y + h / 2, fill: ink }));
    s += '<g opacity="' + n2(Math.min(1, e * 2.5)) + '" transform="translate(0 ' + n2((1 - e) * u * 2.2) + ") rotate(" + n2(rot * Math.min(1, e)) + " " + n2(W / 2) + " " + n2(y + h / 2) + ')">' + m + "</g>";
    if (t >= at) $.pop(t, at);
  });
  return M.part("stack", { "in": "none", out: "fade", box: { x: W / 2 - w / 2, y: y0, w: w, h: total } }, s);
}
