function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#FFFFFF", b: "#FFFFFF", bg: "#050608" });
  const cx = (W * p.x) / 100, cy = (H * p.y) / 100, R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * 1.05, n = Math.round(p.rings);
  let rings = "";
  for (let i = 0; i < n; i++) {
    // Each ring's place in its life, 0 at the centre to 1 at the edge; they start slow and never stop.
    const u = (((i / n + tt * 0.07) % 1) + 1) % 1, r = R * Math.pow(u, 0.85);
    rings += '<circle cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" r="' + $.fx(r) + '" fill="none" stroke="' + (i % 3 === 0 ? T.b : T.a) + '" stroke-width="' + $.fx((7 * (1 - u) + 1) * k) + '" opacity="' + $.fx(Math.min(1, u * 8) * (1 - u) * 0.9) + '"/>';
  }
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + bloom($, cx, cy, R * 0.5, T.a, 0.1) + rings);
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
