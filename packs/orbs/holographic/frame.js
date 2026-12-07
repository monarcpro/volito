function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed, O = orbPlace($, p), R = O.R, cx = O.cx, cy = O.cy;
  var ramp = ["#FF7AC6", "#FFD27A", "#B8FF9A", "#7AE8FF", "#A98BFF", "#FF7AC6", "#FFE9A8", "#8AF0D0"];
  var m = inOrb($, O, orbNoise($, O, { fx: 0.0022, fy: 0.0044, oct: 3, seed: 17, dx: tt * 40 * k, dy: tt * 26 * k, ramp: ramp, gain: 2.4, bias: -0.7 }) + orbNoise($, O, { kind: "turbulence", fx: 0.004, oct: 2, seed: 4, dx: -tt * 30 * k, ramp: ["#000000", "#FFFFFF"], gain: 2.2, bias: -0.2, op: 0.35, blend: "overlay" }));
  m += orbShade($, O, [[0, "#FFFFFF", 0.55], [0.4, "#FFFFFF", 0], [0.8, "#1A1030", 0.3], [1, "#0A0616", 0.8]], -0.3, -0.4) + orbSpec($, O, -0.36, -0.48, 0.26, 0.13, 0.9, -28) + orbRim($, O, "#FFFFFF", 0.4, 0.88);
  return orbGround($, M, p, O, "#C79BFF", 0.28) + orbPart($, M, t, O, m);
}
