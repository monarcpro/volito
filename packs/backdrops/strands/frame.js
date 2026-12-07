function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#FF5FA2", b: "#4FA3FF", bg: "#05060A" });
  const n = Math.round(p.count), fid = $.uid("st"), N = 48;
  $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><feGaussianBlur stdDeviation="' + $.fx(9 * k) + '"/></filter>');
  let thin = "", glow = "";
  for (let i = 0; i < n; i++) {
    const h1 = $.hash(i * 3.1 + 1), h2 = $.hash(i * 7.7 + 2), h3 = $.hash(i * 1.3 + 3), col = $.mix(T.a, T.b, i / Math.max(1, n - 1)), pts = [];
    for (let j = 0; j <= N; j++) { const u = j / N; pts.push([u * W * 1.1 - W * 0.05, H * (0.5 + 0.34 * (h1 - 0.5) + 0.26 * Math.sin(u * (2 + h2 * 3) + tt * (0.25 + 0.4 * h3) + i) + 0.1 * Math.sin(u * (6 + h1 * 5) - tt * 0.5 + i * 2))]); }
    const d = $.smooth(pts, false);
    thin += '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + $.fx((1.4 + 1.6 * h2) * k) + '" stroke-opacity="0.9" style="mix-blend-mode:screen"/>';
    if (i % 2 === 0) glow += '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + $.fx(7 * k) + '" stroke-opacity="0.55"/>';
  }
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + '<g filter="url(#' + fid + ')">' + glow + "</g>" + '<g style="isolation:isolate">' + thin + "</g>");
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
