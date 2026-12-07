function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), tD = Math.max(tin + 0.4, $.beat("dive", p.diveAt)), e = $.E.inOut3($.seg(t, tD, tD + 1.1));
  var s = ground($, M, { light: [0.5, 0.5], depth: "rings" });
  var ph = A.h * 0.9, ps = phoneSize(ph), px = W / 2 - ps.w / 2, py = H / 2 - ph / 2;
  // The dive: the phone grows until its screen is wider than the frame, the camera aimed at the screen's upper third.
  var z = 1 + (Math.max(W / (ps.w * 0.86), H / (ph * 0.5)) * 1.25 - 1) * e, ax = W / 2, ay = py + ph * 0.34;
  var rise = $.E.out3($.seg(t, tin, tin + 0.8));
  var phoneM = phone($, px, py + (1 - rise) * H * 0.5, ps.w, appScreen($, "stats", { t: t, from: tin + 0.7, title: p.title }));
  if (e < 1) s += M.part("phone", { "in": "none", out: "none", box: { x: px, y: py, w: ps.w, h: ph } }, '<g opacity="' + $.fx(1 - $.seg(e, 0.7, 1)) + '">' + camera($, z, ax, ay, 0, (H / 2 - ay) * e, phoneM) + "</g>");
  // Inside: the app as a full frame of its own — the figure, the bars and a line.
  if (e > 0.55) {
    var q = $.clamp((e - 0.55) / 0.45), lay = setHeadline($, p.headline, { x: A.wide ? A.x : W / 2, y: 0, maxW: A.wide ? A.w * 0.5 : A.w * 0.9, size: 92 * k, lines: 3, anchor: A.wide ? "start" : "middle" });
    var cardW = A.wide ? A.w * 0.4 : A.w * 0.9, cardH = Math.min(A.h * (A.wide ? 0.66 : 0.4), cardW * 0.7), cx0 = A.wide ? A.x + A.w - cardW : W / 2 - cardW / 2, total = A.wide ? Math.max(lay.h, cardH) : lay.h + 60 * k + cardH, y0 = H / 2 - total / 2;
    lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += A.wide ? H / 2 - lay.h / 2 : y0; }); });
    var cy0 = A.wide ? H / 2 - cardH / 2 : y0 + lay.h + 60 * k, pad = cardW * 0.07, vals = [0.42, 0.6, 0.5, 0.78, 0.66, 0.92, 0.7], bars = "", bw = (cardW - pad * 2) / 7;
    for (var i = 0; i < 7; i++) { var bh = (cardH * 0.5) * vals[i] * $.E.out3($.seg(t, tD + 1 + i * 0.05, tD + 1.7 + i * 0.05)); bars += $.rect(cx0 + pad + i * bw + bw * 0.16, cy0 + cardH - pad - bh, bw * 0.68, bh, { r: 8 * k, fill: i === 5 ? c.accent : $.rgba(c.fg, 0.22) }); }
    var nf = Object.assign({}, $.font("display"), { size: cardH * 0.17, ls: -0.03 }), inner = $.rect(cx0, cy0, cardW, cardH, { r: Math.min(28 * k, $.style.radius), fill: c.surface, stroke: c.line, sw: 1.5 * k, shadow: "lg" }) + $.text($.counter(t, tD + 0.9, tD + 1.8, 12480, {}), Object.assign({}, nf, { x: cx0 + pad, y: capTopY($, nf, cy0 + pad), fill: c.fg })) + bars;
    s += '<g opacity="' + $.fx(q) + '" transform="' + $.tf({ s: 1.18 - 0.18 * q, ox: W / 2, oy: H / 2 }) + '">' + M.part("inside", { "in": "none", out: "none", box: { x: cx0, y: cy0, w: cardW, h: cardH } }, inner) + drawHeadline($, M, "inside", lay, tD + 0.95, {}) + "</g>";
  }
  if (t >= tD) $.enter(t, tD, { dy: 300 });
  return s;
}
function sound($) { var tD = $.beat("dive", $.data.diveAt); return { cues: [{ at: tD - 0.1, kind: "riser", dur: 1, level: 0.8 }, { at: tD + 0.2, kind: "whoosh", dur: 0.8 }, { at: tD + 1.05, kind: "sub", level: 0.8 }] }; }
