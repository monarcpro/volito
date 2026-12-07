function frame(t, $) {
  var p = $.data, k = $.k, M = motion($, t), T = codeTheme($, p.theme), tin = $.beat("in", 0.2), tM = Math.max(tin + 0.4, $.beat("morph", p.morphAt));
  var A0 = codeLines(p.before, 18), B0 = codeLines(p.after, 18), b = codeBox($, 0, A0.length > B0.length ? A0 : B0), win = codeWindow($, b.x, b.y, b.w, b.h, T, { file: p.file });
  var G = codeGrid($, A0.concat(B0), win.body, { rows: Math.max(A0.length, B0.length), gutter: false });
  var s = codeGround($, M) + M.part("window", { at: tin, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: b }, win.m);
  // Every token with its column and row, in both versions.
  var place = function (lines) { var out = []; lines.forEach(function (ln, r) { var col = 0; codeTokens(ln).forEach(function (tk) { var len = Array.from(tk.t).length; if (tk.k !== "ws") out.push({ t: tk.t, k: tk.k, col: col, row: r, used: false }); col += len; }); }); return out; };
  var a = place(A0), bb = place(B0), e = $.E.inOut3($.seg(t, tM, tM + 0.9)), m = "", f = G.font, ty = (G.lh - f.size) / 2;
  // Pair each token of the new version with the nearest unused one of the same text in the old.
  bb.forEach(function (q) { var best = null, bd = 1e9; a.forEach(function (o) { if (!o.used && o.t === q.t) { var d = Math.abs(o.row - q.row) * 40 + Math.abs(o.col - q.col); if (d < bd) { bd = d; best = o; } } }); if (best) { best.used = true; q.from = best; } });
  var draw = function (txt, kind, col, row, op) { return op > 0.01 ? $.text(txt, Object.assign({}, f, { x: G.x + col * G.cw, y: G.y + row * G.lh + ty, fill: codeColor(T, kind), italic: kind === "com", op: op })) : ""; };
  a.forEach(function (o) { if (!o.used) m += draw(o.t, o.k, o.col, o.row, 1 - $.seg(e, 0, 0.5)); });
  bb.forEach(function (q) { m += q.from ? draw(q.t, q.k, $.lerp(q.from.col, q.col, e), $.lerp(q.from.row, q.row, e), 1) : draw(q.t, q.k, q.col, q.row, $.seg(e, 0.5, 1)); });
  if (t >= tM) $.enter(t, tM, { dx: 160 });
  return s + M.part("code", { at: tin + 0.4, "in": "fade", dur: 0.4, out: "none", vary: false, box: win.body }, $.clip(win.body.x, win.body.y, win.body.w, win.body.h, 0, m));
}
