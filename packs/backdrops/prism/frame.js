function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#FFFFFF", b: "#FFFFFF", bg: "#05060A" });
  const cx = W * 0.36, cy = H * 0.5, S = Math.min(W, H) * 0.36, sway = 22 + Math.sin(tt * 0.35) * 5, L = Math.hypot(W, H);
  // The prism: an upright triangle. The beam enters its left face a third of the way up and leaves the right face.
  const tri = [[cx, cy - S * 0.62], [cx + S * 0.62, cy + S * 0.46], [cx - S * 0.62, cy + S * 0.46]], inP = [cx - S * 0.31, cy - S * 0.08], outP = [cx + S * 0.33, cy - S * 0.04];
  const hues = p.palette === "brand" ? [c.accent, $.mix(c.accent, c.accent2, 0.5), c.accent2, $.mix(c.accent2, c.fg, 0.5)] : ["#FF3B30", "#FF9500", "#FFD60A", "#34C759", "#32ADE6", "#5E5CE6", "#AF52DE"];
  const fid = $.uid("pr");
  $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="' + $.fx(-W * 0.2) + '" y="' + $.fx(-H * 0.2) + '" width="' + $.fx(W * 1.4) + '" height="' + $.fx(H * 1.4) + '"><feGaussianBlur stdDeviation="' + $.fx(7 * k) + '"/></filter>');
  let fan = "";
  hues.forEach(function (h, i) { const a0 = (-0.34 + ((i - 0.1) / hues.length) * 0.7 * p.spread), a1 = (-0.34 + ((i + 1.1) / hues.length) * 0.7 * p.spread); const gid = $.uid("pf"); $.def('<linearGradient id="' + gid + '" gradientUnits="userSpaceOnUse" x1="' + $.fx(outP[0]) + '" y1="0" x2="' + $.fx(outP[0] + L * 0.7) + '" y2="0"><stop offset="0" stop-color="' + h + '" stop-opacity="0.95"/><stop offset="1" stop-color="' + h + '" stop-opacity="0.2"/></linearGradient>'); fan += '<polygon points="' + $.fx(outP[0]) + "," + $.fx(outP[1]) + " " + $.fx(outP[0] + Math.cos(a0) * L) + "," + $.fx(outP[1] + Math.sin(a0) * L) + " " + $.fx(outP[0] + Math.cos(a1) * L) + "," + $.fx(outP[1] + Math.sin(a1) * L) + '" fill="url(#' + gid + ')" style="mix-blend-mode:screen"/>'; });
  const beam = '<line x1="' + $.fx(inP[0] - L) + '" y1="' + $.fx(inP[1] + L * 0.2) + '" x2="' + $.fx(inP[0]) + '" y2="' + $.fx(inP[1]) + '" stroke="' + T.a + '" stroke-width="' + $.fx(9 * k) + '" stroke-linecap="round"/>';
  const inside = '<line x1="' + $.fx(inP[0]) + '" y1="' + $.fx(inP[1]) + '" x2="' + $.fx(outP[0]) + '" y2="' + $.fx(outP[1]) + '" stroke="' + T.a + '" stroke-width="' + $.fx(9 * k) + '" stroke-opacity="0.5"/>';
  const glass = '<polygon points="' + tri.map(function (q) { return $.fx(q[0]) + "," + $.fx(q[1]); }).join(" ") + '" fill="' + $.rgba(T.a, 0.07) + '" stroke="' + $.rgba(T.a, 0.75) + '" stroke-width="' + $.fx(3 * k) + '" stroke-linejoin="round"/>' + '<polygon points="' + $.fx(tri[0][0]) + "," + $.fx(tri[0][1] + S * 0.16) + " " + $.fx(tri[1][0] - S * 0.2) + "," + $.fx(tri[1][1] - S * 0.07) + " " + $.fx(tri[2][0] + S * 0.2) + "," + $.fx(tri[2][1] - S * 0.07) + '" fill="none" stroke="' + $.rgba(T.a, 0.2) + '" stroke-width="' + $.fx(1.5 * k) + '" stroke-linejoin="round"/>' + bloom($, outP[0], outP[1], S * 0.5, "#FFFFFF", 0.35);
  const rig = '<g filter="url(#' + fid + ')" opacity="0.8">' + beam + '<g style="isolation:isolate">' + fan + "</g></g>" + beam + '<g style="isolation:isolate">' + fan + "</g>" + inside + glass;
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + '<g transform="rotate(' + $.fx(sway) + " " + $.fx(cx) + " " + $.fx(cy) + ')">' + rig + "</g>");
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
