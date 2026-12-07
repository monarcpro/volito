function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.25), tOut = $.beat("out", -0.4);
  let s = litGround(M, $, t);
  const ws = markedWords(p.text).map(function (w) { return { word: $.case(w.word), marked: w.marked }; }), sub = String(p.sub || "");
  if (!ws.length) return s;
  const maxW = A.w * (A.wide ? 0.86 : 0.94), plain = ws.map(function (w) { return w.word; }).join(" ");
  const fit = fitLines($, plain, Object.assign({}, $.font("display"), { ls: -0.04 }), maxW, Math.min(A.h * 0.34, 290 * k), 50 * k, 3);
  const f = fit.font, lh = 0.98, bh = fit.size * (1 + (fit.lines.length - 1) * lh);
  const sf = fitFont($, sub, "text", 40 * k, maxW, { weight: 500 }), g = sub ? fit.size * 0.3 : 0;
  const y0 = H / 2 - (bh + (sub ? g + sf.size : 0)) / 2, cy = y0 + bh / 2;
  const lay = M.layout(fit.lines.join("\n"), Object.assign({}, f, { x: W / 2, y: y0, lh: lh, anchor: "middle" }), "words");
  const ink = accentInk($), fall = 0.22, land = tin + fall;
  // In: from 3.4× to 1 on a hard curve. Hold: a drift so slow it only reads as life. Out: up and gone.
  const e = $.E.in3($.seg(t, tin, land)), sc = t < land ? 3.4 - 2.4 * e : 1 + 0.035 * $.seg(t, land, tOut);
  const q = Math.floor((t - land) * 30), jolt = t >= land && q < 3 ? [[0, 22], [-14, -12], [8, 5]][q] : [0, 0];
  const up = $.E.in3($.seg(t, tOut, tOut + 0.3)), op = $.seg(t, tin, tin + 0.08) * (1 - $.seg(t, tOut + 0.12, tOut + 0.3));
  let m = "";
  lay.units.forEach(function (u, i) { m += $.text(u.text, Object.assign({}, f, { x: u.x, y: u.y, fill: ws[i] && ws[i].marked ? ink : c.fg })); });
  let g1 = '<g opacity="' + $.fx(op) + '" transform="translate(' + $.fx(jolt[0] * k) + " " + $.fx(jolt[1] * k - up * H * 0.7) + ") " + $.tf({ s: sc, ox: W / 2, oy: cy }) + '">' + m + "</g>";
  if (t < land && e < 0.98) { const id = $.uid("hs"); $.def('<filter id="' + id + '" filterUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><feGaussianBlur stdDeviation="' + $.fx(22 * k * (1 - e)) + '"/></filter>'); g1 = '<g filter="url(#' + id + ')">' + g1 + "</g>"; }
  s += g1 + $.flash(t, land, { color: c.fg, a: 0.22 });
  $.shake(t, land, 22);
  if (sub) s += M.text("sub", Object.assign({ at: land + 0.35, "in": "rise", distance: 18, dur: 0.55, out: "fade", outDur: 0.2 }, sf, { x: W / 2, y: y0 + bh + g, anchor: "middle", fill: c.mute }), sub);
  return s;
}
function sound($) {
  const tin = $.beat("in", 0.25);
  return { cues: [{ at: tin - 0.2, kind: "whoosh", dur: 0.4, level: 0.8 }, { at: tin + 0.2, kind: "stamp", level: 1.1 }, { at: tin + 0.22, kind: "sub", level: 0.8 }, { at: $.beat("out", -0.4), kind: "whoosh", dur: 0.35, level: 0.7 }] };
}
