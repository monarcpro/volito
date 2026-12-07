function listOf(v, n) { return (v || []).slice(0, n || 8).map(function (r) { return String(r && typeof r === "object" ? r[Object.keys(r)[0]] : r == null ? "" : r); }).filter(function (s) { return s.trim().length > 0; }); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t);
  var tin = $.beat("in", 0.15), acts = listOf(p.actions, 4), n = acts.length, pick = Math.max(0, Math.min(n - 1, Math.round(p.pick) - 1));
  var u = unit($, 0.05), R = u * 1.25, r = u * 0.95, gap = u * 2.45, cx = W / 2 + u * 3, cy = H / 2 + (n * gap) / 2;
  var tO = tin + 0.7, tP = tO + 1.5, tC = tP + 0.6;
  var open = $.E.inOut3($.seg(t, tO, tO + 0.3)) - $.E.inOut3($.seg(t, tC, tC + 0.3)), s = "";
  var icons = ["plus", "msg", "mic", "image"], f = { size: u * 0.58, weight: 600 };
  for (var i = 0; i < n; i++) {
    var e = $.clamp($.spring(t - tO - 0.06 * (i + 1), 2.3, 6.5), 0, 1.15) * (1 - $.E.in3($.seg(t, tC + 0.04 * (n - i), tC + 0.04 * (n - i) + 0.22)));
    if (e <= 0.01) continue;
    var y = cy - (i + 1) * gap * e, lit = i === pick && t > tP - 0.25, done = i === pick && t > tP;
    var tw = $.measure(acts[i], f) + u * 1.3, th = u * 1.5, lx = cx - r - u * 0.5 - tw;
    var m = $.rect(lx, y - th / 2, tw, th, { r: th / 2, fill: done ? c.accent : c.surface, stroke: lit ? c.accent : c.line, sw: 1.5 * k, shadow: "md" }) + textMid($, acts[i], Object.assign({}, f, { x: lx + tw / 2, cy: y, anchor: "middle", fill: done ? $.on(c.accent) : c.fg }));
    m += $.circle(cx, y, r, { fill: done ? c.accent : c.surface, stroke: lit ? c.accent : c.line, sw: 1.5 * k, shadow: "md" }) + $.icon(icons[(i + 1) % icons.length], cx - r * 0.42, y - r * 0.42, r * 0.84, { color: done ? $.on(c.accent) : c.fg, sw: 2.2 });
    s += posed(m, cx, y, 0.6 + 0.4 * Math.min(1, e), 0, 0, Math.min(1, e * 1.6));
  }
  var pr = $.bump(t, tO, 0.05, 0.16) + $.bump(t, tC, 0.05, 0.16), sw = R * 0.13, a = R * 0.4;
  var plate = $.circle(cx, cy, R, { fill: c.accent, shadow: "lg" });
  var cross = '<g transform="rotate(' + n2(135 * open) + " " + n2(cx) + " " + n2(cy) + ')"><line x1="' + n2(cx - a) + '" y1="' + n2(cy) + '" x2="' + n2(cx + a) + '" y2="' + n2(cy) + '" stroke="' + $.on(c.accent) + '" stroke-width="' + n2(sw) + '" stroke-linecap="round"/><line x1="' + n2(cx) + '" y1="' + n2(cy - a) + '" x2="' + n2(cx) + '" y2="' + n2(cy + a) + '" stroke="' + $.on(c.accent) + '" stroke-width="' + n2(sw) + '" stroke-linecap="round"/></g>';
  s += posed(plate + cross, cx, cy, 1 - 0.08 * pr, 0, 0, 1);
  if (t >= tO) $.pop(t, tO);
  if (t >= tP) $.pop(t, tP);
  return M.part("menu", { at: tin, "in": "pop", dur: 0.45, out: "fade", box: { x: cx - R, y: cy - R, w: R * 2, h: R * 2 } }, s);
}
