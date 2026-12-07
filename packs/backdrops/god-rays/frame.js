function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#BFD9FF", b: "#FFFFFF", bg: "#061433" });
  const ox = p.from === "top-right" ? W * 1.04 : p.from === "top" ? W / 2 : -W * 0.04, oy = -H * 0.08, base = p.from === "top-right" ? 2.1 : p.from === "top" ? 1.15 : 0.35, spread = p.from === "top" ? 0.9 : 1.2, L = Math.hypot(W, H) * 1.3, n = Math.round(p.rays);
  const id = $.uid("gr"), fid = $.uid("gb");
  $.def('<radialGradient id="' + id + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(ox) + '" cy="' + $.fx(oy) + '" r="' + $.fx(L) + '"><stop offset="0" stop-color="' + T.b + '" stop-opacity="0.75"/><stop offset="0.5" stop-color="' + T.a + '" stop-opacity="0.24"/><stop offset="1" stop-color="' + T.a + '" stop-opacity="0"/></radialGradient>');
  $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="' + $.fx(-W * 0.2) + '" y="' + $.fx(-H * 0.2) + '" width="' + $.fx(W * 1.4) + '" height="' + $.fx(H * 1.4) + '"><feGaussianBlur stdDeviation="' + $.fx(16 * k) + '"/></filter>');
  let rays = "";
  for (let i = 0; i < n; i++) {
    const a = base + (i / Math.max(1, n - 1)) * spread + Math.sin(tt * 0.3 + i * 1.7) * 0.05, wd = (0.018 + 0.04 * $.hash(i * 4.1)) * (0.7 + 0.3 * Math.sin(tt * 0.5 + i));
    rays += '<polygon points="' + $.fx(ox) + "," + $.fx(oy) + " " + $.fx(ox + Math.cos(a - wd) * L) + "," + $.fx(oy + Math.sin(a - wd) * L) + " " + $.fx(ox + Math.cos(a + wd) * L) + "," + $.fx(oy + Math.sin(a + wd) * L) + '" fill="url(#' + id + ')" opacity="' + $.fx(0.45 + 0.55 * $.hash(i * 9.7)) + '"/>';
  }
  let dust = "";
  for (let i = 0; i < 60; i++) { const x = W * $.hash(i * 3.9), y = H * (((($.hash(i * 8.3) + tt * 0.012 * (0.5 + $.hash(i))) % 1) + 1) % 1); dust += $.circle(x + Math.sin(tt * 0.4 + i) * 12 * k, y, (1.5 + 2.5 * $.hash(i * 2.2)) * k, { fill: T.b, op: 0.12 + 0.3 * $.hash(i * 6.1) }); }
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + bloom($, ox, oy, L * 0.6, T.a, 0.3) + '<g filter="url(#' + fid + ')">' + rays + "</g>" + dust);
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
