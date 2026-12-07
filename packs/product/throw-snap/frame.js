function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), cards = listOf(p.cards, 8), n = cards.length, hero = Math.max(0, Math.min(n - 1, Math.round(p.hero) - 1));
  var s = ground($, M, { light: [0.5, 0.5], depth: "beams" }), hd = headTop($, M, p.headline, tin);
  s += hd.m;
  var top = A.y + hd.h, areaH = A.y + A.h - top, cw = Math.min(A.w * (A.wide ? 0.34 : 0.7), 660 * k), ch = Math.min(areaH * 0.72, cw * (A.wide ? 0.62 : 1.05)), gap = cw * 0.1, cy = top + areaH / 2;
  // Thrown from two rounds back: a fast decaying run, then a spring onto the hero.
  var t0 = tin + 0.5, run = 1.25, u = $.seg(t, t0, t0 + run), start = hero - (n * 2 + 0.4), coast = start + (hero + 0.42 - start) * (1 - Math.pow(1 - u, 3.2));
  var pos = t < t0 + run ? coast : hero + 0.42 * Math.exp(-(t - t0 - run) * 7) * Math.cos((t - t0 - run) * 13);
  var speed = t < t0 + run ? Math.pow(1 - u, 2.2) : 0, rail = "", f = Object.assign({}, $.font("display"), { size: cw * 0.11, ls: -0.02 }), nf = Object.assign({}, $.font("mono"), { size: cw * 0.055, weight: 700 });
  for (var j = Math.floor(pos) - 3; j <= Math.ceil(pos) + 3; j++) {
    var i = ((j % n) + n) % n, off = j - pos, x = W / 2 + off * (cw + gap) - cw / 2;
    if (x > W || x + cw < 0) continue;
    var near = Math.max(0, 1 - Math.abs(off)), isHero = i === hero && speed < 0.05 && Math.abs(off) < 0.5, tint = [c.accent, c.accent2, c.fg][i % 3];
    var m = $.rect(x, cy - ch / 2, cw, ch, { r: Math.min(24 * k, $.style.radius), fill: c.surface, stroke: isHero ? c.accent : c.line, sw: (1.5 + (isHero ? 2 : 0)) * k, shadow: "lg" }) + $.rect(x + cw * 0.06, cy - ch / 2 + cw * 0.06, cw * 0.88, ch - cw * 0.34, { r: cw * 0.04, fill: $.mix(c.surface, tint, 0.24) }) + $.icon(["play", "alert", "sparkle", "chart", "megaphone", "star", "bolt", "layers"][i % 8], x + cw / 2 - cw * 0.08, cy - ch / 2 + cw * 0.06 + (ch - cw * 0.34) / 2 - cw * 0.08, cw * 0.16, { color: $.rgba(c.fg, 0.55), sw: 2 });
    if (speed < 0.3 && x >= 0 && x + cw <= W) m += $.text("0" + (i + 1), Object.assign({}, nf, { x: x + cw * 0.07, y: midY($, nf, cy + ch / 2 - cw * 0.14), fill: c.mute })) + $.text(cards[i], Object.assign({}, fitFont($, cards[i], "display", f.size, cw * 0.7, { ls: -0.02 }), { x: x + cw * 0.2, y: midY($, fitFont($, cards[i], "display", f.size, cw * 0.7, { ls: -0.02 }), cy + ch / 2 - cw * 0.14), fill: c.fg }));
    m += $.rect(x, cy - ch / 2, cw, ch, { r: Math.min(24 * k, $.style.radius), fill: $.rgba("#000000", 0.36 * (1 - near) * (1 - speed)) });
    rail += '<g transform="' + $.tf({ s: 0.9 + 0.1 * near * (1 - speed), ox: x + cw / 2, oy: cy }) + '">' + m + "</g>";
  }
  // The streak of a fast rail: a sideways blur that dies with the speed.
  if (speed > 0.06) { var id = $.uid("ts"); $.def('<filter id="' + id + '" filterUnits="userSpaceOnUse" x="' + $.fx(-W * 0.2) + '" y="' + $.fx(cy - ch) + '" width="' + $.fx(W * 1.4) + '" height="' + $.fx(ch * 2) + '"><feGaussianBlur stdDeviation="' + $.fx(46 * k * speed) + ' 0"/></filter>'); rail = '<g filter="url(#' + id + ')">' + rail + "</g>"; }
  s += M.part("rail", { at: tin, "in": "fade", dur: 0.3, out: "none", box: { x: W / 2 - cw / 2, y: cy - ch / 2, w: cw, h: ch } }, rail);
  if (t >= t0) $.enter(t, t0, { dx: W });
  if (t >= t0 + run) $.pop(t, t0 + run);
  return s;
}
