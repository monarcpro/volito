function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#1B1D26", b: "#F4F1EA", bg: "#F4F1EA" });
  const stone = p.palette === "brand" ? c.bg : T.b, vein = p.palette === "brand" ? c.accent : T.a;
  // Marble the way it is painted: straight veins of different weights, then the whole sheet pushed about by slow
  // noise so they wind. The noise moves through the sheet, so the veins bend a little all the time.
  const D = Math.hypot(W, H), n = Math.round(9 * p.veins), dx = tt * 16 * k, dy = tt * 10 * k, id = $.uid("mb"), sc = 1 / Math.max(0.5, k);
  let veins = "";
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n + ($.hash(i * 4.7) - 0.5) * 0.08, x = W / 2 - D * 0.75 + u * D * 1.5, wide = $.hash(i * 2.3) > 0.72, wd = (wide ? 9 + 12 * $.hash(i * 8.1) : 1.6 + 3 * $.hash(i * 6.3)) * k;
    veins += '<line x1="' + $.fx(x + dx) + '" y1="' + $.fx(-D + dy) + '" x2="' + $.fx(x + D * 0.3 + dx) + '" y2="' + $.fx(H + D + dy) + '" stroke="' + vein + '" stroke-width="' + $.fx(wd) + '" stroke-opacity="' + $.fx(wide ? 0.34 : 0.4 + 0.5 * $.hash(i * 3.9)) + '"/>';
    if (i % 2 === 0) veins += '<line x1="' + $.fx(x + D * 0.04 + dx) + '" y1="' + $.fx(-D + dy) + '" x2="' + $.fx(x - D * 0.12 + dx) + '" y2="' + $.fx(H + D + dy) + '" stroke="' + vein + '" stroke-width="' + $.fx(1.2 * k) + '" stroke-opacity="0.3"/>';
  }
  $.def('<filter id="' + id + '" filterUnits="userSpaceOnUse" x="' + $.fx(dx - W * 0.1) + '" y="' + $.fx(dy - H * 0.1) + '" width="' + $.fx(W * 1.2) + '" height="' + $.fx(H * 1.2) + '" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="' + (0.0018 * sc).toFixed(5) + " " + (0.0026 * sc).toFixed(5) + '" numOctaves="4" seed="12" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="' + $.fx(520 * k) + '" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="' + $.fx(0.8 * k) + '"/></filter>');
  let s = M.part("field", { in: "none", out: "none", vary: false },
    $.rect(0, 0, W, H, { fill: stone }) +
    noiseField($, { kind: "fractalNoise", fx: 0.0012, oct: 3, seed: 5, dx: -tt * 6 * k, ramp: [$.mix(stone, vein, 0.16), stone, stone], gain: 1.8, bias: -0.3 }) +
    '<g transform="translate(' + $.fx(-dx) + " " + $.fx(-dy) + ')"><g filter="url(#' + id + ')"><rect x="' + $.fx(dx - W * 0.1) + '" y="' + $.fx(dy - H * 0.1) + '" width="' + $.fx(W * 1.2) + '" height="' + $.fx(H * 1.2) + '" fill="' + stone + '" fill-opacity="0"/>' + veins + "</g></g>");
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
