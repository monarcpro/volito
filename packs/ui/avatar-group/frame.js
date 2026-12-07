function listOf(v, n) { return (v || []).slice(0, n || 8).map(function (r) { return String(r && typeof r === "object" ? r[Object.keys(r)[0]] : r == null ? "" : r); }).filter(function (s) { return s.trim().length > 0; }); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t);
  var tin = $.beat("in", 0.15), names = listOf(p.names, 7), n = names.length + (p.more > 0 ? 1 : 0);
  var r = unit($, 0.075), step = r * 1.42, total = step * (n - 1) + r * 2, x0 = W / 2 - total / 2 + r, cy = H / 2;
  // The pointer crosses the row once, left to right, and leaves.
  var t0 = tin + 0.9, t1 = t0 + 2.1, u = $.E.inOut2($.seg(t, t0, t1)), px = x0 - step + (total + step) * u, on = t > t0 - 0.2 && t < t1 + 0.1;
  var cols = [c.accent, c.accent2, "#7C5CFF", "#22C55E", "#F59E0B", "#EC4899", "#06B6D4"], s = "", best = -1, bestD = 1e9;
  for (var i = 0; i < n; i++) {
    var cx = x0 + i * step, d = Math.abs(px - cx), near = on ? Math.max(0, 1 - d / (step * 1.9)) : 0, lift = $.E.out3(near);
    if (i < names.length && d < bestD) { bestD = d; best = i; }
    var appear = $.clamp($.spring(t - tin - i * 0.07, 2.4, 7), 0, 1.15), last = i >= names.length;
    var m = $.circle(cx, cy, r, { fill: c.surface }) + (last
      ? $.circle(cx, cy, r * 0.88, { fill: $.mix(c.surface, c.fg, 0.14) }) + textMid($, "+" + Math.round(p.more), { size: r * 0.62, weight: 700, x: cx, cy: cy, anchor: "middle", fill: c.fg })
      : $.circle(cx, cy, r * 0.88, { fill: cols[i % cols.length] }) + textMid($, initials(names[i]), { size: r * 0.66, weight: 700, x: cx, cy: cy, anchor: "middle", fill: $.on(cols[i % cols.length]) }));
    s += posed(m, cx, cy, appear * (1 + 0.14 * lift), 0, -r * 0.5 * lift, Math.min(1, appear * 2));
    if (t >= tin + i * 0.07) $.pop(t, tin + i * 0.07);
  }
  var out = M.part("avatars", { "in": "none", out: "fade", box: { x: x0 - r, y: cy - r, w: total, h: r * 2 } }, s);
  if (on && best >= 0 && bestD < step * 0.62) {
    var f = { size: unit($, 0.032), weight: 600 }, tw = $.measure(names[best], f) + f.size * 1.5, th = f.size * 2.1, tx = x0 + best * step, ty = cy - r * 1.75 - th;
    out += M.part("tip", { "in": "none", out: "fade" }, $.rect(tx - tw / 2, ty, tw, th, { r: th / 2, fill: c.fg, shadow: "md" }) + textMid($, names[best], Object.assign({}, f, { x: tx, cy: ty + th / 2, anchor: "middle", fill: c.bg })));
  }
  if (on) out += M.part("cursor", { "in": "none", out: "fade" }, $.cursor(px, cy + r * 0.55, { scale: 2.2 * k }));
  return out;
}
