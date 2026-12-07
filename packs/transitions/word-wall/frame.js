function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t);
  const ph = phases($, t), col = paints($, p.colors), rows = Math.round(p.rows), rh = H / rows, word = $.case(p.word) || "NEXT";
  const f = Object.assign({}, $.font("display"), { size: rh * 0.86, ls: -0.02 }), unit = $.measure(word, f) + rh * 0.4, n = Math.ceil(W / unit) + 2;
  // Before the cut: ink on the cover colour. After it: the two change places.
  const bg = ph.before ? col.cover : col.lead, ink = ph.before ? $.on(col.cover) : $.on(col.lead);
  let s = "";
  for (let i = 0; i < rows; i++) {
    const lag = (i / rows) * 0.4, a = $.E.out3($.clamp((ph.cover - lag) / 0.6)), b = $.E.in3($.clamp((ph.uncover - lag) / 0.6)), dir = i % 2 ? 1 : -1;
    if (ph.before ? a <= 0 : b >= 1) continue;
    const dx = ph.before ? dir * (1 - a) * (W + unit) : -dir * b * (W + unit), y = i * rh, shift = (i % 2) * unit * 0.5;
    let row = $.rect(-unit, y, W + unit * 2, rh + 1, { fill: bg });
    // Every other word is a tint of the ink (a colour, not an opacity: a faded word off the frame is a layer the
    // renderer cannot place), and words that have slid off the frame are not drawn at all.
    for (let j = -1; j < n; j++) { const x = j * unit - shift; if (x + dx > W + 4 || x + unit + dx < -4) continue; row += $.text(word, Object.assign({}, f, { within: { x: -1e5, y: -1e5, w: 2e5, h: 2e5 }, x: x, y: midY($, f, y + rh / 2), fill: j % 2 ? $.mix(bg, ink, 0.66) : ink })); }
    s += '<g transform="translate(' + $.fx(dx) + ' 0)">' + row + "</g>";
  }
  return M.part("cover", { in: "none", out: "none", vary: false }, s) + cutWord(M, $, t, p.label, bg);
}
