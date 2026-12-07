function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed, O = orbPlace($, p), R = O.R, cx = O.cx, cy = O.cy;
  var m = orbShade($, O, [[0, "#FFFFFF", 0.02], [0.6, "#BFE0FF", 0.05], [1, "#FFFFFF", 0.14]], -0.3, -0.3);
  // Bands of colour: off-centre rings in different hues, turning at different speeds, strongest at the rim.
  var hues = ["#FF5E9A", "#FFD24A", "#5EE0A0", "#5EA8FF", "#B46BFF", "#FF8A4A"], bands = "";
  hues.forEach(function (h, i) { var ang = tt * (0.22 + i * 0.05) + i * 1.05, ox = Math.cos(ang) * R * 0.2, oy = Math.sin(ang) * R * 0.2; bands += '<circle cx="' + $.fx(cx + ox) + '" cy="' + $.fx(cy + oy) + '" r="' + $.fx(R * (0.82 + 0.03 * i)) + '" fill="none" stroke="' + h + '" stroke-width="' + $.fx(R * 0.13) + '" stroke-opacity="0.5" style="mix-blend-mode:screen"/>'; });
  var fid = $.uid("tf"); $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="' + $.fx(cx - R * 1.3) + '" y="' + $.fx(cy - R * 1.3) + '" width="' + $.fx(R * 2.6) + '" height="' + $.fx(R * 2.6) + '"><feGaussianBlur stdDeviation="' + $.fx(R * 0.05) + '"/></filter>');
  m += inOrb($, O, '<g filter="url(#' + fid + ')" style="isolation:isolate">' + bands + "</g>") + orbRim($, O, "#FFFFFF", 0.55, 0.9);
  m += orbSpec($, O, -0.42, -0.46, 0.2, 0.09, 0.9, -34) + orbSpec($, O, 0.4, 0.44, 0.12, 0.05, 0.5, -34) + '<circle cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" r="' + $.fx(R) + '" fill="none" stroke="#FFFFFF" stroke-opacity="0.5" stroke-width="' + $.fx(1.5 * k) + '"/>';
  return orbGround($, M, p, O, "#9FB4FF", 0.16) + orbPart($, M, t, O, m);
}
