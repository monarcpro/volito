function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), steps = (p.steps || []).slice(0, 4), n = steps.length, col = !A.wide;
  var s = ground($, M, { light: [0.5, 0.56], depth: "none" }), hd = headTop($, M, p.headline, tin);
  s += hd.m;
  var top = A.y + hd.h, areaH = A.y + A.h - top, gap = (col ? 56 : 70) * k;
  var cw = col ? Math.min(A.w * 0.86, 760 * k) : (A.w - gap * (n - 1)) / n, ch = col ? Math.min((areaH - gap * (n - 1)) / n, cw * 0.44) : Math.min(areaH * 0.7, cw * 0.82);
  var gw = col ? cw : n * cw + (n - 1) * gap, gh = col ? n * ch + (n - 1) * gap : ch, x0 = W / 2 - gw / 2, y0 = top + (areaH - gh) / 2;
  var centres; void steps.map(function (_, i) { return col ? [W / 2, y0 + i * (ch + gap) + ch / 2] : [x0 + i * (cw + gap) + cw / 2, y0 + ch / 2]; });
  // The line: through every card's middle, a little past each end.
  // The line is a rail beside the cards (under them on a wide frame, left of them on a tall one), with a node for each.
  var railOff = 56 * k;
  if (col) x0 += railOff / 2; else y0 -= railOff / 2;
  centres = steps.map(function (_, i) { return col ? [x0 + cw / 2, y0 + i * (ch + gap) + ch / 2] : [x0 + i * (cw + gap) + cw / 2, y0 + ch / 2]; });
  var a = col ? [x0 - railOff, y0 - 10 * k] : [x0 - 10 * k, y0 + ch + railOff], b = col ? [x0 - railOff, y0 + gh + 10 * k] : [x0 + gw + 10 * k, y0 + ch + railOff], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  var tt = Math.max(0, t - tin - 0.9) * p.speed, period = 1.3 * n + 0.8, u = ((tt % period) / (1.3 * n)), head2 = Math.min(1.12, u), ink = readable($, c.accent, c.bg, 3);
  var beam = $.line(a[0], a[1], b[0], b[1], { stroke: $.rgba(c.fg, 0.16), sw: 3 * k, p: $.E.out3($.seg(t, tin + 0.3, tin + 1)) });
  if (t > tin + 0.9 && head2 < 1.1) {
    var len = 0.16, h0 = Math.max(0, head2 - len), h1 = Math.min(1, head2), fid = $.uid("tb");
    if (h1 > h0) {
      var dash = '<line x1="' + $.fx(a[0] + (b[0] - a[0]) * h0) + '" y1="' + $.fx(a[1] + (b[1] - a[1]) * h0) + '" x2="' + $.fx(a[0] + (b[0] - a[0]) * h1) + '" y2="' + $.fx(a[1] + (b[1] - a[1]) * h1) + '" stroke="' + ink + '" stroke-linecap="round" stroke-width="';
      $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="' + $.fx(Math.min(a[0], b[0]) - 60 * k) + '" y="' + $.fx(Math.min(a[1], b[1]) - 60 * k) + '" width="' + $.fx(Math.abs(b[0] - a[0]) + 120 * k) + '" height="' + $.fx(Math.abs(b[1] - a[1]) + 120 * k) + '"><feGaussianBlur stdDeviation="' + $.fx(10 * k) + '"/></filter>');
      beam += '<g filter="url(#' + fid + ')">' + dash + $.fx(14 * k) + '"/></g>' + dash + $.fx(5 * k) + '"/>';
    }
  }
  void L;
  s += M.part("beam", { "in": "none", out: "none", vary: false }, beam);
  var icons = ["video", "brain", "send", "sparkle"];
  steps.forEach(function (it, i) {
    var x = centres[i][0] - cw / 2, y = centres[i][1] - ch / 2, node = col ? [a[0], centres[i][1]] : [centres[i][0], a[1]], where = (col ? node[1] - a[1] : node[0] - a[0]) / L, d = Math.abs(head2 - 0.08 - where), lit = t > tin + 0.9 ? Math.max(0, 1 - d / 0.14) : 0;
    s += M.part("beam", { at: tin + 0.5 + i * 0.12, "in": "pop", dur: 0.4, out: "none", box: { x: node[0] - 12 * k, y: node[1] - 12 * k, w: 24 * k, h: 24 * k } }, $.circle(node[0], node[1], (10 + 5 * lit) * k, { fill: lit > 0.3 ? ink : c.bg, stroke: lit > 0.3 ? ink : $.rgba(c.fg, 0.4), sw: 2.5 * k }) + $.line(node[0], node[1], col ? x : node[0], col ? node[1] : y + ch, { stroke: $.rgba(c.fg, 0.16 + 0.4 * lit), sw: 2 * k }));
    var m = featureCard($, x, y, cw, ch, { icon: icons[i % 4], title: it.title, body: it.body, lit: lit });
    s += M.part("cards", { at: tin + 0.35 + i * 0.12, "in": "rise", distance: 40, dur: 0.55, out: "none", box: { x: x, y: y, w: cw, h: ch } }, '<g transform="translate(0 ' + $.fx(-lit * 14 * k) + ')">' + m + "</g>");
  });
  return s;
}
