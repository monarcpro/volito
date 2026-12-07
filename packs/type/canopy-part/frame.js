function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.3);
  let s = litGround(M, $, t, { rings: false, tone: c.green });
  const fit = fitLines($, $.case(String(p.text || "")), Object.assign({}, $.font("display"), { ls: -0.03 }), A.w * 0.6, Math.min(A.h * 0.2, 180 * k), 52 * k, 3), f = fit.font, lh = 1.06, sub = String(p.sub || "");
  const bh = fit.lines.length * f.size * lh, y0 = H / 2 - bh / 2 - (sub ? 28 * k : 0), part = $.E.inOut3($.seg(t, tin + 0.5, tin + 1.9));
  s += M.text("line", Object.assign({ at: tin + 1.0, in: "rise", split: "words", stagger: 0.07, distance: 30, dur: 0.6, out: "fade" }, f, { x: W / 2, y: y0, lh: lh, anchor: "middle", fill: c.fg }), fit.lines.join("\n"));
  if (sub) { const sf = fitFont($, sub, "text", 40 * k, A.w * 0.7, { weight: 500 }); s += M.text("sub", Object.assign({ at: tin + 1.6, in: "fade", dur: 0.5, out: "fade" }, sf, { x: W / 2, y: y0 + bh + sf.size * 0.6, anchor: "middle", fill: c.mute }), sub); }
  // Leaves: each grows from the edge of the frame. Shut, it lies across toward the middle; parted, it has swung up or down to lie along its own edge.
  const n = Math.round(p.leaves), greens = [$.mix(c.green, "#000000", 0.5), $.mix(c.green, "#000000", 0.28), c.green, $.mix(c.green, c.accent2, 0.35), $.mix(c.green, "#FFFFFF", 0.22)];
  let leaves = "";
  for (let i = 0; i < n; i++) {
    const h = function (q) { return $.hash(i * 4.9 + q * 11.3 + Number(p.seed) * 3.1); }, right = i % 2 === 1, py = H * (-0.08 + 1.16 * ((Math.floor(i / 2) + h(5)) / Math.ceil(n / 2))), upper = py < H / 2;
    const len = W * (0.62 + 0.3 * h(2)), wid = len * (0.16 + 0.08 * h(3)), px = right ? W * 1.04 : -W * 0.04;
    const lag = h(10) * 0.25, e = $.clamp((part - lag) / 0.75), ee = e * e * (3 - 2 * e), swing = (right ? 1 : -1) * (upper ? 1 : -1) * (84 - 6 * h(7));
    const a = (right ? 180 : 0) + (h(6) - 0.5) * 46 * (1 - ee) + swing * ee + Math.sin(t * (0.8 + h(8)) + h(9) * 6) * 3, col = greens[Math.floor(h(1) * greens.length) % greens.length];
    leaves += '<g transform="translate(' + $.fx(px) + " " + $.fx(py) + ") rotate(" + $.fx(a) + ')"><path d="M0 0C' + $.fx(len * 0.25) + " " + $.fx(-wid) + " " + $.fx(len * 0.78) + " " + $.fx(-wid * 0.7) + " " + $.fx(len) + " 0C" + $.fx(len * 0.78) + " " + $.fx(wid * 0.7) + " " + $.fx(len * 0.25) + " " + $.fx(wid) + ' 0 0Z" fill="' + col + '"/><path d="M0 0L' + $.fx(len * 0.94) + ' 0" stroke="' + $.mix(col, "#000000", 0.3) + '" stroke-width="' + $.fx(3 * k) + '" fill="none"/></g>';
  }
  return s + M.part("leaves", { at: 0, in: "none", out: "fade", vary: false }, leaves);
}
