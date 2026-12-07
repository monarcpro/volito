function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed, O = orbPlace($, p), R = O.R, cx = O.cx, cy = O.cy;
  var col = p.color || "#35E06A", N = 72, pts = [];
  for (var i = 0; i < N; i++) { var a = (i / N) * Math.PI * 2, r = R * (1 + 0.06 * Math.sin(a * 3 + tt * 1.1) + 0.045 * Math.sin(a * 5 - tt * 1.5 + 1) + 0.03 * Math.sin(a * 2 + tt * 0.7 + 2)); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  var d = $.smooth(pts, true), gid = $.uid("go"), cid = $.uid("gc");
  $.def('<radialGradient id="' + gid + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" r="' + $.fx(R * 1.1) + '" fx="' + $.fx(cx - R * 0.32) + '" fy="' + $.fx(cy - R * 0.42) + '"><stop offset="0" stop-color="' + $.mix(col, "#FFFFFF", 0.6) + '"/><stop offset="0.45" stop-color="' + col + '"/><stop offset="0.85" stop-color="' + $.mix(col, "#000000", 0.5) + '"/><stop offset="1" stop-color="' + $.mix(col, "#000000", 0.78) + '"/></radialGradient>');
  $.def('<clipPath id="' + cid + '"><path d="' + d + '"/></clipPath>');
  var m = '<path d="' + d + '" fill="url(#' + gid + ')"/>';
  // Light coming through the far side, and the wet highlights.
  m += '<g clip-path="url(#' + cid + ')">' + bloom($, cx + R * 0.3, cy + R * 0.5, R * 0.7, $.mix(col, "#FFFF9A", 0.5), 0.5) + "</g>";
  var hs = Math.sin(tt * 0.8) * 0.05;
  m += orbSpec($, O, -0.34 + hs, -0.5, 0.3, 0.12, 0.95, -26) + orbSpec($, O, -0.5 + hs, -0.18, 0.06, 0.12, 0.7, 10) + orbSpec($, O, 0.3, 0.52, 0.16, 0.05, 0.4, -30);
  return orbGround($, M, p, O, col, 0.3) + orbPart($, M, t, O, m);
}
