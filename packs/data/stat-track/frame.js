function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15);
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const v = Number(p.value) || 0, max = Number(p.max) || 100, g = $.E.out3($.seg(t, tin + 0.45, tin + 0.45 + Number(p.count)));
  const fmt = function (n) { return fmtNum(n, p.decimals, p.prefix, p.suffix); }, full = fmt(v);
  const w = Math.min(A.w, 1180 * k), x = (W - w) / 2;
  const lf = Object.assign({}, $.font("mono"), { size: 28 * k, ls: 0.12 }), nf = fitFont($, full, "display", (A.tall ? 330 : 300) * k, w, { ls: -0.04 });
  const ef = Object.assign({}, $.font("mono"), { size: 22 * k }), qf = Object.assign({}, $.font("text"), { size: 38 * k, weight: 500 });
  const cap = capSize($, nf), lines = p.caption ? $.wrap(String(p.caption), w, qf) : [], th = 10 * k;
  // The stack, measured, then centred on the frame.
  const total = lf.size + 44 * k + cap + 64 * k + th + (p.ends ? ef.size * 1.9 : 0) + (lines.length ? 44 * k + lines.length * qf.size * 1.3 : 0);
  let y = A.y + (A.h - total) / 2;
  s += M.text("label", Object.assign({ at: tin, in: "fade", dur: 0.4 }, lf, { x: x, y: y, fill: c.mute }), String(p.label).toUpperCase());
  y += lf.size + 44 * k;
  s += M.part("number", { at: tin + 0.15, in: "rise", distance: 34, out: "fade", box: { x: x, y: y, w: $.measure(full, nf), h: cap } }, $.text(fmt(v * g), Object.assign({}, nf, { x: x, y: capTopY($, nf, y), fill: c.fg })));
  y += cap + 64 * k;
  const f = Math.max(0, Math.min(1, v / max)) * g, grow = $.E.out3($.seg(t, tin + 0.3, tin + 0.8));
  let track = $.rect(x, y, w * grow, th, { r: th / 2, fill: $.rgba(c.fg, 0.14) }) + $.rect(x, y, Math.max(th, w * f), th, { r: th / 2, fill: c.accent }) + $.circle(x + Math.max(th / 2, w * f), y + th / 2, 13 * k, { fill: c.accent, stroke: c.bg, sw: 4 * k });
  if (p.ends) track += $.text(fmt(0), Object.assign({}, ef, { x: x, y: y + th + ef.size * 0.8, fill: c.mute })) + $.text(fmt(max), Object.assign({}, ef, { x: x + w, y: y + th + ef.size * 0.8, anchor: "end", fill: c.mute }));
  s += M.part("track", { at: tin + 0.3, in: "fade", dur: 0.3, out: "fade", vary: false, box: { x: x, y: y - 10 * k, w: w, h: th + 20 * k } }, track);
  y += th + (p.ends ? ef.size * 1.9 : 0) + 44 * k;
  lines.forEach(function (line, i) { s += M.text("caption", Object.assign({ at: tin + 0.9 + i * 0.1, in: "rise", distance: 16, dur: 0.5 }, qf, { x: x, y: y + i * qf.size * 1.3, fill: c.fg }), line); });
  return s;
}
