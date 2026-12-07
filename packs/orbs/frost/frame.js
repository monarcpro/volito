function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed, O = orbPlace($, p), R = O.R, cx = O.cx, cy = O.cy;
  var u = $.E.out3($.seg(t, 0.6, 0.6 + p.freezeFor)), m = orbShade($, O, [[0, "#DDF4FF"], [0.4, "#6FB8F0"], [0.8, "#1D5FA8"], [1, "#07244F"]], -0.3, -0.4);
  // Frost: feathery noise, let through only in a ring that widens from the rim inward.
  var mid = $.uid("fm"), inner = 1 - 0.62 * u;
  $.def('<radialGradient id="' + mid + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" r="' + $.fx(R) + '"><stop offset="' + Math.max(0, inner - 0.22).toFixed(3) + '" stop-color="#000000"/><stop offset="' + Math.min(0.999, inner).toFixed(3) + '" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFFFFF"/></radialGradient>');
  var mk = $.uid("fk"); $.def('<mask id="' + mk + '" maskUnits="userSpaceOnUse" x="' + $.fx(cx - R) + '" y="' + $.fx(cy - R) + '" width="' + $.fx(R * 2) + '" height="' + $.fx(R * 2) + '"><circle cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" r="' + $.fx(R) + '" fill="url(#' + mid + ')"/></mask>');
  var frost = orbNoise($, O, { kind: "turbulence", fx: 0.009, fy: 0.009, oct: 4, seed: 19, ramp: ["#2C73C0", "#6FB8F0", "#BFE4FF", "#FFFFFF"], gain: 2.4, bias: -0.42, op: 0.86 });
  // Crystals: fine lines from the rim inward, as long as the frost has reached.
  var cr = ""; for (var i = 0; i < 46; i++) { var a = $.hash(i * 2.9) * 6.283, len = R * (0.1 + 0.5 * $.hash(i * 7.3)) * u, x1 = cx + Math.cos(a) * R, y1 = cy + Math.sin(a) * R, bend = ($.hash(i * 4.1) - 0.5) * 0.5; cr += '<line x1="' + $.fx(x1) + '" y1="' + $.fx(y1) + '" x2="' + $.fx(x1 - Math.cos(a + bend) * len) + '" y2="' + $.fx(y1 - Math.sin(a + bend) * len) + '" stroke="#FFFFFF" stroke-opacity="0.5" stroke-width="' + $.fx(1.5 * k) + '"/>'; }
  m += '<g mask="url(#' + mk + ')">' + frost + cr + "</g>";
  var sp = ""; for (var j = 0; j < 26; j++) { var a2 = $.hash(j * 5.1) * 6.283, r2 = R * (inner + (1 - inner) * $.hash(j * 9.7)) * 0.97, tw = Math.max(0, Math.sin(tt * (1 + $.hash(j) * 2) + j * 3)); sp += '<circle cx="' + $.fx(cx + Math.cos(a2) * r2) + '" cy="' + $.fx(cy + Math.sin(a2) * r2) + '" r="' + $.fx((1.5 + 3 * tw) * k) + '" fill="#FFFFFF" opacity="' + $.fx(tw * u) + '"/>'; }
  m += inOrb($, O, sp) + orbShade($, O, [[0, "#FFFFFF", 0.3], [0.45, "#FFFFFF", 0], [0.8, "#07244F", 0.25], [1, "#041530", 0.7]], -0.3, -0.4) + orbSpec($, O, -0.36, -0.48, 0.24, 0.1, 0.8, -28) + orbRim($, O, "#E8F7FF", 0.45, 0.9);
  return orbGround($, M, p, O, "#6FB8F0", 0.3) + orbPart($, M, t, O, m);
}
