function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const M = motion($, t);
  const tin = $.beat("in", 0.15), a = at$($, p.x, p.y), b = at$($, p.toX, p.toY), g = p.gesture;
  const ink = p.tone === "dark" ? "#111318" : "#FFFFFF", r = 40 * k;
  // When it is down, and where: a tap is a quick contact; a hold stays; a swipe travels fast and coasts.
  const t0 = tin + 0.6, downs = g === "double tap" ? [[t0, t0 + 0.12], [t0 + 0.3, t0 + 0.42]] : g === "hold" ? [[t0, t0 + 1.2]] : g === "swipe" ? [[t0, t0 + 0.6]] : [[t0, t0 + 0.16]];
  let down = 0;
  downs.forEach(function (d) { down = Math.max(down, $.seg(t, d[0] - 0.14, d[0]) * (1 - $.seg(t, d[1], d[1] + 0.16))); });
  const sw = g === "swipe" ? 1 - Math.pow(1 - $.seg(t, t0 + 0.05, t0 + 0.6), 3) : 0, pos = [a[0] + (b[0] - a[0]) * sw, a[1] + (b[1] - a[1]) * sw];
  let s = "";
  const label = String(p.label || "");
  if (label) {
    const pressed = t > downs[0][0] + 0.08, f = { size: 40 * k, weight: 700 }, txt = pressed ? String(p.done || label) : label;
    const bw = Math.max($.measure(label, f), $.measure(String(p.done || ""), f)) + 96 * k, bh = 104 * k, pr = down;
    s += M.part("button", { at: tin, "in": "pop", dur: 0.45, out: "fade", box: { x: a[0] - bw / 2, y: a[1] - bh / 2, w: bw, h: bh } }, '<g transform="' + $.tf({ s: 1 - 0.05 * pr, ox: a[0], oy: a[1] }) + '">' + $.rect(a[0] - bw / 2, a[1] - bh / 2, bw, bh, { r: bh / 2, fill: pressed ? c.accent : c.surface, stroke: pressed ? c.accent : c.line, sw: 2 * k, shadow: "lg" }) + textMid($, txt, Object.assign({}, f, { x: a[0], cy: a[1], anchor: "middle", fill: pressed ? $.on(c.accent) : c.fg })) + "</g>");
  }
  let m = "";
  downs.forEach(function (d) { const q = $.clamp((t - d[0]) / 0.5); if (q > 0 && q < 1) m += $.circle(a[0], a[1], r * (0.9 + 1.5 * q), { stroke: ink, sw: 4 * k * (1 - q), op: 0.8 * (1 - q) }); });
  if (g === "hold" && t > t0 && t < t0 + 1.2) m += $.ring(a[0], a[1], r * 1.5, $.seg(t, t0, t0 + 1.2), { color: c.accent, sw: 6 * k });
  if (g === "swipe" && sw > 0 && sw < 1) { const gid = $.uid("tw"); $.def('<linearGradient id="' + gid + '" gradientUnits="userSpaceOnUse" x1="' + $.fx(a[0]) + '" y1="' + $.fx(a[1]) + '" x2="' + $.fx(pos[0]) + '" y2="' + $.fx(pos[1]) + '"><stop offset="0" stop-color="' + ink + '" stop-opacity="0"/><stop offset="1" stop-color="' + ink + '" stop-opacity="0.4"/></linearGradient>'); m += '<line x1="' + $.fx(a[0]) + '" y1="' + $.fx(a[1]) + '" x2="' + $.fx(pos[0]) + '" y2="' + $.fx(pos[1]) + '" stroke="url(#' + gid + ')" stroke-width="' + $.fx(r * 1.3) + '" stroke-linecap="round"/>'; }
  if (down > 0) m += $.circle(pos[0], pos[1], r * (1.3 - 0.3 * down), { fill: $.rgba(ink, 0.28 * down), stroke: $.rgba(ink, 0.85 * down), sw: 3.5 * k });
  s += $.g({ extra: videoShadow($, 30 * k) }, M.part("touch", { "in": "none", out: "fade" }, m));
  downs.forEach(function (d) { if (t >= d[0]) $.pop(t, d[0]); });
  return s;
}
