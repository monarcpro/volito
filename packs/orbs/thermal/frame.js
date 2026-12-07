function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed, O = orbPlace($, p), R = O.R, cx = O.cx, cy = O.cy;
  var ramp = ["#05021A", "#1B0A6B", "#7A0FA8", "#D8246E", "#FF6A1F", "#FFC93C", "#FFF7D6"];
  var hx = Math.sin(tt * 0.3) * 0.25, hy = Math.cos(tt * 0.23) * 0.2;
  var m = inOrb($, O, orbNoise($, O, { fx: 0.0026, oct: 3, seed: 23, dx: tt * 30 * k, dy: -tt * 44 * k, ramp: ramp, gain: 2.0, bias: -0.38 }) + bloom($, cx + hx * R, cy + hy * R, R * 0.7, "#FFE9A8", 0.5));
  m += orbShade($, O, [[0, "#000000", 0], [0.6, "#000000", 0], [1, "#05021A", 0.85]], 0, 0) + orbRim($, O, "#FF6A1F", 0.35, 0.86);
  return orbGround($, M, p, O, "#D8246E", 0.34) + orbPart($, M, t, O, m);
}
