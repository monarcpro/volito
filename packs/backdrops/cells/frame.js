function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const soft = p.look === "soft"; let T = tones($, p, soft ? { a: "#8F96A3", b: "#FFFFFF", bg: "#0B0C10" } : { a: "#E0218A", b: "#3D7BFF", bg: "#12021C" });
  // The cells are light on dark whatever the brand: keeping the brightest only works against a dark ground.
  if (p.palette === "brand") { T.bg = c.ink; T.a = soft ? $.mix(c.ink, c.accent, 0.6) : c.accent; T.b = soft ? $.mix(c.accent, "#FFFFFF", 0.6) : c.accent2; }
  // Every centre throws a cone of light; keeping the brightest at each pixel leaves the cells, with walls where two cones meet.
  const n = Math.round(p.count), R = Math.sqrt((W * H) / n) * 1.25;
  let cones = "";
  for (let i = 0; i < n; i++) {
    // Centres on a jittered grid: evenly spread, never in rows.
    const gc = Math.max(1, Math.round(Math.sqrt((n * W) / H))), gr = Math.ceil(n / gc), bx = (W / gc) * ((i % gc) + 0.5 + ($.hash(i * 3.71 + 1) - 0.5) * 0.8), by = (H / gr) * (Math.floor(i / gc) + 0.5 + ($.hash(i * 9.13 + 2) - 0.5) * 0.8), a = $.hash(i * 5.3) * 6.283, sp = 0.2 + 0.5 * $.hash(i * 2.1);
    const x = bx + Math.cos(a + tt * sp) * R * 0.3, y = by + Math.sin(a * 1.3 + tt * sp * 0.8) * R * 0.3;
    cones += '<circle cx="' + $.fx(x) + '" cy="' + $.fx(y) + '" r="' + $.fx(R * 1.25) + '" fill="' + $.gradient(soft ? [[0, T.b, 1], [0.55, T.a, 1], [1, T.bg, 1]] : [[0, $.mix(T.b, "#FFFFFF", 0.5), 1], [0.16, T.b, 1], [0.4, $.mix(T.b, T.a, 0.75), 1], [0.72, T.a, 1], [1, T.bg, 1]], { radial: true }) + '" style="mix-blend-mode:lighten"/>';
  }
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + '<g style="isolation:isolate">' + cones + "</g>");
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
