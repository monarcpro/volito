function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, at = $.beat("burst", 0.2), dt = t - at, V = videoColors($);
  if (dt < 0) return "";
  const n = Math.round(p.count), pw = Number(p.power), sz = Number(p.size), cols = [V.accent, V.accent2, "#FFFFFF", c.green, $.mix(V.accent, "#FFFFFF", 0.5), $.mix(V.accent2, "#000000", 0.2)];
  const L = Math.max(W, H), g = L * 0.85, drag = 1.5;
  let s = "";
  for (let i = 0; i < n; i++) {
    const h = function (q) { return $.hash(i * 12.9898 + q * 78.233 + Number(p.seed) * 3.71); };
    let x0, y0, a, sp;
    if (p.from === "top") { x0 = W * h(1); y0 = -40 * k; a = Math.PI / 2 + (h(2) - 0.5) * 0.6; sp = L * 0.25 * h(3); }
    else if (p.from === "center") { x0 = W / 2; y0 = H * 0.55; a = -Math.PI / 2 + (h(2) - 0.5) * 2.6; sp = L * (0.7 + 0.9 * h(3)) * pw; }
    else { const left = i % 2 === 0; x0 = left ? -20 * k : W + 20 * k; y0 = H * 0.98; a = (left ? -1.05 : -2.09) + (h(2) - 0.5) * 0.8; sp = L * (0.9 + 1.1 * h(3)) * pw; }
    const late = p.from === "top" ? h(8) * 1.6 : h(8) * 0.12, u = dt - late;
    if (u < 0) continue;
    // Thrown, slowed by the air, pulled down; it sways as it falls.
    const e = (1 - Math.exp(-drag * u)) / drag, x = x0 + Math.cos(a) * sp * e + Math.sin(u * (2 + h(4) * 3) + h(5) * 6) * 26 * k, y = y0 + Math.sin(a) * sp * e + g * (u - e) / drag * 1.6;
    if (x < -30 * k || x > W + 30 * k || y > H + 30 * k || y < -60 * k) continue;
    const w = (10 + 14 * h(6)) * k * sz, hh = w * (h(7) < 0.35 ? 0.45 : h(7) < 0.7 ? 1 : 0.3), flip = Math.cos(u * (5 + 9 * h(9)) + h(10) * 6), rot = u * (120 + 400 * h(11)) * (h(12) < 0.5 ? -1 : 1);
    const tf = "translate(" + $.fx(x) + " " + $.fx(y) + ") rotate(" + $.fx(rot) + ") scale(1 " + $.fx(Math.max(0.12, Math.abs(flip))) + ")", fill = flip < 0 ? $.mix(cols[i % cols.length], "#000000", 0.25) : cols[i % cols.length];
    s += h(7) > 0.86 ? '<circle r="' + $.fx(w * 0.4) + '" fill="' + fill + '" transform="' + tf + '"/>' : '<rect x="' + $.fx(-w / 2) + '" y="' + $.fx(-hh / 2) + '" width="' + $.fx(w) + '" height="' + $.fx(hh) + '" rx="' + $.fx(1.5 * k) + '" fill="' + fill + '" transform="' + tf + '"/>';
  }
  return s;
}
