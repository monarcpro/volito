function frame(t, $) {
  const p = $.data, k = $.k, M = motion($, t), tin = $.beat("in", 0.2), b = boxOf($, p.x - p.w / 2, p.y - p.h / 2, p.w, p.h), cx = b.x + b.w / 2, cy = b.y + b.h / 2, col = inkOf($, p.color);
  let s = M.part("ring", { at: tin, in: "none", out: "fade" }, $.ink(t, tin, $.hand.circle(cx, cy, b.w / 2, b.h / 2, { turns: 1.14, rough: 3 * k, boil: t }), { color: "rgba(0,0,0,0.4)", sw: 13 * k, dur: 0.55 }), $.ink(t, tin, $.hand.circle(cx, cy, b.w / 2, b.h / 2, { turns: 1.14, rough: 3 * k, boil: t }), { color: col, sw: 8 * k, dur: 0.55 }));
  // The chip sits where there is most room; it jumps on every tick.
  const n = Math.round(p.from), every = Number(p.every), t0 = tin + 0.5, i = Math.floor((t - t0) / every), zero = t0 + n * every, word = String(p.label || "");
  if (t >= t0 && (i < n || word)) {
    const side = roomy($, cx, cy), str = i < n ? String(n - i) : word, at = i < n ? t0 + i * every : zero, size = (i < n ? 74 : 56) * k, dx = side === "left" ? -b.w / 2 - 80 * k : side === "right" ? b.w / 2 + 80 * k : 0, dy = side === "above" ? -b.h / 2 - 70 * k : side === "below" ? b.h / 2 + 70 * k : 0;
    const tag = tagAt($, str, cx + dx, cy + dy, col, size / k);
    s += M.part("chip", { at: t0, in: "none", out: "fade", box: tag.box }, $.g({ transform: $.tf({ s: 0.6 + 0.4 * Math.min(1.15, $.pop(t, at)), ox: tag.box.x + tag.box.w / 2, oy: tag.box.y + tag.box.h / 2 }) }, tag.markup));
  }
  return s;
}
