function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), A = safeArea($);
  var tin = $.beat("in", 0.15), col = p.color || c.green, u = unit($, 0.05), R = u * 1.7;
  var label = String(p.label || ""), detail = String(p.detail || ""), lf = { size: u * 0.8, weight: 700 }, df = { size: u * 0.52, weight: 500 };
  // One card holds the mark and its words: a confirmation that reads on any footage.
  var pad = u * 1.1, gap = label || detail ? u * 0.75 : 0, g2 = label && detail ? u * 0.42 : 0;
  var hText = (label ? capSize($, lf) : 0) + g2 + (detail ? capSize($, df) : 0);
  var w = Math.min(A.w * 0.9, Math.max(R * 2 + pad * 2, $.measure(label, lf) + pad * 2, $.measure(detail, df) + pad * 2)), h = pad * 2 + R * 2 + gap + hText;
  var x = W / 2 - w / 2, y = H / 2 - h / 2, cx = W / 2, cy = y + pad + R;
  var pop = $.clamp($.spring(t - tin - 0.2, 2.2, 6), 0, 1.2), draw = $.E.out3($.seg(t, tin + 0.48, tin + 0.82)), turn = (1 - $.E.out3($.seg(t, tin + 0.4, tin + 0.9))) * -40;
  var m = uiBox($, x, y, w, h, Math.min(u * 0.8, Math.max(10 * k, $.style.radius)), c.surface, "lg");
  var q = $.clamp((t - tin - 0.35) / 0.7); if (q > 0 && q < 1) m += $.circle(cx, cy, R * (1 + 0.45 * q), { stroke: col, sw: R * 0.09 * (1 - q), op: 1 - q });
  m += posed($.circle(cx, cy, R, { fill: col }), cx, cy, pop, 0, 0, 1);
  m += '<g transform="rotate(' + n2(turn) + " " + n2(cx) + " " + n2(cy) + ')">' + checkMark($, cx, cy + R * 0.04, R * 0.92, draw, "#FFFFFF", R * 0.17) + "</g>";
  var s = M.part("mark", { at: tin, "in": "pop", dur: 0.45, out: "fade", box: { x: x, y: y, w: w, h: h } }, m);
  var ty = cy + R + gap;
  if (label) s += M.text("label", Object.assign({ at: tin + 0.7, "in": "rise", distance: 16, dur: 0.5, out: "fade" }, lf, { x: cx, y: capTopY($, lf, ty), anchor: "middle", fill: c.fg }), label);
  if (detail) s += M.text("label", Object.assign({ at: tin + 0.85, "in": "fade", dur: 0.5, out: "fade" }, df, { x: cx, y: capTopY($, df, ty + (label ? capSize($, lf) + g2 : 0)), anchor: "middle", fill: c.mute }), detail);
  if (t >= tin + 0.2) $.pop(t, tin + 0.2);
  return s;
}
function sound($) { var tin = $.beat("in", 0.15); return { cues: [{ at: tin + 0.2, kind: "pop" }, { at: tin + 0.5, kind: "ding", note: "E5", level: 0.7 }, { at: tin + 0.62, kind: "ding", note: "A5", level: 0.6 }] }; }
