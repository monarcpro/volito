function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed, O = orbPlace($, p), R = O.R, cx = O.cx, cy = O.cy;
  var pal = { violet: ["#12062E", "#4B1FA8", "#B05CFF", "#FFC2F0"], teal: ["#03161E", "#0B6B7A", "#35D6C8", "#D6FFF5"], amber: ["#1A0A03", "#8A3A0C", "#F29A3A", "#FFE9BF"], brand: [c.ink, $.mix(c.ink, c.accent, 0.6), c.accent, $.mix(c.accent2, "#FFFFFF", 0.5)] }[p.hue] || ["#12062E", "#4B1FA8", "#B05CFF", "#FFC2F0"];
  var m = '<circle cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" r="' + $.fx(R) + '" fill="' + pal[0] + '"/>';
  // Bands: noise stretched far along the equator and slid sideways, so the planet reads as turning.
  var bands = orbNoise($, O, { fx: 0.0008, fy: 0.011, oct: 3, seed: 13, dx: tt * 70 * k, ramp: [pal[0], pal[1], pal[2], pal[1], pal[3], pal[1]], gain: 2.6, bias: -0.5 }) + orbNoise($, O, { fx: 0.004, fy: 0.006, oct: 3, seed: 29, dx: tt * 52 * k, ramp: ["#000000", pal[2]], gain: 2.0, bias: -0.5, op: 0.4, blend: "screen" });
  var stars = ""; for (var i = 0; i < 40; i++) { var a = $.hash(i * 3.7) * 6.283, r = Math.sqrt($.hash(i * 8.3)) * R * 0.94; stars += '<circle cx="' + $.fx(cx + Math.cos(a) * r) + '" cy="' + $.fx(cy + Math.sin(a) * r) + '" r="' + $.fx((0.8 + 1.5 * $.hash(i * 2.1)) * k) + '" fill="#FFFFFF" opacity="' + $.fx(0.25 + 0.6 * Math.abs(Math.sin(tt * (0.5 + $.hash(i)) + i))) + '"/>'; }
  m += inOrb($, O, '<g transform="rotate(-14 ' + $.fx(cx) + " " + $.fx(cy) + ')" style="isolation:isolate">' + bands + "</g>" + stars);
  // The night side, the atmosphere, and a split of colour at the limb.
  m += orbShade($, O, [[0, "#FFFFFF", 0.3], [0.4, "#FFFFFF", 0], [0.72, "#000000", 0.35], [1, "#000000", 0.92]], -0.35, -0.35) + orbRim($, O, pal[3], 0.5, 0.9);
  m += '<circle cx="' + $.fx(cx - 2 * k) + '" cy="' + $.fx(cy) + '" r="' + $.fx(R) + '" fill="none" stroke="#FF5E8A" stroke-opacity="0.5" stroke-width="' + $.fx(2 * k) + '"/><circle cx="' + $.fx(cx + 2 * k) + '" cy="' + $.fx(cy) + '" r="' + $.fx(R) + '" fill="none" stroke="#5EC8FF" stroke-opacity="0.5" stroke-width="' + $.fx(2 * k) + '"/>' + orbSpec($, O, -0.4, -0.46, 0.22, 0.09, 0.7, -30);
  var ring = "", front = "";
  if (p.ring) { var rr = '<ellipse cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" rx="' + $.fx(R * 1.55) + '" ry="' + $.fx(R * 0.3) + '" fill="none" stroke="' + pal[3] + '" stroke-opacity="0.5" stroke-width="' + $.fx(R * 0.05) + '" transform="rotate(-14 ' + $.fx(cx) + " " + $.fx(cy) + ')"/>', hid = $.uid("cr"); $.def('<clipPath id="' + hid + '"><rect x="' + $.fx(cx - R * 2) + '" y="' + $.fx(cy) + '" width="' + $.fx(R * 4) + '" height="' + $.fx(R * 2) + '" transform="rotate(-14 ' + $.fx(cx) + " " + $.fx(cy) + ')"/></clipPath>'); ring = rr; front = '<g clip-path="url(#' + hid + ')">' + rr + "</g>"; }
  return orbGround($, M, p, O, pal[2], 0.3) + orbPart($, M, t, O, ring + m + front);
}
