function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed, O = orbPlace($, p), R = O.R, cx = O.cx, cy = O.cy;
  var base = p.color || "#F4F5F7", lit = $.mix(base, "#FFFFFF", 0.7), dark = $.mix(base, "#1B1E26", 0.72), sway = Math.sin(tt * 0.35) * 0.08;
  var m = orbShade($, O, [[0, lit], [0.45, base], [0.86, $.mix(base, "#1B1E26", 0.42)], [1, dark]], -0.32 + sway, -0.42);
  // The floor's bounce: a cool light on the underside.
  m += inOrb($, O, '<ellipse cx="' + $.fx(cx + R * 0.1) + '" cy="' + $.fx(cy + R * 0.98) + '" rx="' + $.fx(R * 0.8) + '" ry="' + $.fx(R * 0.4) + '" fill="' + $.gradient([[0, "#9FC0FF", 0], [1, "#9FC0FF", 0.5]], { angle: 90 }) + '"/>');
  m += orbSpec($, O, -0.36 + sway, -0.46, 0.34, 0.2, 0.95, -28) + orbSpec($, O, -0.42 + sway, -0.5, 0.11, 0.06, 1, -28) + orbRim($, O, "#000000", 0.25, 0.86);
  var floor = '<ellipse cx="' + $.fx(cx) + '" cy="' + $.fx(cy + R * 1.08) + '" rx="' + $.fx(R * 0.8) + '" ry="' + $.fx(R * 0.09) + '" fill="' + $.gradient([[0, "#000000", 0.6], [1, "#000000", 0]], { radial: true }) + '"/>';
  return orbGround($, M, p, O, base, 0.16) + M.part("ground", { "in": "none", out: "none", vary: false }, floor) + orbPart($, M, t, O, m);
}
