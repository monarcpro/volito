function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#FFFFFF", b: "#9EC5FF", bg: "#040508" });
  const amp = H * 0.16 * p.height, N = 90, fid = $.uid("sw");
  $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><feGaussianBlur stdDeviation="' + $.fx(14 * k) + '"/></filter>');
  const wave = function (ph, a2) { let pts = []; for (let i = 0; i <= N; i++) { const u = i / N, x = u * W, y = H / 2 + (Math.sin(u * p.waves * 6.283 + tt * 1.4 + ph) * 0.7 + Math.sin(u * p.waves * 6.283 * 2.3 - tt * 0.9 + ph * 1.7) * 0.3) * amp * a2 * (0.35 + 0.65 * Math.sin(Math.PI * u)); pts.push([x, y]); } return $.smooth(pts, false); };
  let lines = "";
  for (let e = Math.round(p.echoes); e >= 1; e--) lines += '<path d="' + wave(e * 0.55, 1 - e * 0.13) + '" fill="none" stroke="' + T.b + '" stroke-width="' + $.fx(2.5 * k) + '" opacity="' + $.fx(0.4 / e) + '"/>';
  const d = wave(0, 1);
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + lines + '<path d="' + d + '" fill="none" stroke="' + T.b + '" stroke-width="' + $.fx(18 * k) + '" opacity="0.7" filter="url(#' + fid + ')"/><path d="' + d + '" fill="none" stroke="' + T.a + '" stroke-width="' + $.fx(5 * k) + '" stroke-linecap="round"/>');
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
