function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#9FB8FF", b: "#FFD9A8", bg: "#02030A" });
  const cx = W / 2, cy = H / 2, R = Math.min(W, H * 1.6) * 0.46, n = Math.round(p.stars), arms = Math.round(p.arms);
  let far = "", near = "";
  for (let i = 0; i < n; i++) {
    const h1 = $.hash(i * 1.37 + 1), h2 = $.hash(i * 4.91 + 2), h3 = $.hash(i * 9.13 + 3), r = Math.pow(h1, 0.62);
    // A star's angle: its arm, wound by its radius, scattered more the further out it is; inner stars turn faster.
    const a = ((i % arms) / arms) * 6.283 + r * 4.2 + (h2 - 0.5) * (0.5 + 1.1 * r) + tt * 0.22 / (0.25 + r), x = cx + Math.cos(a) * r * R, y = cy + Math.sin(a) * r * R * p.tilt + (h3 - 0.5) * R * 0.05 * (1 - r);
    const col = r < 0.22 ? T.b : h3 > 0.86 ? "#FFFFFF" : T.a, sz = (1.4 + 3.2 * h3 * h3) * k * (r < 0.2 ? 1.4 : 1);
    const dot = '<circle cx="' + $.fx(x) + '" cy="' + $.fx(y) + '" r="' + $.fx(sz) + '" fill="' + col + '" opacity="' + $.fx(0.35 + 0.65 * h2) + '"/>';
    if (i % 3) far += dot; else near += dot;
  }
  // The arms as soft light under the stars: each a blurred spiral that winds as the stars on it do.
  const fid = $.uid("gx"); let armGlow = "";
  $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="' + $.fx(cx - R * 1.3) + '" y="' + $.fx(cy - R * 1.3) + '" width="' + $.fx(R * 2.6) + '" height="' + $.fx(R * 2.6) + '"><feGaussianBlur stdDeviation="' + $.fx(R * 0.035) + '"/></filter>');
  for (let a = 0; a < arms; a++) { let d = ""; for (let j = 0; j <= 40; j++) { const r = 0.08 + (j / 40) * 0.92, th = (a / arms) * 6.283 + r * 4.2 + tt * 0.22 / (0.25 + r); d += (j ? "L" : "M") + $.fx(cx + Math.cos(th) * r * R) + " " + $.fx(cy + Math.sin(th) * r * R * p.tilt); } armGlow += '<path d="' + d + '" fill="none" stroke="' + T.a + '" stroke-width="' + $.fx(R * 0.09) + '" stroke-linecap="round" stroke-opacity="0.3"/>'; }
  const disc = '<g filter="url(#' + fid + ')">' + armGlow + '</g><ellipse cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" rx="' + $.fx(R * 1.05) + '" ry="' + $.fx(R * 1.05 * p.tilt) + '" fill="' + $.gradient([[0, T.a, 0.22], [0.5, T.a, 0.07], [1, T.a, 0]], { radial: true }) + '"/>';
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + disc + far + bloom($, cx, cy, R * 0.34, T.b, 0.85) + bloom($, cx, cy, R * 0.1, "#FFFFFF", 0.95) + near);
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
