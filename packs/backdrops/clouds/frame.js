function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#B9BDC6", b: "#FFFFFF", bg: "#0C0D10" });
  const ramp = [T.bg, $.mix(T.bg, T.a, 0.5), T.a, T.b];
  let s = M.part("field", { in: "none", out: "none", vary: false },
    noiseField($, { fx: 0.0026 / p.scale, oct: 4, seed: 4, dx: tt * 34 * k, dy: tt * 9 * k, ramp: ramp, gain: 1.6 * p.contrast, bias: -0.34 * p.contrast }) +
    noiseField($, { fx: 0.0058 / p.scale, oct: 3, seed: 9, dx: -tt * 22 * k, dy: tt * 16 * k, ramp: ramp, gain: 1.9 * p.contrast, bias: -0.45 * p.contrast, op: 0.5, blend: "screen" }));
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
