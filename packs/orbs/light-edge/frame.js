function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed, O = orbPlace($, p), R = O.R, cx = O.cx, cy = O.cy;
  var m = orbShade($, O, [[0, "#1B1D2A"], [0.6, "#0B0C13"], [1, "#030306"]], -0.2, -0.3), P = 2 * Math.PI * R, fid = $.uid("le");
  $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="' + $.fx(cx - R * 1.5) + '" y="' + $.fx(cy - R * 1.5) + '" width="' + $.fx(R * 3) + '" height="' + $.fx(R * 3) + '"><feGaussianBlur stdDeviation="' + $.fx(R * 0.045) + '"/></filter>');
  var arc = function (col, head, len, sw, op) { return '<circle cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" r="' + $.fx(R) + '" fill="none" stroke="' + col + '" stroke-opacity="' + op + '" stroke-width="' + $.fx(sw) + '" stroke-linecap="round" stroke-dasharray="' + $.fx(P * len) + " " + $.fx(P * (1 - len)) + '" stroke-dashoffset="' + $.fx(-P * ((((head - len) % 1) + 1) % 1)) + '" transform="rotate(-90 ' + $.fx(cx) + " " + $.fx(cy) + ')"/>'; };
  var h1 = tt * 0.32, h2 = tt * 0.32 + 0.5 + Math.sin(tt * 0.7) * 0.08, glow = "", core = "";
  [["#A45CFF", h1], ["#35E0FF", h2]].forEach(function (q) {
    // A trail: shorter, fainter arcs behind the head.
    for (var i = 4; i >= 1; i--) glow += arc(q[0], q[1], 0.06 + 0.06 * i, R * 0.05, (0.5 / i).toFixed(2));
    core += arc(q[0], q[1], 0.16, R * 0.022, "1") + arc("#FFFFFF", q[1], 0.05, R * 0.012, "0.9");
  });
  m += '<g filter="url(#' + fid + ')">' + glow + "</g>" + glow + core;
  // The light the arcs throw onto the ball itself.
  m += inOrb($, O, bloom($, cx + Math.cos(h1 * 6.283 - Math.PI / 2) * R, cy + Math.sin(h1 * 6.283 - Math.PI / 2) * R, R * 0.7, "#A45CFF", 0.5) + bloom($, cx + Math.cos(h2 * 6.283 - Math.PI / 2) * R, cy + Math.sin(h2 * 6.283 - Math.PI / 2) * R, R * 0.7, "#35E0FF", 0.5));
  return orbGround($, M, p, O, "#6B5CFF", 0.22) + orbPart($, M, t, O, m);
}
