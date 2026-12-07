function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), secs = (p.sections || []).slice(0, 6), n = secs.length, pitch = H * 0.72;
  // The scroll: steady through the middle, slowing into the last section.
  var u = $.seg(t, tin + 0.6, tin + 0.6 + p.travel), e = u < 0.7 ? u * 1.12 * (0.7 / 0.784) : 0.7 + 0.3 * (1 - Math.pow(1 - (u - 0.7) / 0.3, 3)), scroll = Math.min(1, e) * (n - 1) * pitch;
  // Two layers behind, at a fifth and at half the page's speed.
  var far = '<g transform="translate(0 ' + n5(-scroll * 0.12) + ')"><g transform="translate(0 ' + n5(-H * 0.1) + ') scale(1 1.6)">' + stage($, { light: [0.5, 0.3], depth: "none" }) + "</g></g>", mid = "";
  for (var j = 0; j < n * 3; j++) { var my = j * pitch * 0.5 - scroll * 0.5 + H * 0.2, mx = W * (0.08 + 0.84 * $.hash(j * 2.7 + 1)), mr = (60 + 140 * $.hash(j * 5.3)) * k; if (my > -mr && my < H + mr) mid += $.circle(mx, my, mr, { fill: "none", stroke: $.rgba(j % 2 ? c.accent : c.fg, 0.12), sw: 2 * k }); }
  var s = M.part("stage", { "in": "none", out: "none", vary: false }, far + mid);
  var icons = ["alert", "bulb", "chart", "rocket", "sparkle", "star"], cw = Math.min(A.w * 0.9, 1200 * k), body = "";
  secs.forEach(function (sc, i) {
    var cy = H / 2 + i * pitch - scroll; if (cy < -H * 0.5 || cy > H * 1.5) return;
    // Each section rises a little as it nears the middle.
    var near = Math.max(0, 1 - Math.abs(cy - H / 2) / (H * 0.6)), lift = (1 - $.E.out3(near)) * 60 * k * (cy > H / 2 ? 1 : -0.3);
    var lay = setHeadline($, String(sc.title || ""), { x: W / 2, y: 0, maxW: cw, size: 128 * k, lines: 2 }), bf = fitFont($, String(sc.body || ""), "text", 44 * k, cw, { weight: 500 }), nf = Object.assign({}, $.font("mono"), { size: 30 * k, weight: 700, ls: 0.14 });
    var total = capSize($, nf) + 44 * k + lay.h + 40 * k + capSize($, bf), y0 = cy - total / 2 + lift, m = $.text("0" + (i + 1) + "  ·  " + icons[i % 6].toUpperCase(), Object.assign({}, nf, { x: W / 2, y: capTopY($, nf, y0), anchor: "middle", fill: readable($, c.accent, c.bg, 3) }));
    lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { m += $.text(w.text, Object.assign({}, w.font, { x: w.x, y: w.y + y0 + capSize($, nf) + 44 * k, fill: w.fill })); }); });
    m += $.text(String(sc.body || ""), Object.assign({}, bf, { x: W / 2, y: capTopY($, bf, y0 + capSize($, nf) + 44 * k + lay.h + 40 * k), anchor: "middle", fill: c.mute }));
    body += '<g opacity="' + $.fx(0.15 + 0.85 * $.E.out3(near)) + '">' + m + "</g>";
  });
  s += M.part("sections", { at: tin, "in": "fade", dur: 0.6, out: "none", vary: false }, body);
  // A rail down the right edge shows how far the pass has gone.
  var rx = W - A.x - 6 * k, ry = A.y + A.h * 0.2, rh = A.h * 0.6, prog = scroll / Math.max(1, (n - 1) * pitch);
  s += M.part("progress", { at: tin + 0.3, "in": "fade", dur: 0.5, out: "none", box: { x: rx - 6 * k, y: ry, w: 12 * k, h: rh } }, $.rect(rx - 3 * k, ry, 6 * k, rh, { r: 3 * k, fill: $.rgba(c.fg, 0.14) }) + $.rect(rx - 3 * k, ry + (rh - rh / n) * prog, 6 * k, rh / n, { r: 3 * k, fill: c.accent }));
  return s;
}
