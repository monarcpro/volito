function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#8D929C", b: "#F2F3F5", bg: "#101114" });
  let s = M.part("field", { in: "none", out: "none", vary: false },
    noiseField($, { kind: "turbulence", fx: 0.0012 / p.scale, fy: 0.014 / p.scale, oct: 3, seed: 6, dx: tt * 26 * k, dy: tt * 3 * k, rot: p.angle, ramp: [T.bg, T.bg, T.a, T.b, T.a, T.bg], gain: 2.6, bias: -0.25 }) +
    noiseField($, { kind: "fractalNoise", fx: 0.002 / p.scale, oct: 2, seed: 2, dx: -tt * 12 * k, rot: p.angle, ramp: ["#000000", "#FFFFFF"], gain: 1.4, bias: -0.1, op: 0.35, blend: "multiply" }));
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
