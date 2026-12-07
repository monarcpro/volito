function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed, O = orbPlace($, p), R = O.R, cx = O.cx, cy = O.cy;
  var m = '<circle cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" r="' + $.fx(R) + '" fill="#04030C"/>';
  var gas = orbNoise($, O, { fx: 0.003, oct: 4, seed: 31, dx: tt * 22 * k, dy: tt * 8 * k, ramp: ["#000000", "#000000", "#B0206E", "#FF6FB5", "#FFD6EC"], gain: 2.3, bias: -0.5 }) + orbNoise($, O, { fx: 0.0026, oct: 4, seed: 47, dx: -tt * 18 * k, dy: tt * 14 * k, ramp: ["#000000", "#000000", "#1B3FC4", "#4FA0FF", "#C8E6FF"], gain: 2.3, bias: -0.52, blend: "screen" });
  var stars = ""; for (var i = 0; i < 70; i++) { var a = $.hash(i * 3.3) * 6.283 + tt * 0.03, r = Math.sqrt($.hash(i * 7.1)) * R * 0.96; stars += '<circle cx="' + $.fx(cx + Math.cos(a) * r) + '" cy="' + $.fx(cy + Math.sin(a) * r) + '" r="' + $.fx((0.8 + 1.8 * $.hash(i * 1.9)) * k) + '" fill="#FFFFFF" opacity="' + $.fx(0.35 + 0.65 * Math.abs(Math.sin(tt * (0.6 + $.hash(i)) + i))) + '"/>'; }
  m += inOrb($, O, '<g style="isolation:isolate">' + gas + "</g>" + stars);
  m += orbShade($, O, [[0, "#000000", 0], [0.72, "#000000", 0], [1, "#000000", 0.75]], 0, 0) + orbRim($, O, "#BFD4FF", 0.5, 0.9) + orbSpec($, O, -0.4, -0.48, 0.24, 0.1, 0.75, -30);
  return orbGround($, M, p, O, "#7A5CFF", 0.26) + orbPart($, M, t, O, m);
}
