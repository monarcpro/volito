function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3);
  let s = litGround(M, $, t, { strength: 0.8 });
  const title = $.case(p.title), label = String(p.label || "").toUpperCase(), kick = String(p.kicker || "").trim();
  const maxW = A.w * (A.wide ? 0.78 : 0.92);
  const fit = fitLines($, title, Object.assign({}, $.font("display"), { ls: -0.035 }), maxW, Math.min(A.h * 0.24, 190 * k), 44 * k, 2);
  const tf = fit.font, lh = 1.06, th = capSize($, tf) + (fit.lines.length - 1) * fit.size * lh;
  const lf = Object.assign({}, $.font("mono"), { size: 30 * k, ls: 0.16 });
  const ks = 30 * k, hk = kick ? ks * 2.6 : 0, g1 = fit.size * 0.42, g2 = fit.size * 0.34;
  const total = hk + th + (p.rule ? g1 : 0) + (label ? g2 + capSize($, lf) : 0);
  let y = H / 2 - total / 2;
  if (kick) { const kl = kickerLabel($, kick, W / 2, y, { size: ks }); s += M.part("kicker", { at: tin, "in": "float", distance: 10, dur: 0.9, ease: "calm", out: "fade", box: { x: kl.x, y: y, w: kl.w, h: kl.h } }, kl.m); y += hk; }
  s += M.text("title", Object.assign({ at: tin + 0.25, "in": "rise", distance: 22, dur: 1.1, ease: "calm", out: "fade" }, tf, { x: W / 2, y: capTopY($, tf, y), lh: lh, anchor: "middle", fill: c.fg }), fit.lines.join("\n"));
  y += th;
  if (p.rule) {
    y += g1;
    const rw = Math.min(maxW * 0.5, 420 * k);
    s += M.part("rule", { at: tin + 0.75, "in": "grow-x", origin: "left", dur: 0.9, ease: "inOut", out: "fade", box: { x: W / 2 - rw / 2, y: y - 1.5 * k, w: rw, h: 3 * k } }, $.rect(W / 2 - rw / 2, y - 1.5 * k, rw, 3 * k, { fill: accentInk($) }));
  }
  if (label) { y += g2; s += M.text("label", Object.assign({ at: tin + 1.15, "in": "fade", dur: 0.9, ease: "calm", out: "fade" }, lf, { x: W / 2, y: capTopY($, lf, y), anchor: "middle", fill: c.mute }), label); }
  return s;
}
function sound($) { return { cues: [{ at: $.beat("in", 0.3) + 0.2, kind: "swell", dur: 1.1, level: 0.6 }], bed: true }; }
