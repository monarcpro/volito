function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t);
  var tin = $.beat("in", 0.15), tM = Math.max(tin + 0.2, $.beat("morph", p.morphAt)), tB = tM + 1.3;
  var e = $.E.inOut3($.seg(t, tM, tM + 0.42)) - (p.back ? $.E.inOut3($.seg(t, tB, tB + 0.42)) : 0);
  var R = unit($, 0.15), cx = W / 2, cy = H / 2, s0 = R * 0.42, sw = R * 0.12;
  // Each icon is three strokes on a −1…1 grid; a pair shares its strokes, so one can move into the other.
  var P = {
    "play-pause": [[[-0.5, -0.8, -0.5, 0.8], [-0.5, -0.8, 0.85, 0], [-0.5, 0.8, 0.85, 0]], [[-0.45, -0.8, -0.45, 0.8], [0.45, -0.8, 0.45, 0], [0.45, 0.8, 0.45, 0]]],
    "menu-close": [[[-0.8, -0.6, 0.8, -0.6], [-0.8, 0, 0.8, 0], [-0.8, 0.6, 0.8, 0.6]], [[-0.65, -0.65, 0.65, 0.65], [0, 0, 0, 0], [-0.65, 0.65, 0.65, -0.65]]],
    "plus-check": [[[0, -0.8, 0, 0.8], [-0.8, 0, 0, 0], [0, 0, 0.8, 0]], [[-0.25, 0.6, 0.85, -0.6], [-0.8, 0.05, -0.25, 0.6], [-0.25, 0.6, -0.25, 0.6]]],
    "search-close": [[[-0.75, -0.15, 0.25, -0.15], [0.3, 0.35, 0.8, 0.85], [-0.25, -0.65, -0.25, 0.35]], [[-0.65, -0.65, 0.65, 0.65], [0.65, 0.65, 0.65, 0.65], [-0.65, 0.65, 0.65, -0.65]]],
  }[p.pair];
  var ink = $.mix(c.fg, $.on(c.accent), e), m = $.circle(cx, cy, R, { fill: $.mix(c.surface, c.accent, e), stroke: c.line, sw: 1.5 * k, shadow: "lg" });
  // The pulse: one ring off the plate as the morph lands.
  [tM + 0.34].concat(p.back ? [tB + 0.34] : []).forEach(function (at) { var q = $.clamp((t - at) / 0.6); if (q > 0 && q < 1) m += $.circle(cx, cy, R * (1 + 0.5 * q), { stroke: c.accent, sw: R * 0.07 * (1 - q), op: 1 - q }); });
  var rot = p.pair === "menu-close" || p.pair === "search-close" ? 90 * e : 0, lines = "";
  for (var i = 0; i < 3; i++) {
    var a = P[0][i], b = P[1][i], x1 = $.lerp(a[0], b[0], e), y1 = $.lerp(a[1], b[1], e), x2 = $.lerp(a[2], b[2], e), y2 = $.lerp(a[3], b[3], e);
    if (Math.hypot(x2 - x1, y2 - y1) < 0.02) continue;
    lines += '<line x1="' + n2(cx + x1 * s0) + '" y1="' + n2(cy + y1 * s0) + '" x2="' + n2(cx + x2 * s0) + '" y2="' + n2(cy + y2 * s0) + '" stroke="' + ink + '" stroke-width="' + n2(sw) + '" stroke-linecap="round"/>';
  }
  if (p.pair === "search-close" && e < 0.98) lines += $.circle(cx - 0.25 * s0, cy - 0.15 * s0, 0.55 * s0, { stroke: ink, sw: sw, fill: "none", op: 1 - e });
  m += '<g transform="rotate(' + n2(rot) + " " + n2(cx) + " " + n2(cy) + ')">' + lines + "</g>";
  if (t >= tM) $.pop(t, tM);
  var bump = 1 + 0.07 * ($.bump(t, tM + 0.3, 0.06, 0.25) + (p.back ? $.bump(t, tB + 0.3, 0.06, 0.25) : 0));
  return M.part("icon", { at: tin, "in": "pop", dur: 0.45, out: "fade", box: { x: cx - R, y: cy - R, w: R * 2, h: R * 2 } }, posed(m, cx, cy, bump, 0, 0, 1));
}
