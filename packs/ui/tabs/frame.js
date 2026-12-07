function listOf(v, n) { return (v || []).slice(0, n || 8).map(function (r) { return String(r && typeof r === "object" ? r[Object.keys(r)[0]] : r == null ? "" : r); }).filter(function (s) { return s.trim().length > 0; }); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), A = safeArea($);
  var tin = $.beat("in", 0.15), labels = listOf(p.labels, 5), n = labels.length;
  var u = unit($, 0.05), f = { size: u * 0.62, weight: 600 }, padX = u * 0.9, h = u * 1.7, pad = u * 0.22;
  var ws = labels.map(function (l) { return $.measure(l, { size: f.size, weight: 700 }) + padX * 2; }), total = ws.reduce(function (a, b) { return a + b; }, 0) + pad * 2;
  var sc = Math.min(1, (A.w * 0.94) / total), x0 = W / 2 - total / 2, y = H / 2 - h / 2 - pad;
  var xs = [], acc = x0 + pad; ws.forEach(function (w) { xs.push(acc); acc += w; });
  var order = String(p.visits || "1").split(/[^0-9]+/).filter(Boolean).map(function (v) { return Math.max(0, Math.min(n - 1, Number(v) - 1)); });
  if (!order.length) order = [0];
  // Between stops the pill's leading edge runs ahead and its trailing edge catches up: it stretches as it travels.
  var each = 0.85, i = Math.max(0, Math.min(order.length - 1, Math.floor((t - tin - 0.7) / each) + 1)), from = order[Math.max(0, i - 1)], to = order[i], u0 = i === 0 ? 1 : $.clamp((t - tin - 0.7 - (i - 1) * each) / 0.42);
  var lead = $.E.out3(u0), trail = $.E.inOut3(u0), right = xs[to] > xs[from];
  var a0 = xs[from], a1 = xs[from] + ws[from], b0 = xs[to], b1 = xs[to] + ws[to];
  var left = $.lerp(a0, b0, right ? trail : lead), rightX = $.lerp(a1, b1, right ? lead : trail);
  var bar = uiBox($, x0, y, total, h + pad * 2, (h + pad * 2) / 2, c.surface, "lg");
  if (p.shape === "underline") bar += $.rect(left + padX * 0.5, y + pad + h - u * 0.14, Math.max(4, rightX - left - padX), u * 0.14, { r: u * 0.07, fill: c.accent });
  else bar += $.rect(left, y + pad, Math.max(4, rightX - left), h, { r: h / 2, fill: c.accent });
  labels.forEach(function (l, j) {
    var mid = xs[j] + ws[j] / 2, on = Math.max(0, 1 - Math.abs((left + rightX) / 2 - mid) / (ws[j] * 0.6));
    bar += textMid($, l, { size: f.size, weight: on > 0.5 ? 700 : 550, x: mid, cy: H / 2, anchor: "middle", fill: p.shape === "underline" ? (on > 0.5 ? readable($, c.accent, c.surface, 4.5) : c.mute) : on > 0.5 ? $.on(c.accent) : c.mute });
  });
  for (var j = 1; j < order.length; j++) if (t >= tin + 0.7 + (j - 1) * each) $.enter(t, tin + 0.7 + (j - 1) * each, { dx: 120 });
  return M.part("tabs", { at: tin, "in": "pop", dur: 0.45, out: "fade", box: { x: x0, y: y, w: total, h: h + pad * 2 } }, posed(bar, W / 2, H / 2, sc, 0, 0, 1));
}
