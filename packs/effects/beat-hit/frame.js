function frame(t, $) {
  const p = $.data, k = $.k, W = $.W, H = $.H, V = videoColors($), first = $.beat("hit", 0.35), gap = Number(p.bpm) > 0 ? 60 / Number(p.bpm) : Number(p.every), st = Number(p.strength);
  // The hit we are in: the last one at or before now.
  const n = gap > 0 ? Math.floor((t - first) / gap) : 0, at = first + Math.max(0, n) * gap, dt = t - at;
  if (dt < 0 || dt > 0.9) return "";
  const col = p.tint || "#FFFFFF", flash = Math.pow(1 - $.seg(dt, 0, 0.16), 2), body = 1 - $.E.out3($.seg(dt, 0, 0.5));
  let s = "";
  if (flash > 0.01) s += $.rect(0, 0, W, H, { fill: col, op: 0.55 * flash * Math.min(1, st) });
  if (p.ring) { const g = $.E.out3($.seg(dt, 0, 0.7)); s += $.circle(W / 2, H / 2, Math.min(W, H) * (0.12 + 0.62 * g), { stroke: V.accent, sw: (26 * (1 - g) + 2) * k * st, op: 0.9 * (1 - g) }); }
  if (p.streaks && body > 0.01) {
    let d = "";
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + $.hash(i + n * 5.1) * 0.24, r0 = Math.max(W, H) * (0.5 + 0.1 * $.hash(i * 3.3 + n)), r1 = r0 + Math.max(W, H) * 0.3 * body;
      d += "M" + $.fx(W / 2 + Math.cos(a) * r0) + " " + $.fx(H / 2 + Math.sin(a) * r0 * (H / W + 0.3)) + "L" + $.fx(W / 2 + Math.cos(a) * r1) + " " + $.fx(H / 2 + Math.sin(a) * r1 * (H / W + 0.3));
    }
    s += $.path(d, { stroke: col, sw: 5 * k * st, op: 0.5 * body });
  }
  return s + $.vignette({ a: 0.5 * body * Math.min(1, st), inner: 0.4 });
}
