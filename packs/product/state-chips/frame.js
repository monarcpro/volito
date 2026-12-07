function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function cardBox($, x, y, w, h) { return $.rect(x, y, w, h, { r: Math.min(26 * $.k, $.style.radius), fill: $.c.surface, stroke: $.c.line, sw: 1.5 * $.k, shadow: "lg" }); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), states = listOf(p.states, 6), n = states.length, col = !A.wide;
  var s = ground($, M, { light: [0.5, 0.5], depth: "rings" });
  var f = Object.assign({}, $.font("mono"), { size: (col ? 36 : 40) * k, weight: 700, ls: 0.08 }), ch = f.size * 2.5, gap = (col ? 22 : 30) * k;
  var ws = states.map(function (l) { return $.measure(l.toUpperCase(), f) + f.size * 0.08 * l.length + ch * 1.3; }), cw = col ? Math.max.apply(null, ws) : 0;
  var totalW = col ? cw : ws.reduce(function (a, b) { return a + b; }, 0) + gap * (n - 1), sc = col ? 1 : Math.min(1, (A.w * 0.96) / totalW), totalH = col ? n * ch + (n - 1) * gap : ch;
  var title = String(p.title || ""), tf = fitFont($, title, "text", 52 * k, A.w * 0.9, { weight: 700 }), th = title ? capSize($, tf) + 80 * k : 0, y0 = H / 2 - (totalH * sc + th) / 2 + th;
  if (title) s += M.text("title", Object.assign({ at: tin, "in": "rise", distance: 20, dur: 0.5, out: "none" }, tf, { x: W / 2, y: capTopY($, tf, y0 - th), anchor: "middle", fill: c.fg }), title);
  // Which stage is live: one more every hold.
  var cur = Math.max(0, Math.min(n - 1, Math.floor((t - tin - 0.9) / p.hold))), allDone = t > tin + 0.9 + (n - 1) * p.hold + p.hold * 0.9, rail = "", x = W / 2 - totalW / 2;
  states.forEach(function (label, i) {
    var w = col ? cw : ws[i], cx0 = col ? W / 2 - cw / 2 : x, cy0 = col ? y0 + i * (ch + gap) : y0, state = i < cur || (allDone && i === cur) ? "done" : i === cur ? "live" : "wait";
    var at = tin + 0.9 + i * p.hold, pulse = state === "live" ? $.bump(t, at, 0.08, 0.3) : 0, ink = state === "live" ? $.on(c.accent) : state === "done" ? c.mute : $.rgba(c.fg, 0.55);
    var m = $.rect(cx0, cy0, w, ch, { r: ch / 2, fill: state === "live" ? c.accent : state === "done" ? $.rgba(c.fg, 0.07) : "none", stroke: state === "wait" ? $.rgba(c.fg, 0.3) : "none", sw: 1.5 * k, shadow: state === "live" ? "md" : null });
    var ix = cx0 + ch * 0.5, iy = cy0 + ch / 2;
    if (state === "done") m += tick($, t, i === cur ? at + p.hold * 0.9 : at + p.hold, ix, iy, ch * 0.34, readable($, c.accent, c.bg, 3));
    else if (state === "live") m += spinner($, ix, iy, ch * 0.2, (t * 1.4) % 1, ink);
    else m += $.circle(ix, iy, ch * 0.09, { fill: $.rgba(c.fg, 0.4) });
    m += $.text(label.toUpperCase(), Object.assign({}, f, { x: cx0 + ch * 0.92, y: midY($, f, iy), fill: ink }));
    rail += M.part("rail", { at: tin + 0.25 + i * 0.07, "in": "pop", dur: 0.45, out: "none", box: { x: cx0, y: cy0, w: w, h: ch } }, '<g transform="' + $.tf({ s: 1 + 0.06 * pulse, ox: cx0 + w / 2, oy: iy }) + '">' + m + "</g>");
    if (!col && i < n - 1) rail += $.line(x + w + 6 * k, iy, x + w + gap - 6 * k, iy, { stroke: $.rgba(c.fg, i < cur ? 0.5 : 0.18), sw: 2 * k });
    if (i === Math.round(p.badgeAt) - 1 && String(p.badge || "") && i <= cur) {
      var bf = Object.assign({}, $.font("text"), { size: 32 * k, weight: 700 }), b = String(p.badge), bw = $.measure(b, bf) + 36 * k, bh = bf.size * 1.9, bx = col ? cx0 + w - bw * 0.6 : cx0 + w / 2 - bw / 2, by = col ? cy0 - bh * 0.55 : cy0 - bh - 14 * k;
      rail += M.part("badge", { at: at + 0.25, "in": "pop", dur: 0.45, out: "none", box: { x: bx, y: by, w: bw, h: bh } }, $.rect(bx, by, bw, bh, { r: bh / 2, fill: c.fg, shadow: "md" }) + textMid($, b, Object.assign({}, bf, { x: bx + bw / 2, cy: by + bh / 2, anchor: "middle", fill: c.bg })));
    }
    if (i > 0 && t >= at) $.pop(t, at);
    x += w + gap;
  });
  s += col ? rail : camera($, sc, W / 2, y0 + ch / 2, 0, 0, rail);
  return s;
}
function spinner($, cx, cy, r, turn, color) { return '<g transform="rotate(' + $.fx(turn * 360) + " " + $.fx(cx) + " " + $.fx(cy) + ')"><circle cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" r="' + $.fx(r) + '" fill="none" stroke="' + color + '" stroke-width="' + $.fx(r * 0.36) + '" stroke-linecap="round" stroke-dasharray="' + $.fx(r * 3.6) + " " + $.fx(r * 2.7) + '"/></g>'; }
