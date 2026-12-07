function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const M = motion($, t);
  const tin = $.beat("in", 0.15), tC = tin + 1.2, on = t > tC + 0.05;
  const pt = at$($, p.x, p.y), f = { size: 44 * k, weight: 700 }, label = on ? String(p.done || p.label) : String(p.label || "");
  const bw = Math.max($.measure(String(p.label || ""), f), $.measure(String(p.done || ""), f)) + 110 * k, bh = 112 * k, bx = pt[0] - bw / 2, by = pt[1] - bh / 2;
  const pr = $.bump(t, tC, 0.06, 0.2), glow = on ? $.seg(t, tC, tC + 0.3) : 0;
  let btn = "";
  if (glow > 0) btn += $.glow(t, pt[0], pt[1], { r: bw * 0.9, color: c.accent, a: 0.4 * glow });
  btn += $.rect(bx, by, bw, bh, { r: bh / 2, fill: on ? c.accent : c.surface, stroke: on ? c.accent : c.line, sw: 2 * k, shadow: "lg" });
  btn += $.icon(on ? "sparkle" : "bolt", bx + 36 * k, pt[1] - 20 * k, 40 * k, { color: on ? $.on(c.accent) : c.accent, sw: 2.4 });
  btn += textMid($, label, Object.assign({}, f, { x: bx + 90 * k, cy: pt[1], fill: on ? $.on(c.accent) : c.fg }));
  let s = M.part("control", { at: tin, "in": "pop", dur: 0.5, out: "fade", box: { x: bx, y: by, w: bw, h: bh } }, '<g transform="' + $.tf({ s: 1 - 0.05 * pr, ox: pt[0], oy: pt[1] }) + '">' + btn + "</g>");
  // In from the lower right, onto the control's right half, then down a little to rest; out the way it came.
  const tip = [pt[0] + bw * 0.22, pt[1] + bh * 0.08], rest = [tip[0] + 26 * k, tip[1] + bh * 0.62], off = [W * 1.05, H * 1.08];
  let pos = t < tC ? glide($, t, tin + 0.25, tC - 0.08, off, tip, 0.16) : t < tC + 1.3 ? glide($, t, tC + 0.25, tC + 0.75, tip, rest, 0.1) : glide($, t, tC + 1.3, tC + 2.0, rest, off, -0.14);
  const size = 48 * 3.5 * k;
  s += M.part("cursor", { at: tin + 0.2, "in": "fade", dur: 0.15, out: "fade" }, clickRings($, t, tC, tip[0], tip[1], c.accent, 70 * k) + pointer($, pos[0], pos[1], size, { press: pr, fill: p.tone === "light" ? "#FFFFFF" : "#111318", stroke: p.tone === "light" ? "#111318" : "#FFFFFF" }));
  if (t >= tC) $.pop(t, tC);
  return s;
}
