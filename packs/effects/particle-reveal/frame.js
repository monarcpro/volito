function frame(t, $) {
  const p = $.data, k = $.k, W = $.W, H = $.H, D = $.dur, V = videoColors($), n = Math.round(p.count), veil = p.veil || "#06070A";
  const g = $.E.inOut3($.seg(t, 0.2, D * 0.62)), show = $.E.inOut2($.seg(t, D * 0.3, D * 0.72)), gone = $.seg(t, D * 0.62, D * 0.86);
  let s = "";
  if ($.media && $.media.image) s += $.image("image", 0, 0, W, H, { fit: "cover" });
  if (show < 1) s += $.rect(0, 0, W, H, { fill: veil, op: 1 - show });
  if (gone >= 1) return s;
  const cols = Math.max(1, Math.round(Math.sqrt((n * W) / H))), rows = Math.ceil(n / cols);
  let dots = "", trails = "";
  for (let i = 0; i < n; i++) {
    const h = function (q) { return $.hash(i * 9.173 + q * 31.7 + Number(p.seed) * 1.91); };
    // From anywhere, on a curl, to its own place on a loose grid.
    const tx = ((i % cols) + 0.5 + (h(1) - 0.5) * 0.7) * (W / cols), ty = (Math.floor(i / cols) + 0.5 + (h(2) - 0.5) * 0.7) * (H / rows);
    const sx = W * (h(3) * 1.4 - 0.2), sy = H * (h(4) * 1.4 - 0.2), lag = h(5) * 0.35, e = $.clamp((g - lag) / (1 - 0.35)), ee = e * e * (3 - 2 * e), sw = (1 - ee) * 90 * k;
    const at = function (q) { const a = (1 - q) * 5 + h(6) * 6; return [sx + (tx - sx) * q + Math.cos(a) * sw, sy + (ty - sy) * q + Math.sin(a) * sw + Math.sin(t * 1.3 + h(7) * 6) * 8 * k * (1 - q)]; };
    const a = at(ee), b = at(Math.max(0, ee - 0.05 * (1 - ee) - 0.01));
    if (a[0] < 0 || a[0] > W || a[1] < 0 || a[1] > H) continue;
    const r = (1.6 + 2.6 * h(8)) * k * (1 - gone);
    dots += "M" + $.fx(a[0]) + " " + $.fx(a[1]) + "h0.01";
    if (ee < 0.97 && b[0] > 0 && b[0] < W && b[1] > 0 && b[1] < H) trails += "M" + $.fx(b[0]) + " " + $.fx(b[1]) + "L" + $.fx(a[0]) + " " + $.fx(a[1]);
    if (i % 5 === 0) s += '<circle cx="' + $.fx(a[0]) + '" cy="' + $.fx(a[1]) + '" r="' + $.fx(r * 1.5) + '" fill="' + (p.tint || V.accent) + '"/>';
  }
  return s + $.path(trails, { stroke: p.tint || "#FFFFFF", sw: 1.6 * k, op: 0.55 * (1 - g) }) + $.path(dots, { stroke: p.tint || "#FFFFFF", sw: 5 * k * (1 - gone) + 0.01, op: 0.9 });
}
