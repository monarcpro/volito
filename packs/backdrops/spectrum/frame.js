function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const brand = p.palette === "brand", hues = brand ? [c.accent, c.accent2, $.mix(c.accent, c.fg, 0.4), c.accent] : ["#FF3B30", "#FF9500", "#FFD60A", "#34C759", "#32ADE6", "#5E5CE6", "#FF2D55", "#FF3B30"];
  // One pass of the rainbow, repeated: sliding the gradient's start along x moves the colours without an edge.
  const span = W * p.band, off = -(((tt * 60 * k) % span) + span) % span, id = $.uid("sp");
  let stops = "";
  hues.forEach(function (h, i) { stops += '<stop offset="' + (i / (hues.length - 1)).toFixed(4) + '" stop-color="' + h + '"/>'; });
  $.def('<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + $.fx(off) + '" y1="0" x2="' + $.fx(off + span) + '" y2="' + $.fx(H * 0.25) + '" spreadMethod="repeat">' + stops + "</linearGradient>");
  const base = brand ? c.bg : "#0A0A0C";
  let s = M.part("field", { in: "none", out: "none", vary: false }, '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#' + id + ')"/>' + $.rect(0, 0, W, H, { fill: $.gradient([[0, base, p.soften], [0.5, base, 0], [1, base, p.soften * 1.3]], { angle: 90 }) }) + $.grain(t, { op: 0.05 }));
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
