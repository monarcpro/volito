function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed, O = orbPlace($, p), R = O.R, cx = O.cx, cy = O.cy;
  var a = tt * 0.35, m = orbShade($, O, [[0, "#2A2D3A"], [0.5, "#101119"], [1, "#020204"]], -0.2, -0.3);
  // Two lights on opposite sides, each a soft crescent on the rim that travels round.
  var rim = function (ang, col) { return '<circle cx="' + $.fx(cx + Math.cos(ang) * R * 1.22) + '" cy="' + $.fx(cy + Math.sin(ang) * R * 1.22) + '" r="' + $.fx(R * 1.0) + '" fill="' + $.gradient([[0, col, 1], [0.45, col, 0.8], [1, col, 0]], { radial: true }) + '" style="mix-blend-mode:screen"/>'; };
  m += inOrb($, O, '<g style="isolation:isolate">' + rim(a + 2.6, "#FF4FB8") + rim(a - 0.5, "#35E0FF") + rim(a + 1.2, "#7A5CFF") + "</g>");
  m += orbSpec($, O, -0.3 + Math.cos(a) * 0.06, -0.48, 0.2, 0.05, 0.95, -30) + orbSpec($, O, 0.34, 0.36, 0.1, 0.03, 0.5, 40) + orbRim($, O, "#FFFFFF", 0.12, 0.9);
  return orbGround($, M, p, O, "#7A5CFF", 0.2) + orbPart($, M, t, O, m);
}
