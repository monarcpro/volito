function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3), tS = Math.max(tin + 0.3, $.beat("slam", p.slamAt));
  let s = litGround(M, $, t);
  const maxW = A.w * (A.wide ? 0.84 : 0.94), sub = String(p.sub || "");
  const fit = fitLines($, $.case(p.text), Object.assign({}, $.font("display"), { ls: -0.03 }), maxW, Math.min(A.h * 0.26, 210 * k), 44 * k, 3);
  const f = fit.font, lh = 1.04, bh = fit.size * (1 + (fit.lines.length - 1) * lh);
  const sf = fitFont($, sub, "text", 38 * k, maxW, { weight: 500 }), g = sub ? fit.size * 0.34 : 0;
  const y0 = H / 2 - (bh + (sub ? g + sf.size : 0)) / 2;
  const lay = M.layout(fit.lines.join("\n"), Object.assign({}, f, { x: W / 2, y: y0, lh: lh, anchor: "middle" }), "letters");
  // Flight: each letter leaves its scattered place a touch after the last and lands with an overshoot.
  const fly = 0.34, land = tS + fly, sh = $.shake(t, land, 18 * k, 0.1), q = $.step(t, 30);
  const jx = t >= land && t < land + 0.1 ? [14, -11, 6][Math.min(2, Math.floor((q - land) * 30))] * k : 0;
  let m = "";
  lay.units.forEach(function (u, i) {
    // Scattered evenly round the frame: the golden angle keeps any two letters apart.
    const a = i * 2.39996 + $.hash(i * 3.17 + 1) * 0.6, r = (0.3 + 0.7 * Math.sqrt((i + 0.5) / lay.units.length)) * Math.min(W, H) * 0.42 * p.spread;
    const dx = Math.cos(a) * r * (W > H ? 1.5 : 0.8), dy = Math.sin(a) * r * (W > H ? 0.7 : 1.3), rot = ($.hash(i * 7.9 + 3) - 0.5) * 120;
    const e = $.seg(t, tS + i * 0.012, tS + i * 0.012 + fly), back = e >= 1 ? 1 : 1 + 2.4 * Math.pow(e - 1, 3) + 1.4 * Math.pow(e - 1, 2);
    const hang = Math.sin(t * 1.3 + i) * 6 * k * (1 - e), op = $.fadeIn(t, tin + i * 0.02, 0.35);
    const cx = u.x + u.w / 2, cy = u.y + u.h / 2;
    m += '<g opacity="' + $.fx(op) + '" transform="translate(' + $.fx(dx * (1 - back) + jx) + " " + $.fx(dy * (1 - back) + hang) + ") rotate(" + $.fx(rot * (1 - back)) + " " + $.fx(cx) + " " + $.fx(cy) + ')">' + $.text(u.text, Object.assign({}, f, { x: u.x, y: u.y, fill: c.fg })) + "</g>";
  });
  void sh;
  s += M.part("letters", { "in": "none", out: "fade", box: lay.box }, m);
  if (sub) s += M.text("sub", Object.assign({ at: land + 0.25, "in": "rise", distance: 18, dur: 0.6, out: "fade" }, sf, { x: W / 2, y: y0 + bh + g, anchor: "middle", fill: c.mute }), sub);
  return s;
}
function sound($) {
  const tin = $.beat("in", 0.3), tS = Math.max(tin + 0.3, $.beat("slam", $.data.slamAt));
  return { cues: [{ at: tS - 0.5, kind: "riser", dur: 0.75, level: 0.7 }, { at: tS + 0.3, kind: "stamp", level: 1 }, { at: tS + 0.34, kind: "sub", level: 0.7 }] };
}
