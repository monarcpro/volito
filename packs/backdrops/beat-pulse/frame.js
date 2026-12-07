function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: c.accent, b: c.accent2, bg: c.bg });
  const beats = Math.max(0, (t - p.offset) * p.bpm / 60), n = Math.floor(beats), ph = beats - n, down = n % Math.round(p.bar) === 0;
  // A hit: instant, then an exponential fall. The first beat of a bar hits harder and rings longer.
  const hit = t >= p.offset ? Math.exp(-ph * (down ? 3.2 : 5)) * (down ? 1 : 0.6) * p.intensity : 0, R = Math.max(W, H);
  let m = plain($, t) + bloom($, W / 2, H / 2, R * (0.5 + 0.22 * hit), T.a, 0.18 + 0.4 * hit) + bloom($, W * 0.2, H * 0.85, R * 0.4, T.b, 0.1 + 0.22 * hit) + bloom($, W * 0.82, H * 0.12, R * 0.36, T.b, 0.08 + 0.2 * hit);
  // A ring leaves the centre on every downbeat.
  if (down && t >= p.offset) m += '<circle cx="' + $.fx(W / 2) + '" cy="' + $.fx(H / 2) + '" r="' + $.fx(R * 0.08 + R * 0.5 * (1 - Math.exp(-ph * 2.4))) + '" fill="none" stroke="' + T.a + '" stroke-width="' + $.fx(5 * k) + '" opacity="' + $.fx(0.5 * Math.exp(-ph * 2.6)) + '"/>';
  if (t >= p.offset && ph < 0.06) $.pop(t, p.offset + (n * 60) / p.bpm);
  let s = M.part("field", { in: "none", out: "none", vary: false }, m + $.grain(t, { op: 0.05 }));
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
