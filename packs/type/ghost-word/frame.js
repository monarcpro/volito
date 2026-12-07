function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3), day = $.style.mode === "light";
  let s = litGround(M, $, t, { rings: false });
  const word = $.case(p.word), gf = Object.assign({}, $.font("display"), { size: 100, ls: -0.05 });
  // As tall as the frame allows and wider than it: the edges crop the word.
  const size = Math.min(H * 0.62, (W * 1.45 * 100) / Math.max(1, $.measure(word, gf)));
  const drift = (t / Math.max(1, $.dur) - 0.5) * W * 0.09;
  gf.size = size;
  s += M.part("ghost", { at: tin - 0.2, "in": "fade", dur: 1.2, out: "fade", vary: false, box: { x: 0, y: H / 2 - size / 2, w: W, h: size } }, $.text(word, Object.assign({}, gf, { within: { x: -1e5, y: -1e5, w: 2e5, h: 2e5 }, x: W / 2 + drift, y: midY($, gf, H / 2), anchor: "middle", fill: $.rgba(c.fg, day ? 0.06 : 0.075) })));
  const maxW = A.w * (A.wide ? 0.6 : 0.88), kick = String(p.kicker || "").trim();
  const fit = fitLines($, $.case(p.line), Object.assign({}, $.font("display"), { ls: -0.03 }), maxW, Math.min(A.h * 0.13, 96 * k), 40 * k, 3);
  const f = fit.font, lh = 1.08, bh = capSize($, f) + (fit.lines.length - 1) * fit.size * lh, ks = 30 * k, hk = kick ? ks * 2.4 : 0;
  let y = H / 2 - (hk + bh) / 2;
  if (kick) { const kl = kickerLabel($, kick, W / 2, y, { size: ks }); s += M.part("kicker", { at: tin, "in": "fade", dur: 0.5, out: "fade", box: { x: kl.x, y: y, w: kl.w, h: kl.h } }, kl.m); y += hk; }
  s += M.text("line", Object.assign({ at: tin + 0.2, "in": "rise", split: "words", stagger: 0.07, distance: 26, dur: 0.6, out: "fade" }, f, { x: W / 2, y: capTopY($, f, y), lh: lh, anchor: "middle", fill: c.fg }), fit.lines.join("\n"));
  return s;
}
