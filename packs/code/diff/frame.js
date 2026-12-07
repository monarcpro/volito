function frame(t, $) {
  var p = $.data, k = $.k, M = motion($, t), T = codeTheme($, p.theme), tin = $.beat("in", 0.2), tC = Math.max(tin + 0.4, $.beat("change", p.changeAt));
  var A0 = codeLines(p.before, 18), B0 = codeLines(p.after, 18), n = A0.length, m0 = B0.length, i, j;
  // The longest run of lines both versions share, by the usual table; the walk back gives same / removed / added.
  var L = [];
  for (i = 0; i <= n; i++) { L.push([]); for (j = 0; j <= m0; j++) L[i].push(0); }
  for (i = n - 1; i >= 0; i--) for (j = m0 - 1; j >= 0; j--) L[i][j] = A0[i] === B0[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  var rows = []; i = 0; j = 0;
  while (i < n || j < m0) { if (i < n && j < m0 && A0[i] === B0[j]) { rows.push({ k: "same", t: A0[i] }); i++; j++; } else if (i < n && (j >= m0 || L[i + 1][j] >= L[i][j + 1])) { rows.push({ k: "del", t: A0[i] }); i++; } else { rows.push({ k: "add", t: B0[j] }); j++; } }
  var b = codeBox($, 0, rows.map(function (r) { return r.t; }).slice(0, Math.max(n, m0) + 1)), win = codeWindow($, b.x, b.y, b.w, b.h, T, { file: p.file, lang: "diff" });
  var G = codeGrid($, rows.map(function (r) { return r.t; }), win.body, { rows: Math.max(n, m0) + 1, cols: Math.max.apply(null, rows.map(function (r) { return Array.from(r.t).length; })) + 2 });
  var s = codeGround($, M) + M.part("window", { at: tin, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: b }, win.m);
  // Marked, then: removed lines close while added ones open.
  var mark = $.seg(t, tC, tC + 0.3), move = $.E.inOut3($.seg(t, tC + 0.7, tC + 1.35)), y = G.y, m = "", na = 0, nd = 0, num = 1;
  rows.forEach(function (r) {
    var h = r.k === "del" ? G.lh * (1 - move) : r.k === "add" ? G.lh * move : G.lh, col = r.k === "del" ? T.del : T.add;
    if (r.k === "add") na++; if (r.k === "del") nd++;
    if (h > 0.5) {
      var row = "";
      if (r.k !== "same") row += $.rect(win.body.x, y, win.body.w, G.lh, { fill: $.rgba(col, 0.16 * (r.k === "del" ? mark : 1)) }) + $.rect(win.body.x, y, 5 * k, G.lh, { fill: col, op: r.k === "del" ? mark : 1 }) + $.text(r.k === "del" ? "−" : "+", Object.assign({}, G.font, { x: G.x - G.cw * 1.1, y: y + (G.lh - G.font.size) / 2, anchor: "middle", fill: col, op: r.k === "del" ? mark : 1 }));
      else row += codeNumber($, T, G, num, y);
      row += codeLine($, T, G, r.t, y, { dim: r.k === "del" ? 0.35 * mark : 0 });
      m += $.clip(win.body.x, y, win.body.w, h, 0, row);
    }
    if (r.k !== "del" || move < 0.5) num++;
    y += h;
  });
  s += M.part("code", { at: tin + 0.4, "in": "fade", dur: 0.4, out: "none", vary: false, box: win.body }, $.clip(win.body.x, win.body.y, win.body.w, win.body.h, 0, m));
  var f = Object.assign({}, $.font("mono"), { size: 28 * k, weight: 700 }), lab = "+" + na + "  −" + nd, tw = $.measure(lab, f) + 44 * k, th = f.size * 2;
  s += M.part("tally", { at: tC + 1.2, "in": "pop", dur: 0.45, out: "none", box: { x: b.x + b.w - tw - 24 * k, y: b.y + b.h - th - 24 * k, w: tw, h: th } }, $.rect(b.x + b.w - tw - 24 * k, b.y + b.h - th - 24 * k, tw, th, { r: th / 2, fill: T.panel, stroke: T.line, sw: 1.5 * k }) + $.text("+" + na, Object.assign({}, f, { x: b.x + b.w - tw - 24 * k + 22 * k, y: midY($, f, b.y + b.h - th / 2 - 24 * k), fill: T.add })) + $.text("−" + nd, Object.assign({}, f, { x: b.x + b.w - 24 * k - 22 * k, y: midY($, f, b.y + b.h - th / 2 - 24 * k), anchor: "end", fill: T.del })));
  if (t >= tC) $.pop(t, tC);
  if (t >= tC + 0.7) $.enter(t, tC + 0.7, { dy: 80 });
  return s;
}
