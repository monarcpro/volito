function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed, O = orbPlace($, p), R = O.R, cx = O.cx, cy = O.cy;
  var id = $.uid("wo"), sc = 1 / Math.max(0.5, k), dx = tt * 22 * k, dy = tt * 9 * k, x0 = cx - R + dx, y0 = cy - R + dy;
  // A height field lit from above: the same trick as a liquid ground, clipped to the ball.
  $.def('<filter id="' + id + '" filterUnits="userSpaceOnUse" x="' + $.fx(x0) + '" y="' + $.fx(y0) + '" width="' + $.fx(R * 2) + '" height="' + $.fx(R * 2) + '" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="' + (0.004 * sc).toFixed(5) + " " + (0.009 * sc).toFixed(5) + '" numOctaves="3" seed="9" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="h"/><feDiffuseLighting in="h" surfaceScale="' + $.fx(34) + '" diffuseConstant="1.15" lighting-color="#2F8CFF" result="d"><feDistantLight azimuth="250" elevation="48"/></feDiffuseLighting><feSpecularLighting in="h" surfaceScale="34" specularConstant="1.2" specularExponent="30" lighting-color="#E8F6FF" result="sp"><feDistantLight azimuth="250" elevation="44"/></feSpecularLighting><feComposite in="sp" in2="d" operator="arithmetic" k1="0" k2="1" k3="1" k4="0"/></filter>');
  var surf = '<g transform="translate(' + $.fx(-dx) + " " + $.fx(-dy) + ')"><rect x="' + $.fx(x0) + '" y="' + $.fx(y0) + '" width="' + $.fx(R * 2) + '" height="' + $.fx(R * 2) + '" fill="#000000" filter="url(#' + id + ')"/></g>';
  var m = inOrb($, O, '<circle cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" r="' + $.fx(R) + '" fill="#1757C8"/><g style="mix-blend-mode:screen">' + surf + "</g>");
  m += orbShade($, O, [[0, "#BFE6FF", 0.5], [0.45, "#BFE6FF", 0], [0.8, "#021A4A", 0.3], [1, "#01102E", 0.85]], -0.15, -0.6) + orbRim($, O, "#CFEFFF", 0.5, 0.88) + orbSpec($, O, -0.3, -0.55, 0.3, 0.1, 0.8, -18);
  return orbGround($, M, p, O, "#2F8CFF", 0.3) + orbPart($, M, t, O, m);
}
