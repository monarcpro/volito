function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3);
  let s = litGround(M, $, t);
  const val = String(p.value || ""), unit = String(p.unit || ""), note = String(p.note || ""), kick = String(p.kicker || "").trim();
  const maxW = A.w * (A.wide ? 0.82 : 0.94);
  let f = fitFont($, val, "display", Math.min(A.h * 0.34, 320 * k), maxW * (unit ? 0.78 : 1), { ls: -0.03 });
  const uf = Object.assign({}, $.font("display"), { size: f.size * 0.42, ls: -0.01 });
  const vw = $.measure(val, f), ug = unit ? f.size * 0.07 : 0, uw = unit ? $.measure(unit, uf) : 0, x0 = W / 2 - (vw + ug + uw) / 2;
  const nf = fitFont($, note, "text", 38 * k, maxW, { weight: 500 });
  const ks = 30 * k, hk = kick ? ks * 2.4 : 0, g2 = note ? f.size * 0.26 : 0, cap = capSize($, f);
  let y = H / 2 - (hk + cap + (note ? g2 + capSize($, nf) : 0)) / 2;
  if (kick) { const kl = kickerLabel($, kick, W / 2, y, { size: ks }); s += M.part("kicker", { at: tin - 0.15, "in": "fade", dur: 0.5, out: "fade", box: { x: kl.x, y: y, w: kl.w, h: kl.h } }, kl.m); y += hk; }
  const n = Array.from(val.replace(/\s/g, "")).length || 1, st = 0.09;
  s += M.text("value", Object.assign({ at: tin, "in": "rise", split: "letters", stagger: st, blur: true, distance: f.size * 0.32, dur: 0.55, ease: "back", out: "fade" }, f, { x: x0, y: capTopY($, f, y), fill: c.fg }), val);
  // The unit sits at the top of the figures, like a superscript.
  if (unit) s += M.text("unit", Object.assign({ at: tin + n * st + 0.15, "in": "pop", dur: 0.5, out: "fade" }, uf, { x: x0 + vw + ug, y: capTopY($, uf, y), fill: accentInk($) }), unit);
  if (note) s += M.text("note", Object.assign({ at: tin + n * st + 0.4, "in": "rise", distance: 18, dur: 0.6, out: "fade" }, nf, { x: W / 2, y: capTopY($, nf, y + cap + g2), anchor: "middle", fill: c.mute }), note);
  return s;
}
