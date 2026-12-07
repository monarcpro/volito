function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#FFFFFF", b: "#FFFFFF", bg: "#050608" });
  const n = Math.round(p.count), id = $.uid("fl"), id2 = $.uid("fl");
  // One gradient serves every line: clear at the top of its box, bright at the bottom.
  $.def('<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + T.a + '" stop-opacity="0"/><stop offset="1" stop-color="' + T.a + '" stop-opacity="1"/></linearGradient>');
  $.def('<linearGradient id="' + id2 + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + T.b + '" stop-opacity="0"/><stop offset="1" stop-color="' + T.b + '" stop-opacity="1"/></linearGradient>');
  let lines = "";
  for (let i = 0; i < n; i++) {
    const x = W * ((i + 0.5) / n + ($.hash(i * 3.3) - 0.5) / n * 0.9), sp = 0.25 + 0.75 * $.hash(i * 7.1 + 1), len = H * (0.12 + 0.3 * $.hash(i * 1.9 + 2)) * p.length, w = (1.5 + 2.5 * $.hash(i * 5.7 + 3)) * k;
    const span = H + len, y = (((tt * sp * H * 0.55 + $.hash(i * 11.3) * span) % span) + span) % span - len;
    lines += '<rect x="' + $.fx(x - w / 2) + '" y="' + $.fx(y) + '" width="' + $.fx(w) + '" height="' + $.fx(len) + '" rx="' + $.fx(w / 2) + '" fill="url(#' + (i % 5 === 0 ? id2 : id) + ')" opacity="' + $.fx(0.25 + 0.75 * sp) + '"/>';
  }
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + lines);
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
