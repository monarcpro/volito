// The old way as a dim list; a bright edge sweeps across and leaves the new way, ticked, in the same rows.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tWipe = $.beat("wipe", 2.1), wd = 0.9;
  const olds = rowsText(p.before, 4), news = rowsText(p.after, 4), n = Math.max(olds.length, news.length);
  const rf = Object.assign({}, $.font("text"), { size: (A.tall ? 60 : 58) * k, weight: 600 });
  const rh = rf.size * 2.3, ts = (A.tall ? 100 : 96) * k, th = ts * 1.5;
  // The column is as wide as its longest row, so the block sits in the middle of the frame, not to one side.
  let widest = 0;
  olds.concat(news).forEach(function (r) { widest = Math.max(widest, $.measure(r, rf)); });
  const cw = Math.min(A.w, Math.max(widest + rf.size * 1.5, 760 * k)), x = W / 2 - cw / 2;
  const top = H / 2 - (th + n * rh) / 2;
  const q = ease01($, t, tWipe, tWipe + wd, "inOut"), edge = W * q;
  // One side of the picture: its ground, its title and its rows with a mark each.
  const side = function (isNew) {
    let m = isNew ? stage($, { light: [0.3, 0.3], depth: "beams", strength: 1.05 }) : stage($, { light: [0.7, 0.3], depth: "grid", tone: c.red, strength: 0.45, rim: false });
    const title = setHeadline($, isNew ? p.afterTitle : p.beforeTitle, { x: x, anchor: "start", size: ts, maxW: cw, lines: 1, fill: isNew ? c.fg : c.mute, y: top });
    title.lines.forEach(function (ln) { ln.words.forEach(function (w) { m += $.text(w.text, Object.assign({}, w.font, { x: w.x, y: w.y, fill: w.fill })); }); });
    (isNew ? news : olds).forEach(function (text, i) {
      const cy = top + th + i * rh + rh / 2, r = rf.size * 0.44, bx = x + r;
      // Old rows arrive one after another; new rows are there when the edge uncovers them, and tick as it passes.
      const at = isNew ? tWipe + wd * 0.35 + i * 0.16 : tin + 0.2 + i * 0.14;
      const on = isNew ? 1 : $.E.out3($.seg(t, at, at + 0.4));
      let row = "";
      if (isNew) row += tickBadge($, t, at, bx, cy, r, c.accent);
      else row += $.circle(bx, cy, r, { fill: $.rgba(c.red, 0.14) }) + $.path("M" + $.fx(bx - r * 0.36) + " " + $.fx(cy - r * 0.36) + "L" + $.fx(bx + r * 0.36) + " " + $.fx(cy + r * 0.36) + "M" + $.fx(bx + r * 0.36) + " " + $.fx(cy - r * 0.36) + "L" + $.fx(bx - r * 0.36) + " " + $.fx(cy + r * 0.36), { stroke: c.red, sw: 4 * k });
      const tf = fitFont($, text, "text", rf.size, cw - r * 3.4, { weight: 600 });
      row += textMid($, text, Object.assign({}, tf, { x: x + r * 3.2, cy: cy, fill: isNew ? c.fg : c.mute }));
      if (i < n - 1) row += $.line(x, cy + rh / 2, x + cw, cy + rh / 2, { stroke: $.rgba(c.fg, 0.08), sw: 1.5 * k });
      m += $.g({ op: on, transform: $.tf({ y: (1 - on) * 18 * k }) }, row);
    });
    return m;
  };
  let s = "";
  if (q < 1) s += M.part("before", { in: "none", out: "none", vary: false }, side(false));
  if (q > 0) {
    s += M.part("after", { in: "none", out: "none", vary: false }, $.clip(0, 0, edge, H, 0, side(true)));
    // The edge itself: a line of light with a soft trail behind it.
    if (q < 1) s += M.part("edge", { in: "none", out: "none", vary: false }, $.rect(edge - 90 * k, 0, 90 * k, H, { fill: $.gradient([[0, c.accent2, 0], [1, c.accent2, 0.3]], { angle: 90 }) }) + $.rect(edge - 3 * k, 0, 6 * k, H, { fill: c.accent2 }));
  }
  $.enter(t, tWipe, { dx: W * 0.5 });
  return s;
}
