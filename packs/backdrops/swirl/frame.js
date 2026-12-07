function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#FF6A1A", b: "#1E5BFF", bg: "#0B1026" });
  // Arms of colour as wide spiral strokes, blurred hard; a noise field then pushes the picture about so the arms run.
  const cx = W / 2 + Math.sin(tt * 0.13) * W * 0.06, cy = H / 2 + Math.cos(tt * 0.11) * H * 0.06, R = Math.hypot(W, H) * 0.75, arms = 4;
  let paint = $.rect(-W * 0.2, -H * 0.2, W * 1.4, H * 1.4, { fill: T.bg });
  for (let i = 0; i < arms; i++) {
    let d = "";
    for (let j = 0; j <= 40; j++) { const u = j / 40, a = (i / arms) * Math.PI * 2 + u * Math.PI * 1.7 * p.twist + tt * 0.16, r = R * (0.04 + u); d += (j ? "L" : "M") + $.fx(cx + Math.cos(a) * r) + " " + $.fx(cy + Math.sin(a) * r); }
    paint += '<path d="' + d + '" fill="none" stroke="' + (i % 2 ? T.b : T.a) + '" stroke-width="' + $.fx(R * 0.3) + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  const id = $.uid("sw"), sc = 1 / Math.max(0.5, k);
  $.def('<filter id="' + id + '" filterUnits="userSpaceOnUse" x="' + $.fx(-W * 0.2) + '" y="' + $.fx(-H * 0.2) + '" width="' + $.fx(W * 1.4) + '" height="' + $.fx(H * 1.4) + '" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="' + $.fx(46 * k) + '" result="b"/><feTurbulence type="fractalNoise" baseFrequency="' + (0.0016 * sc).toFixed(5) + '" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="b" in2="n" scale="' + $.fx(260 * k) + '" xChannelSelector="R" yChannelSelector="G"/></filter>');
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + '<g filter="url(#' + id + ')">' + paint + "</g>");
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
