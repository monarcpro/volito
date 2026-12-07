function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3);
  let s = litGround(M, $, t);
  const ws = markedWords(p.text).map(function (w) { return { word: w.marked ? w.word : $.case(w.word), marked: w.marked }; });
  if (!ws.length) return s;
  const line = ws.map(function (w) { return w.word; }).join(" ");
  const f = fitFont($, line, "display", Math.min(A.h * 0.28, 230 * k), A.w * (A.wide ? 0.84 : 0.94), { ls: -0.035 });
  const space = f.size * 0.26, widths = ws.map(function (w) { return $.measure(w.word, f); });
  // How much of each word has arrived: the phrase's width follows it, so the line re-centres as it grows.
  const e = ws.map(function (_, i) { return $.E.out5($.seg(t, tin + i * p.gap, tin + i * p.gap + 0.55)); });
  let total = 0;
  for (let i = 0; i < ws.length; i++) total += e[i] * (widths[i] + (i ? space : 0));
  let x = W / 2 - total / 2, m = "";
  const y = midY($, f, H / 2), ink = accentInk($), travel = W * 0.32;
  for (let i = 0; i < ws.length; i++) {
    if (i) x += space * e[i];
    if (e[i] > 0) m += '<g transform="translate(' + $.fx(travel * (1 - e[i])) + ' 0)">' + $.text(ws[i].word, Object.assign({}, f, { x: x, y: y, fill: ws[i].marked ? ink : c.fg, op: Math.min(1, e[i] * 1.6) })) + "</g>";
    x += widths[i] * e[i];
    if (t >= tin + i * p.gap) $.enter(t, tin + i * p.gap, { dx: travel });
  }
  return s + M.part("words", { "in": "none", out: "fade", box: { x: W / 2 - total / 2, y: y, w: Math.max(1, total), h: f.size } }, m);
}
