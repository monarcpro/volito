function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3), tS = $.beat("strike", tin + 1.1), tN = tS + 0.45;
  let s = litGround(M, $, t);
  const a = $.case(p.from), b = $.case(p.to), note = String(p.note || ""), maxW = A.w * (A.wide ? 0.8 : 0.94);
  const fb = fitFont($, b, "display", Math.min(A.h * 0.3, 250 * k), maxW, { ls: -0.035 });
  const fa = fitFont($, a, "display", fb.size * 0.5, maxW, { ls: -0.02 });
  const nf = fitFont($, note, "text", 40 * k, maxW, { weight: 500 });
  const kick = String(p.kicker || "").trim(), ks = 30 * k;
  const g1 = fb.size * 0.3, g2 = fb.size * 0.34, hk = kick ? ks * 2.2 : 0;
  const total = hk + capSize($, fa) + g1 + capSize($, fb) + (note ? g2 + capSize($, nf) : 0);
  let y = H / 2 - total / 2;
  if (kick) { const kl = kickerLabel($, kick, W / 2, y, { size: ks }); s += M.part("kicker", { at: tin - 0.15, in: "fade", dur: 0.5, out: "fade", box: { x: kl.x, y: y, w: kl.w, h: kl.h } }, kl.m); y += hk; }
  const wa = $.measure(a, fa), ya = y, cyA = ya + capSize($, fa) / 2;
  // Struck, the old words dim to the muted ink.
  const dim = $.seg(t, tS + 0.1, tS + 0.5);
  s += M.text("from", Object.assign({ at: tin, "in": "rise", dur: 0.6, distance: 28, out: "fade" }, fa, { x: W / 2, y: capTopY($, fa, ya), anchor: "middle", fill: $.mix(c.fg, c.bg, 0.55 * dim) }), a);
  const sp = M.progress("strike", { at: tS, "in": "grow-x", dur: 0.4, ease: "expo" });
  if (sp["in"] > 0) s += M.part("strike", { "in": "none", out: "fade", box: { x: W / 2 - wa / 2, y: cyA - 6 * k, w: wa, h: 12 * k } }, $.line(W / 2 - wa / 2 - fa.size * 0.12, cyA + fa.size * 0.03, W / 2 + wa / 2 + fa.size * 0.12, cyA - fa.size * 0.03, { p: sp["in"], stroke: c.red, sw: Math.max(6 * k, fa.size * 0.085) }));
  y += capSize($, fa) + g1;
  s += M.text("to", Object.assign({ at: tN, "in": "rise", dur: 0.7, distance: fb.size * 0.4, ease: "back", out: "fade" }, fb, { x: W / 2, y: capTopY($, fb, y), anchor: "middle", fill: accentInk($) }), b);
  y += capSize($, fb) + g2;
  if (note) s += M.text("note", Object.assign({ at: tN + 0.45, "in": "fade", dur: 0.6, out: "fade" }, nf, { x: W / 2, y: capTopY($, nf, y), anchor: "middle", fill: c.mute }), note);
  return s;
}
function sound($) {
  const tin = $.beat("in", 0.3), tS = $.beat("strike", tin + 1.1);
  return { cues: [{ at: tS, kind: "scratch", dur: 0.35, level: 0.8 }, { at: tS + 0.45, kind: "hit", level: 0.8 }, { at: tS + 0.5, kind: "shimmer", dur: 1, level: 0.4 }] };
}
