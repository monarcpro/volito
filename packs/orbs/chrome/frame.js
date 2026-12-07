function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed, O = orbPlace($, p), R = O.R, cx = O.cx, cy = O.cy;
  var sway = Math.sin(tt * 0.4) * 0.12, m = orbShade($, O, [[0, "#FFFFFF"], [0.35, "#B9C0CC"], [0.75, "#4A505C"], [1, "#0B0C10"]], -0.3 + sway, -0.45);
  // What a mirror ball shows: sky above, a dark horizon band squeezed toward the middle, the floor below.
  var env = '<ellipse cx="' + $.fx(cx) + '" cy="' + $.fx(cy - R * 0.55) + '" rx="' + $.fx(R * 1.1) + '" ry="' + $.fx(R * 0.62) + '" fill="' + $.gradient([[0, "#FFFFFF", 0.95], [0.6, "#DDE3EC", 0.8], [1, "#8B93A1", 0.2]], { angle: 90 }) + '"/>';
  env += '<ellipse cx="' + $.fx(cx + sway * R * 0.3) + '" cy="' + $.fx(cy + R * 0.12) + '" rx="' + $.fx(R * 1.2) + '" ry="' + $.fx(R * 0.2) + '" fill="#07080B" opacity="0.92"/>';
  env += '<ellipse cx="' + $.fx(cx) + '" cy="' + $.fx(cy + R * 0.82) + '" rx="' + $.fx(R * 0.95) + '" ry="' + $.fx(R * 0.42) + '" fill="' + $.gradient([[0, "#5C6472", 0.2], [1, "#C3CAD6", 0.85]], { angle: 90 }) + '"/>';
  // The key light: a soft box, curved by the ball.
  env += '<ellipse cx="' + $.fx(cx - R * 0.34 + sway * R) + '" cy="' + $.fx(cy - R * 0.5) + '" rx="' + $.fx(R * 0.3) + '" ry="' + $.fx(R * 0.17) + '" fill="#FFFFFF" transform="rotate(-24 ' + $.fx(cx - R * 0.34) + " " + $.fx(cy - R * 0.5) + ')"/>';
  var fid = $.uid("ch"); $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="' + $.fx(cx - R * 1.3) + '" y="' + $.fx(cy - R * 1.3) + '" width="' + $.fx(R * 2.6) + '" height="' + $.fx(R * 2.6) + '"><feGaussianBlur stdDeviation="' + $.fx(R * 0.035) + '"/></filter>');
  m += inOrb($, O, '<g filter="url(#' + fid + ')">' + env + "</g>") + orbRim($, O, "#000000", 0.75, 0.78) + orbSpec($, O, -0.36 + sway, -0.52, 0.12, 0.07, 1, -24);
  return orbGround($, M, p, O, "#9FB4D8", 0.22) + orbPart($, M, t, O, m);
}
