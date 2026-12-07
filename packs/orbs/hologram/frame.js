function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed, O = orbPlace($, p), R = O.R, cx = O.cx, cy = O.cy;
  var col = p.color || "#7FD4FF", q = Math.floor(t * 24), flick = $.hash(q * 0.37) > 0.93 ? 0.55 : 1, lines = "", turn = tt * 0.5;
  var m = orbShade($, O, [[0, col, 0.2], [0.7, col, 0.06], [1, col, 0.3]], 0, 0);
  // Latitudes: flat ellipses. Longitudes: ellipses whose width follows the turn.
  for (var i = 1; i < 8; i++) { var la = -Math.PI / 2 + (i / 8) * Math.PI, y = cy + Math.sin(la) * R, rx = Math.cos(la) * R; lines += '<ellipse cx="' + $.fx(cx) + '" cy="' + $.fx(y) + '" rx="' + $.fx(rx) + '" ry="' + $.fx(rx * 0.16) + '" fill="none" stroke="' + col + '" stroke-opacity="0.5" stroke-width="' + $.fx(1.5 * k) + '"/>'; }
  for (var j = 0; j < 6; j++) { var lo = turn + (j / 6) * Math.PI, w = Math.abs(Math.cos(lo)) * R; lines += '<ellipse cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" rx="' + $.fx(Math.max(1, w)) + '" ry="' + $.fx(R) + '" fill="none" stroke="' + col + '" stroke-opacity="' + $.fx(0.2 + 0.4 * Math.abs(Math.sin(lo))) + '" stroke-width="' + $.fx(1.5 * k) + '"/>'; }
  // The scan: a bright ring that climbs from the bottom to the top and starts again.
  var u = ((tt * 0.22) % 1 + 1) % 1, sl = Math.PI / 2 - u * Math.PI, sy = cy + Math.sin(sl) * R, srx = Math.cos(sl) * R;
  lines += '<ellipse cx="' + $.fx(cx) + '" cy="' + $.fx(sy) + '" rx="' + $.fx(srx) + '" ry="' + $.fx(srx * 0.16) + '" fill="' + $.rgba(col, 0.18) + '" stroke="#FFFFFF" stroke-opacity="0.9" stroke-width="' + $.fx(3 * k) + '"/>';
  m += lines + orbRim($, O, col, 0.7, 0.8);
  // Scanlines across it all.
  var sl2 = ""; for (var r = 0; r < 40; r++) sl2 += '<rect x="' + $.fx(cx - R) + '" y="' + $.fx(cy - R + (r / 40) * 2 * R + ((tt * 14 * k) % ((2 * R) / 40))) + '" width="' + $.fx(2 * R) + '" height="' + $.fx(R / 55) + '" fill="#000000" opacity="0.22"/>';
  m += inOrb($, O, sl2);
  var base = '<ellipse cx="' + $.fx(cx) + '" cy="' + $.fx(cy + R * 1.18) + '" rx="' + $.fx(R * 0.7) + '" ry="' + $.fx(R * 0.08) + '" fill="' + $.gradient([[0, col, 0.7], [1, col, 0]], { radial: true }) + '"/>';
  return orbGround($, M, p, O, col, 0.3) + M.part("ground", { "in": "none", out: "none", vary: false }, base) + orbPart($, M, t, O, '<g opacity="' + flick + '">' + m + "</g>");
}
