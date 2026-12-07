function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15);
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const head = chartHead($, M, t, tin, p.title, A, k);
  s += head.s;
  let top = head.y;
  if (p.subtitle) {
    const sf = fitFont($, String(p.subtitle), "text", (A.tall ? 34 : 30) * k, A.w, { weight: 500 });
    s += M.text("title", Object.assign({ at: tin + 0.15, in: "fade", dur: 0.4 }, sf, { x: A.x, y: top - 26 * k, fill: c.mute }), String(p.subtitle));
    top += sf.size * 1.1 + 8 * k;
  }
  const rows = p.rows || [], n = Math.max(1, rows.length), barCol = seriesColor($, 0), lineCol = c.fg;
  const bfmt = function (v) { return fmtNum(v, p.barDecimals, p.barPrefix, p.barSuffix); }, lfmt = function (v) { return fmtNum(v, p.lineDecimals, p.linePrefix, p.lineSuffix); };
  // The key: a block for the bars, a stroke with a dot for the line.
  const gf = Object.assign({}, $.font("text"), { size: 26 * k, weight: 600 }), ky = top + gf.size * 0.6, k2 = A.x + 34 * k + $.measure(String(p.barName), gf) + 44 * k;
  s += M.part("key", { at: tin + 0.3, in: "fade", dur: 0.4, out: "fade" },
    $.rect(A.x, ky - 11 * k, 22 * k, 22 * k, { r: 5 * k, fill: barCol }), $.text(String(p.barName), Object.assign({}, gf, { x: A.x + 34 * k, y: midY($, gf, ky), fill: c.fg })),
    $.line(k2, ky, k2 + 40 * k, ky, { stroke: lineCol, sw: 5 * k }), $.circle(k2 + 20 * k, ky, 8 * k, { fill: c.bg, stroke: lineCol, sw: 4 * k }), $.text(String(p.lineName), Object.assign({}, gf, { x: k2 + 54 * k, y: midY($, gf, ky), fill: c.fg })));
  top += gf.size * 2.6;
  const ff = Object.assign({}, $.font("mono"), { size: 20 * k, ls: 0.02 }), xf = Object.assign({}, $.font("text"), { size: 26 * k, weight: 600 });
  const base = A.y + A.h - (p.source ? ff.size * 2.2 : 0) - xf.size * 1.9;
  const raw = Math.max.apply(null, rows.map(function (r) { return Number(r.bar) || 0; }).concat([1])), step = niceStep(raw, 4), bmax = step * Math.ceil(raw / step - 1e-9);
  const tickW = $.measure(bfmt(bmax), ff) + 18 * k, px = A.x + tickW, pw = A.w - tickW, ph = base - top, barH = ph * 0.84;
  let grid = "";
  for (let v = 0; v <= bmax + 1e-9; v += step) {
    const y = base - (v / bmax) * barH;
    grid += $.line(px, y, px + pw, y, { stroke: $.rgba(c.fg, v ? 0.1 : 0.4), sw: (v ? 1.5 : 2) * k }) + $.text(bfmt(v), Object.assign({}, ff, { x: px - 14 * k, y: midY($, ff, y), anchor: "end", fill: c.mute }));
  }
  const slot = pw / n, bw = Math.min(slot * 0.56, 130 * k);
  let bars = "";
  rows.forEach(function (r, i) {
    const at = tin + 0.5 + i * 0.09, g = $.E.out3($.seg(t, at, at + 0.7)), v = Number(r.bar) || 0, full = (v / bmax) * barH, cx = px + slot * (i + 0.5);
    if (g > 0) bars += $.rect(cx - bw / 2, base - full * g, bw, full * g, { r: Math.min(8 * k, bw * 0.12), fill: barCol });
    const str = bfmt(v), f = fitFont($, str, "mono", 24 * k, bw - 12 * k, { weight: 700 }), inside = full > f.size * 2.4;
    bars += $.text(str, Object.assign({}, f, { x: cx, y: inside ? base - f.size * 1.55 : base - full - f.size * 1.5, anchor: "middle", fill: inside ? $.on(barCol) : c.fg, op: $.fadeIn(t, at + 0.5, 0.3) }));
    const xl = fitFont($, String(r.label), "text", xf.size, slot - 10 * k, { weight: 600 });
    grid += $.text(String(r.label), Object.assign({}, xl, { x: cx, y: base + xf.size * 0.55, anchor: "middle", fill: c.mute }));
  });
  s += M.part("grid", { at: tin + 0.25, in: "fade", dur: 0.5, out: "fade", vary: false }, grid) + M.part("bars", { at: tin + 0.45, in: "none", out: "fade" }, bars);
  // The line rides above the bars on its own scale, so its values never sit on theirs.
  const lv = rows.map(function (r) { return Number(r.line) || 0; }), l0 = Math.min.apply(null, lv), l1 = Math.max.apply(null, lv);
  const pts = rows.map(function (r, i) { return [px + slot * (i + 0.5), base - ph * (0.34 + 0.52 * (l1 > l0 ? (lv[i] - l0) / (l1 - l0) : 0.5))]; });
  const at2 = tin + 0.75 + n * 0.09, g2 = $.seg(t, at2, at2 + 1.1), df = Object.assign({}, $.font("mono"), { size: 22 * k, weight: 700 });
  let line = "";
  if (g2 > 0 && n > 1) { const d = "M" + pts.map(function (q) { return $.fx(q[0]) + " " + $.fx(q[1]); }).join("L"); line += $.path(d, { stroke: c.bg, sw: 11 * k, draw: g2 }) + $.path(d, { stroke: lineCol, sw: 5 * k, draw: g2 }); }
  pts.forEach(function (q, i) {
    const at = at2 + (n > 1 ? i / (n - 1) : 0) * 1.05;
    if (t < at) return;
    const str = lfmt(lv[i]), w = $.measure(str, df) + 18 * k, h = df.size * 1.5, yy = q[1] - 18 * k - h;
    line += $.circle(q[0], q[1], 9 * k * Math.min(1.25, $.pop(t, at)), { fill: c.bg, stroke: lineCol, sw: 4 * k });
    line += $.g({ op: $.fadeIn(t, at + 0.05, 0.25) }, $.rect(q[0] - w / 2, yy, w, h, { r: h / 2, fill: c.fg }), $.text(str, Object.assign({}, df, { x: q[0], y: midY($, df, yy + h / 2), anchor: "middle", fill: c.bg })));
  });
  s += M.part("line", { at: at2, in: "none", out: "fade" }, line);
  if (p.source) s += M.text("legend", Object.assign({ at: tin + 0.9, in: "fade", dur: 0.5 }, ff, { x: A.x, y: A.y + A.h - ff.size * 1.2, fill: c.mute }), String(p.source));
  return s;
}
