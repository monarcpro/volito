function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#7A2BFF", b: "#FF4FD8", bg: "#07030F" });
  const hot = $.mix(T.b, "#FFFFFF", 0.55);
  let s = M.part("field", { in: "none", out: "none", vary: false },
    noiseField($, { kind: "turbulence", fx: 0.0011, fy: 0.0016, oct: 3, seed: 21, dx: tt * 22 * k, dy: -tt * 30 * k, ramp: [T.bg, $.mix(T.bg, T.a, 0.6), T.a, T.b, hot], gain: 2.3 * p.intensity, bias: -0.2 }) +
    noiseField($, { kind: "turbulence", fx: 0.0019, fy: 0.0013, oct: 2, seed: 33, dx: -tt * 28 * k, dy: tt * 18 * k, ramp: ["#000000", T.a, T.b], gain: 2.0, bias: -0.3, op: 0.6, blend: "screen" }));
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
