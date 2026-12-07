function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), D = $.dur;
  // One linear push for the whole clip: an eased one would read as a move that starts and stops.
  var u = Math.max(0, t) / Math.max(1, D), z = 1 + 0.16 * p.intensity * u, zb = 1 + 0.5 * p.intensity * u;
  var s = M.part("stage", { "in": "none", out: "none", vary: false }, camera($, zb, W / 2, H * 0.46, 0, 0, stage($, { light: [0.5, 0.46], depth: "rings", strength: 0.7 + 0.5 * u })));
  var lay = setHeadline($, p.text, { x: W / 2, y: 0, maxW: A.w * 0.84, size: 132 * k, lines: 3 }), kick = String(p.kicker || "").trim(), hk = kick ? 30 * k * 2.6 : 0, y0 = H / 2 - (lay.h + hk) / 2;
  lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += y0 + hk; }); });
  var inner = "";
  if (kick) { var eb = eyebrow($, kick, W / 2, y0, {}); inner += M.part("kicker", { at: tin, "in": "fade", dur: 0.8, out: "none", box: { x: eb.x, y: y0, w: eb.w, h: eb.h } }, eb.m); }
  inner += drawHeadline($, M, "headline", lay, tin + 0.2, { "in": "blur", dur: 1.1, stagger: 0.09 });
  s += camera($, z, W / 2, H / 2, 0, 0, inner);
  if (p.fade) s += $.rect(0, 0, W, H, { fill: "#000000", op: $.seg(t, D - 0.7, D - 0.05) });
  return s;
}
function sound($) { return { cues: [{ at: 0.2, kind: "swell", dur: 1.6, level: 0.7 }], bed: true }; }
