function frame(t, $) {
  const p = $.data, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const n = p.density === "light" ? 70 : p.density === "heavy" ? 300 : 160;
  let far = "", near = "";
  for (let i = 0; i < n; i++) {
    // Depth sets everything at once: a near flake is bigger, faster, softer and fainter.
    const d = $.hash(i * 2.71 + 1), z = d * d, r = (1.6 + 7 * z) * k, sp = (0.06 + 0.16 * z), span = H + r * 4;
    const y = ((($.hash(i * 9.37 + 2) + tt * sp) % 1) + 1) % 1 * span - r * 2, sway = Math.sin(tt * (0.6 + 0.8 * $.hash(i * 4.1)) + i) * (10 + 26 * z) * k;
    const x = ((($.hash(i * 5.53 + 3) + (y / H) * p.wind * 0.18 * (0.5 + z)) % 1) + 1) % 1 * W + sway;
    let op = 0.9 - 0.45 * z;
    if (p.clear) { const cdx = (x - W / 2) / (W * 0.34), cdy = (y - H * 0.46) / (H * 0.4), cc = cdx * cdx + cdy * cdy; op *= Math.min(1, 0.12 + cc * 0.9); }
    if (op < 0.03) continue;
    const m = '<circle cx="' + $.fx(x) + '" cy="' + $.fx(y) + '" r="' + $.fx(r) + '" fill="#FFFFFF" opacity="' + $.fx(op) + '"/>';
    if (z > 0.45) near += m; else far += m;
  }
  const fid = $.uid("sn");
  $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><feGaussianBlur stdDeviation="' + $.fx(2.6 * k) + '"/></filter>');
  return M.part("snow", { in: "fade", dur: 0.8, out: "fade", vary: false }, far + '<g filter="url(#' + fid + ')">' + near + "</g>");
}
