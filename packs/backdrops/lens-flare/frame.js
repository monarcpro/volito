function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#FFF4E0", b: "#7FB7FF", bg: "#030305" });
  const lx = (W * p.x) / 100 + Math.sin(tt * 0.2) * W * 0.02, ly = (H * p.y) / 100 + Math.cos(tt * 0.17) * H * 0.02, R = Math.min(W, H), breath = 0.9 + 0.1 * Math.sin(tt * 0.9);
  let m = bloom($, lx, ly, R * 0.75 * breath, T.a, 0.22) + bloom($, lx, ly, R * 0.26 * breath, T.a, 0.75) + bloom($, lx, ly, R * 0.07, "#FFFFFF", 1);
  // Spikes: long thin diamonds through the light, alternately long and short.
  const n = Math.round(p.spikes), gid = $.uid("lf");
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI + tt * 0.03, len = R * (i % 2 ? 0.55 : 0.95) * breath, wd = R * 0.006; m += '<polygon points="' + $.fx(lx + Math.cos(a) * len) + "," + $.fx(ly + Math.sin(a) * len) + " " + $.fx(lx - Math.sin(a) * wd) + "," + $.fx(ly + Math.cos(a) * wd) + " " + $.fx(lx - Math.cos(a) * len) + "," + $.fx(ly - Math.sin(a) * len) + " " + $.fx(lx + Math.sin(a) * wd) + "," + $.fx(ly - Math.cos(a) * wd) + '" fill="' + T.a + '" opacity="0.5"/>'; }
  // The halo: a thin ring whose colour runs through the spectrum (or the brand's two accents).
  const ring = p.palette === "brand" ? [c.accent, c.accent2, c.accent] : ["#FF5E5E", "#FFD24A", "#5EE08B", "#5EA8FF", "#B46BFF", "#FF5E5E"];
  let stops = ""; ring.forEach(function (h, i) { stops += '<stop offset="' + (i / (ring.length - 1)).toFixed(3) + '" stop-color="' + h + '"/>'; });
  $.def('<linearGradient id="' + gid + '" gradientUnits="userSpaceOnUse" x1="' + $.fx(lx - R * 0.4) + '" y1="' + $.fx(ly - R * 0.4) + '" x2="' + $.fx(lx + R * 0.4) + '" y2="' + $.fx(ly + R * 0.4) + '">' + stops + "</linearGradient>");
  m += '<circle cx="' + $.fx(lx) + '" cy="' + $.fx(ly) + '" r="' + $.fx(R * 0.4 * breath) + '" fill="none" stroke="url(#' + gid + ')" stroke-width="' + $.fx(R * 0.012) + '" opacity="0.32"/>';
  // Ghosts: along the line from the light through the centre.
  [[0.35, 0.05, T.b], [0.7, 0.03, T.a], [1.15, 0.09, T.b], [1.55, 0.05, "#FF9AD0"], [1.9, 0.14, T.b]].forEach(function (g) { const gx = lx + (W / 2 - lx) * g[0] * 2 * 0.5 * 2, gy = ly + (H / 2 - ly) * g[0] * 2 * 0.5 * 2; m += $.circle(gx, gy, R * g[1], { fill: g[2], op: 0.1 }) + $.circle(gx, gy, R * g[1], { fill: "none", stroke: g[2], sw: 2 * k, op: 0.22 }); });
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + m);
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
