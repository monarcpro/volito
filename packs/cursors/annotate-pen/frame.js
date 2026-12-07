function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const M = motion($, t), v = videoColors($);
  const tin = $.beat("in", 0.15);
  const x = (W * p.x) / 100, y = (H * p.y) / 100, w = Math.max(40 * k, (W * p.w) / 100), h = Math.max(30 * k, (H * p.h) / 100);
  const col = p.color || v.accent2 || v.accent, sw = Math.max(7 * k, Math.min(w, h) * 0.035);
  let shape, end;
  if (p.shape === "underline") { shape = $.hand.line(x, y + h, x + w, y + h - h * 0.04, { rough: 5 * k, seed: 3 }); end = [x + w, y + h]; }
  else if (p.shape === "arrow") { shape = $.hand.arrow(x - w * 0.5, y - h * 0.7, x + w * 0.12, y + h * 0.3, { bend: 0.24, head: 34 * k, rough: 4 * k, seed: 5 }); end = [x + w * 0.12, y + h * 0.3]; }
  else { shape = $.hand.circle(x + w / 2, y + h / 2, w * 0.56, h * 0.62, { turns: 1.14, rough: 6 * k, seed: 8 }); end = [x + w, y + h * 0.4]; }
  const dur = p.shape === "loop" ? 0.9 : 0.55;
  let s = $.g({ extra: videoShadow($, 30 * k) }, M.part("mark", { at: tin, "in": "none", out: "fade", box: { x: x, y: y, w: w, h: h } }, $.ink(t, tin + 0.35, shape, { color: col, sw: sw, dur: dur, pen: "marker" })));
  const note = String(p.label || "");
  if (note) {
    const f = { family: "Caveat", weight: 700, size: 64 * k }, nx = p.shape === "arrow" ? x - w * 0.5 : x + w / 2, ny = p.shape === "arrow" ? y - h * 0.7 - f.size * 1.05 : p.shape === "underline" ? y + h + 22 * k : y - h * 0.12 - f.size * 1.42;
    s += $.g({ extra: videoShadow($, f.size) }, M.text("label", Object.assign({ at: tin + 0.35 + dur + 0.1, "in": "pop", dur: 0.4, out: "fade" }, f, { x: nx, y: Math.max(8 * k, ny), anchor: "middle", fill: col }), note));
  }
  void end;
  return s;
}
