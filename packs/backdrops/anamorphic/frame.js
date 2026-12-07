function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#6E8BFF", b: "#C9B8FF", bg: "#020308" });
  const n = Math.round(p.lights), gid = $.uid("an");
  $.def('<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + T.a + '" stop-opacity="0"/><stop offset="0.42" stop-color="' + T.a + '" stop-opacity="0.5"/><stop offset="0.5" stop-color="' + T.b + '" stop-opacity="1"/><stop offset="0.58" stop-color="' + T.a + '" stop-opacity="0.5"/><stop offset="1" stop-color="' + T.a + '" stop-opacity="0"/></linearGradient>');
  let m = "";
  for (let i = 0; i < n; i++) {
    const h1 = $.hash(i * 3.3 + 1), h2 = $.hash(i * 8.1 + 2), h3 = $.hash(i * 5.7 + 3), x = W * ((((h1 + tt * 0.012 * (0.4 + h3)) % 1) + 1) % 1), y = H * (0.12 + 0.76 * h2) + Math.sin(tt * 0.3 + i) * 14 * k;
    const br = (0.35 + 0.65 * h3) * (0.75 + 0.25 * Math.sin(tt * (0.8 + h1 * 2) + i * 2)), len = W * (0.18 + 0.5 * h3) * p.streak * br, th = (3 + 5 * h3) * k;
    m += '<rect x="' + $.fx(x - len / 2) + '" y="' + $.fx(y - th * 2) + '" width="' + $.fx(len) + '" height="' + $.fx(th * 4) + '" fill="url(#' + gid + ')" opacity="' + $.fx(0.25 * br) + '"/><rect x="' + $.fx(x - len / 2) + '" y="' + $.fx(y - th / 2) + '" width="' + $.fx(len) + '" height="' + $.fx(th) + '" fill="url(#' + gid + ')" opacity="' + $.fx(br) + '"/>' + bloom($, x, y, (30 + 60 * h3) * k * br, T.b, 0.6) + $.circle(x, y, (2 + 3 * h3) * k, { fill: "#FFFFFF", op: br });
  }
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + '<g style="isolation:isolate">' + m + "</g>");
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
