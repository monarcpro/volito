function frame(t, $) {
  var p = $.data, k = $.k, W = $.W, H = $.H, M = motion($, t), T = codeTheme($, p.theme), tin = $.beat("in", 0.2);
  var lines = codeLines(p.code, 14), b = codeBox($, 0, lines), win = codeWindow($, b.x, b.y, b.w, b.h, T, { file: p.file }), G = codeGrid($, lines, win.body, {});
  var s = codeGround($, M) + M.part("window", { at: tin, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: b }, win.m);
  var t0 = tin + 0.6, dur = p.assembleFor, sharp = $.seg(t, t0 + dur - 0.1, t0 + dur + 0.35), pts = "", n = 0, sz = G.cw * 0.5;
  // One point for each character cell, up to a few hundred: it starts scattered and eases onto its cell.
  if (sharp < 1) lines.forEach(function (ln, r) {
    var col = 0;
    codeTokens(ln).forEach(function (tk) {
      var chars = Array.from(tk.t);
      if (tk.k !== "ws") chars.forEach(function (_, j) {
        n++; if (n > 520) return;
        var h1 = $.hash(n * 3.17 + 1), h2 = $.hash(n * 7.31 + 2), h3 = $.hash(n * 1.93 + 3), e = $.E.out5($.seg(t, t0 + h3 * dur * 0.45, t0 + dur * (0.55 + 0.45 * h3)));
        var tx = G.x + (col + j + 0.5) * G.cw, ty = G.y + (r + 0.5) * G.lh, ang = h1 * 6.283, rad = (0.4 + 0.6 * h2) * Math.max(W, H) * 0.6;
        var x = tx + Math.cos(ang + (1 - e) * 2.2) * rad * (1 - e), y = ty + Math.sin(ang + (1 - e) * 2.2) * rad * (1 - e);
        pts += '<rect x="' + $.fx(x - sz / 2) + '" y="' + $.fx(y - sz / 2) + '" width="' + $.fx(sz) + '" height="' + $.fx(sz * (1 + 0.6 * e)) + '" rx="' + $.fx(sz * 0.3) + '" fill="' + codeColor(T, tk.k) + '" opacity="' + $.fx((0.35 + 0.65 * e) * $.fadeIn(t, t0, 0.3) * (1 - sharp)) + '"/>';
      });
      col += chars.length;
    });
  });
  var text = "";
  if (sharp > 0) lines.forEach(function (ln, i) { text += codeNumber($, T, G, i + 1, G.y + i * G.lh, { op: 0.75 * sharp }) + codeLine($, T, G, ln, G.y + i * G.lh, { op: sharp }); });
  if (t >= t0 + dur) $.pop(t, t0 + dur);
  return s + M.part("code", { "in": "none", out: "none", vary: false, box: win.body }, pts + text);
}
function sound($) { var tin = $.beat("in", 0.2), d = $.data.assembleFor; return { cues: [{ at: tin + 0.6, kind: "riser", dur: d, level: 0.7 }, { at: tin + 0.6, kind: "shimmer", dur: d, level: 0.5 }, { at: tin + 0.6 + d, kind: "hit", level: 0.8 }] }; }
