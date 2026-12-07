function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#0A6CFF", b: "#7CF0FF", bg: "#04122B" });
  // A height field from noise, lit: the lighting primitives turn the noise's slopes into shade and shine.
  const id = $.uid("lq"), sc = 1 / Math.max(0.5, k), dx = tt * 26 * k, dy = tt * 12 * k;
  $.def('<filter id="' + id + '" filterUnits="userSpaceOnUse" x="' + $.fx(dx) + '" y="' + $.fx(dy) + '" width="' + W + '" height="' + H + '" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="' + (0.0024 * sc).toFixed(5) + " " + (0.0042 * sc).toFixed(5) + '" numOctaves="3" seed="14" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="h"/><feDiffuseLighting in="h" surfaceScale="' + $.fx(60 * p.depth) + '" diffuseConstant="1.1" lighting-color="' + T.a + '" result="d"><feDistantLight azimuth="235" elevation="42"/></feDiffuseLighting><feSpecularLighting in="h" surfaceScale="' + $.fx(60 * p.depth) + '" specularConstant="1.1" specularExponent="26" lighting-color="' + T.b + '" result="sp"><feDistantLight azimuth="235" elevation="38"/></feSpecularLighting><feComposite in="sp" in2="d" operator="arithmetic" k1="0" k2="1" k3="1" k4="0"/></filter>');
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: $.mix(T.bg, T.a, 0.42) }) + '<g style="mix-blend-mode:screen" transform="translate(' + $.fx(-dx) + " " + $.fx(-dy) + ')"><rect x="' + $.fx(dx) + '" y="' + $.fx(dy) + '" width="' + W + '" height="' + H + '" fill="#000000" filter="url(#' + id + ')"/></g>' + $.rect(0, 0, W, H, { fill: $.gradient([[0, T.bg, 0], [1, T.bg, 0.4]], { angle: 90 }) }));
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
