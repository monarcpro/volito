function frame(t, $) {
  var p = $.data, k = $.k, M = motion($, t), T = codeTheme($, p.theme), tin = $.beat("in", 0.2), tH = Math.max(tin + 0.3, $.beat("highlight", p.at));
  var lines = codeLines(p.code, 22), b = codeBox($, 0, lines), win = codeWindow($, b.x, b.y, b.w, b.h, T, { file: p.file }), G = codeGrid($, lines, win.body, {});
  var s = codeGround($, M) + M.part("window", { at: tin, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: b }, win.m);
  var first = Math.max(0, Math.min(lines.length - 1, Math.round(p.line) - 1)), count = Math.max(1, Math.min(lines.length - first, Math.round(p.lines)));
  // The band comes down from the top of the file and lands on the line; the rest dims once it has.
  var e = $.E.out5($.seg(t, tH, tH + 0.6)), by = G.y + first * G.lh * e, dim = $.seg(t, tH + 0.25, tH + 0.7), m = "";
  var band = $.rect(win.body.x, by, win.body.w, G.lh * count, { fill: $.rgba(T.kw, 0.16 * Math.min(1, e * 3)) }) + $.rect(win.body.x, by, 6 * k, G.lh * count, { fill: T.kw, op: Math.min(1, e * 3) });
  lines.forEach(function (ln, i) { var on = i >= first && i < first + count, y = G.y + i * G.lh; m += codeNumber($, T, G, i + 1, y, { color: on && dim > 0.5 ? T.fg : T.mute }) + codeLine($, T, G, ln, y, { dim: on ? 0 : 0.5 * dim }); });
  s += M.part("band", { "in": "none", out: "none", vary: false }, t >= tH ? $.clip(win.body.x, win.body.y, win.body.w, win.body.h, 0, band) : "");
  s += M.part("code", { at: tin + 0.4, "in": "fade", dur: 0.4, out: "none", vary: false, box: win.body }, $.clip(win.body.x, win.body.y, win.body.w, win.body.h, 0, m));
  var note = String(p.note || "");
  if (note) {
    var f = Object.assign({}, $.font("text"), { size: 30 * k, weight: 700 }), fit = fitFont($, note, "text", f.size, b.w * 0.7, { weight: 700 }), tw = $.measure(note, fit) + 52 * k, th = fit.size * 2.1;
    var ny = G.y + (first + count) * G.lh + 14 * k, below = ny + th < win.body.y + win.body.h - 10 * k, nx = Math.min(b.x + b.w - tw - 30 * k, Math.max(G.x, b.x + b.w - tw - 30 * k));
    if (!below) ny = G.y + first * G.lh - th - 14 * k;
    s += M.part("note", { at: tH + 0.6, "in": "pop", dur: 0.45, out: "none", box: { x: nx, y: ny, w: tw, h: th } }, $.rect(nx, ny, tw, th, { r: th / 2, fill: T.kw, shadow: "md" }) + textMid($, note, Object.assign({}, fit, { x: nx + tw / 2, cy: ny + th / 2, anchor: "middle", fill: $.on(T.kw) })));
  }
  if (t >= tH) $.enter(t, tH, { dy: 120 });
  return s;
}
