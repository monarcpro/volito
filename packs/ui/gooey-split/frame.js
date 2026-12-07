function frame(t, $) {
  const p = $.data, k = $.k, W = $.W, H = $.H, M = motion($, t), tin = $.beat("in", 0.15), V = videoColors($), col = p.color || V.accent, sc = Number(p.size);
  const cx = (W * Number(p.x)) / 100, cy = (H * Number(p.y)) / 100, r = 22 * k * sc, gap = 74 * k * sc, D = $.dur, u = Math.max(0, t - tin), span = Math.max(2.4, D - tin - 0.6);
  // Four acts, as shares of the time there is: apart, whirl, rest, together.
  const split = $.E.inOut3($.seg(u, span * 0.04, span * 0.22)), whirl = $.E.inOut2($.seg(u, span * 0.3, span * 0.62)), join = $.E.inOut3($.seg(u, span * 0.78, span * 0.96)), out = split * (1 - join);
  const ang = whirl * Number(p.turns) * Math.PI * 2, speed = Math.sin(Math.PI * $.seg(u, span * 0.3, span * 0.62)), id = $.uid("go");
  $.def('<filter id="' + id + '" x="-60%" y="-200%" width="220%" height="500%"><feGaussianBlur stdDeviation="' + $.fx(11 * k * sc) + '"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 24 -10"/></filter>');
  let m = "";
  [-1, 0, 1].forEach(function (j) {
    // Each dot, and behind it where it was a moment ago: fast, they smear into an arc.
    const trail = Math.round(1 + speed * 9);
    for (let q = trail; q >= 0; q--) { const a = ang - q * 0.07 * speed, d = j * gap * out, rr = r * (1 + 0.25 * (1 - out) * (j === 0 ? 1 : 0)) * (1 - q * 0.05); m += '<circle cx="' + $.fx(cx + Math.cos(a) * d) + '" cy="' + $.fx(cy + Math.sin(a) * d) + '" r="' + $.fx(Math.max(1, rr)) + '" fill="' + col + '"/>'; }
  });
  return M.part("dots", { at: tin, in: "pop", dur: 0.4, out: "fade", box: { x: cx - gap - r, y: cy - gap - r, w: (gap + r) * 2, h: (gap + r) * 2 } }, '<g filter="url(#' + id + ')">' + m + "</g>");
}
