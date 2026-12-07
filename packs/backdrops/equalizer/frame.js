function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#3D8BFF", b: "#FF4FB8", bg: "#06070C" });
  const n = Math.round(p.bars), span = W * 0.84, bw = span / n, x0 = W / 2 - span / 2, base = H * 0.56, beat = (tt * p.bpm) / 60;
  let bars = "";
  for (let i = 0; i < n; i++) {
    const u = i / Math.max(1, n - 1), env = 0.35 + 0.65 * Math.pow(Math.sin(Math.PI * u), 0.7), kick = Math.pow(1 - (beat % 1), 3) * (u < 0.3 ? 1 - u / 0.3 : 0);
    // Each bar listens to its own mix of slow and fast waves; the low ones jump on the beat.
    const v = Math.abs(Math.sin(tt * (2.1 + 5 * $.hash(i * 3.3)) + i * 1.7)) * 0.55 + Math.abs(Math.sin(tt * (0.7 + 2 * $.hash(i * 9.1)) + i)) * 0.45, h = Math.max(6 * k, H * 0.36 * p.height * env * Math.min(1, v * 0.8 + kick * 0.6)), col = $.mix(T.a, T.b, u);
    bars += $.rect(x0 + i * bw + bw * 0.16, base - h, bw * 0.68, h, { r: bw * 0.3, fill: col }) + $.rect(x0 + i * bw + bw * 0.16, base + 8 * k, bw * 0.68, h * 0.34, { r: bw * 0.3, fill: col, op: 0.16 });
  }
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + bloom($, W / 2, base, W * 0.5, $.mix(T.a, T.b, 0.5), 0.16) + bars);
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
