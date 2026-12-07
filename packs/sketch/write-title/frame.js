function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15);
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const str = String(p.text || ""), fit = fitLines($, str, penFace(100), A.w * 0.9, (A.tall ? 190 : 210) * k, 64 * k, A.wide ? 2 : 4), f = fit.font, lh = 1.02;
  const blockH = fit.lines.length * f.size * lh + (p.underline ? 46 * k : 0), y0 = A.y + (A.h - blockH) / 2, at = tin + 0.3, cps = Math.max(Number(p.speed), str.length / Math.max(1, $.dur - at - 2)), pen = p.pen === "none" ? false : p.pen;
  const done = at + fit.lines.reduce(function (a, ln) { return a + Math.max(0.15, ln.length / cps) + 0.12; }, 0) - 0.12;
  const body = $.write(t, at, fit.lines.join("\n"), Object.assign({}, f, { x: W / 2, y: y0, anchor: "middle", lh: lh, cps: cps, fill: c.fg, pen: pen }));
  // The filter that boils the writing would wobble the pen too: it starts once the pen has left.
  const lw = $.measure(fit.lines[fit.lines.length - 1], f), uy = y0 + fit.lines.length * f.size * lh + 14 * k, uAt = done + 0.25, settled = t > uAt + 1.1;
  s += M.part("words", { at: at, in: "none", out: "fade" }, settled ? $.boil(t, { amp: 2 * k }, body) : body);
  if (p.underline) s += M.part("underline", { at: uAt, in: "none", out: "fade" }, $.ink(t, uAt, squiggle($, W / 2 - lw * 0.47, uy, lw * 0.94, { seed: 9, boil: settled ? t : null }), { color: c.accent, sw: 7 * k, speed: 2400 * k, pen: pen || null }));
  return s;
}
