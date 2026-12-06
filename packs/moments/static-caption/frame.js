// A caption in solid boxes, like one pinned to a post: it lands at once and holds while the camera drifts in.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.12);
  const lines = rowsText(p.lines, 4);
  if (!lines.length) return "";
  const hot = Math.round(Number(p.accentLine) || 0) - 1;
  // One size for all lines: the longest sets it.
  const base = Object.assign({}, $.font("display"), { ls: -0.03 });
  let size = (A.tall ? 92 : A.square ? 88 : 104) * k, widest = 1;
  lines.forEach(function (l) { widest = Math.max(widest, $.measure(l, Object.assign({}, base, { size: 100 })) / 100); });
  const padX = 0.36, room = A.w * 0.96;
  size = Math.min(size, room / (widest + padX * 2));
  const f = Object.assign({}, base, { size: size });
  const bh = size * 1.5, step = bh * 0.94, total = step * (lines.length - 1) + bh;
  const y0 = H / 2 - total / 2;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.5], depth: "rings", strength: 0.9 }));
  let boxes = "";
  lines.forEach(function (l, i) {
    const w = $.measure(l, f) + size * padX * 2, x = W / 2 - w / 2, y = y0 + i * step;
    const fill = i === hot ? c.accent : c.fg, ink = i === hot ? $.on(c.accent) : c.bg;
    // They land together, each a hair after the one above: read as one caption, not as a list.
    const at = tin + i * 0.045, q = $.E.out3($.clamp((t - at) / 0.2));
    $.pop(t, at);
    if (t < at) return;
    boxes += '<g transform="' + $.tf({ s: 0.9 + 0.1 * q, ox: W / 2, oy: y + bh / 2 }) + '" opacity="' + $.fx(Math.min(1, q * 1.6)) + '">' + $.rect(x, y, w, bh, { r: size * 0.2, fill: fill, shadow: "md" }) + textMid($, l, Object.assign({}, f, { x: W / 2, cy: y + bh / 2, anchor: "middle", fill: ink })) + "</g>";
  });
  // The camera drifts in the whole time: the one thing that tells the viewer it is a film.
  return s + camera($, 1 + 0.035 * $.seg(t, 0, $.dur), W / 2, H / 2, 0, 0, M.part("caption", { in: "none", out: "none" }, boxes));
}
