function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, L = Number(p.loop) || 4, sx = (W * Number(p.x)) / 100, sy = (H * Number(p.y)) / 100, sp = (W * Number(p.spread)) / 100, rise = (H * Number(p.rise)) / 100, st = Number(p.strength);
  let s;
  if ($.media && $.media.image) s = $.image("image", 0, 0, W, H, { fit: "cover" });
  else {
    // A cup on a table by a window, standing in for your still.
    const cw = sp * 1.5, chh = cw * 0.8, cy0 = sy + 10 * k, dark = "#1B1512";
    s = $.rect(0, 0, W, H, { fill: $.gradient([[0, "#2B211C"], [0.55, "#3A2A22"], [1, "#17110E"]], { angle: 180 }) }) + $.rect(0, 0, W, H, { fill: $.gradient([[0, "#FFD9A0", 0.34], [1, "#FFD9A0", 0]], { radial: true, cx: 0.78, cy: 0.2, r: 0.7 }) });
    s += $.rect(0, cy0 + chh * 0.92, W, H, { fill: $.gradient([[0, "#4A3528"], [1, "#221812"]], { angle: 180 }) });
    s += '<ellipse cx="' + $.fx(sx) + '" cy="' + $.fx(cy0 + chh * 1.02) + '" rx="' + $.fx(cw * 0.95) + '" ry="' + $.fx(cw * 0.16) + '" fill="' + dark + '" opacity="0.6"/>';
    s += '<path d="M' + $.fx(sx - cw / 2) + " " + $.fx(cy0) + "L" + $.fx(sx - cw * 0.38) + " " + $.fx(cy0 + chh) + "H" + $.fx(sx + cw * 0.38) + "L" + $.fx(sx + cw / 2) + " " + $.fx(cy0) + 'Z" fill="#E9E1D6"/>';
    s += '<path d="M' + $.fx(sx + cw * 0.46) + " " + $.fx(cy0 + chh * 0.22) + "q" + $.fx(cw * 0.34) + " " + $.fx(chh * 0.2) + " " + $.fx(-cw * 0.07) + " " + $.fx(chh * 0.46) + '" fill="none" stroke="#E9E1D6" stroke-width="' + $.fx(cw * 0.09) + '"/>';
    s += '<ellipse cx="' + $.fx(sx) + '" cy="' + $.fx(cy0) + '" rx="' + $.fx(cw / 2) + '" ry="' + $.fx(cw * 0.1) + '" fill="#3B2417" stroke="#F4EEE6" stroke-width="' + $.fx(4 * k) + '"/>';
  }
  // The steam: wisps a loop apart in phase, each a soft ribbon that rises, bends, widens and thins away.
  const blur = $.uid("cg"), n = 6;
  $.def('<filter id="' + blur + '" x="-60%" y="-20%" width="220%" height="140%"><feGaussianBlur stdDeviation="' + $.fx(Math.max(4, sp * 0.1)) + '"/></filter>');
  let wisps = "";
  for (let i = 0; i < n; i++) {
    const u = (((t / L + i / n) % 1) + 1) % 1, x0 = sx + ($.hash(i * 3.1) - 0.5) * sp * 0.7, top = sy - rise * u, ph = $.hash(i * 5.7) * 6, w = sp * (0.12 + 0.5 * u);
    let d = "";
    for (let j = 0; j <= 10; j++) { const v = j / 10, yy = sy - (sy - top) * v, xx = x0 + Math.sin(v * 4 + ph + u * 3) * sp * 0.34 * v + Math.sin(v * 9 + ph * 2) * sp * 0.1 * v; d += (j ? "L" : "M") + $.fx(xx) + " " + $.fx(yy); }
    wisps += '<path d="' + d + '" fill="none" stroke="#FFFFFF" stroke-linecap="round" stroke-linejoin="round" stroke-width="' + $.fx(w) + '" opacity="' + $.fx(0.34 * st * Math.sin(Math.PI * u)) + '"/>';
  }
  return s + '<g filter="url(#' + blur + ')">' + wisps + "</g>";
}
