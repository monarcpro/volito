function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3);
  let s = litGround(M, $, t);
  const opts = (p.options || []).map(function (o) { return String(o && typeof o === "object" ? o[Object.keys(o)[0]] : o); }).filter(Boolean);
  const fin = String(p.final || ""), all = opts.concat([fin]), lead = String(p.lead || "");
  const mf = Object.assign({}, $.font("mono"), { size: 64 * k, weight: 700 }), lf = Object.assign({}, $.font("text"), { size: 64 * k, weight: 500 });
  const each = 0.3, tLock = tin + 0.3 + (all.length - 1) * each, tGrow = tLock + 0.5;
  const hf = fitFont($, $.case(fin), "display", Math.min(A.h * 0.42, 420 * k), A.w * (A.wide ? 0.86 : 0.94), { ls: -0.045 });
  const grow = $.E.inOut3($.seg(t, tGrow, tGrow + 0.55));
  // The ticker: lead words, then a window the options roll up through.
  const slotW = Math.max.apply(null, all.map(function (o) { return $.measure(o, mf); })) + 36 * k, lw = lead ? $.measure(lead, lf) + 22 * k : 0;
  const x0 = W / 2 - (lw + slotW) / 2, rowH = mf.size * 1.7, cy = H / 2, ink = accentInk($);
  if (grow < 1) {
    const pos = Math.min(all.length - 1, Math.max(0, (t - tin - 0.3) / each)), lo = Math.floor(pos), fr = $.E.inOut3(Math.min(1, (pos - lo) * 1.6));
    let reel = "";
    for (let j = 0; j < 2; j++) { const idx = lo + j; if (idx < all.length) reel += textMid($, all[idx], Object.assign({}, mf, { x: x0 + lw + slotW / 2, cy: cy + (j - fr) * rowH, anchor: "middle", fill: idx === all.length - 1 ? ink : c.fg })); }
    const locked = $.seg(t, tLock, tLock + 0.2);
    let tk = $.rect(x0 + lw, cy - rowH / 2, slotW, rowH, { r: 12 * k, fill: $.rgba(c.fg, 0.06), stroke: locked > 0 ? ink : c.line, sw: (1.5 + 2 * locked) * k });
    tk += $.clip(x0 + lw, cy - rowH / 2, slotW, rowH, 0, reel);
    if (lead) tk += textMid($, lead, Object.assign({}, lf, { x: x0, cy: cy, fill: c.mute }));
    s += '<g opacity="' + $.fx($.fadeIn(t, tin, 0.35) * (1 - grow)) + '" transform="' + $.tf({ s: 1 + 1.6 * grow, ox: x0 + lw + slotW / 2, oy: cy }) + '">' + tk + "</g>";
    for (let i = 1; i < all.length; i++) if (t >= tin + 0.3 + i * each) $.bump(t, tin + 0.3 + i * each);
  }
  s += $.flash(t, tLock, { color: c.accent, a: 0.3 });
  // The headline grows out of the ticker's word.
  if (grow > 0) s += M.part("headline", { "in": "none", out: "fade", box: { x: W / 2 - $.measure($.case(fin), hf) / 2, y: cy - hf.size / 2, w: $.measure($.case(fin), hf), h: hf.size } }, '<g opacity="' + $.fx(Math.min(1, grow * 1.5)) + '" transform="' + $.tf({ s: 0.3 + 0.7 * grow, ox: W / 2, oy: cy }) + '">' + textMid($, $.case(fin), Object.assign({}, hf, { x: W / 2, cy: cy, anchor: "middle", fill: ink })) + "</g>");
  return s;
}
function sound($) {
  const tin = $.beat("in", 0.3), n = Math.min(8, ($.data.options || []).length) + 1, cues = [];
  for (let i = 1; i < n; i++) cues.push({ at: tin + 0.3 + i * 0.3, kind: "tick", level: 0.9 });
  const tLock = tin + 0.3 + (n - 1) * 0.3;
  cues.push({ at: tLock + 0.05, kind: "ding", note: "E5", level: 0.7 }, { at: tLock + 0.45, kind: "whoosh", dur: 0.5 }, { at: tLock + 1, kind: "hit", level: 0.9 });
  return { cues: cues };
}
