function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), tZ = Math.max(tin + 0.2, $.beat("zoom", p.zoomAt)), u = $.E.inOut3($.seg(t, tZ, tZ + 1.2)), e = p.direction === "zoom out" ? 1 - u : u;
  var s = ground($, M, { light: [0.5, 0.5], depth: "none" });
  // A three by three wall; the hero is its middle cell.
  var g = 26 * k, cw = (A.w - g * 2) / 3, ch = (A.h - g * 2) / 3, others = rowsText(p.others, 8), z = 1 + (Math.max(W / cw, H / ch) * 1.02 - 1) * e, wall = "", idx = 0;
  for (var r = 0; r < 3; r++) for (var i = 0; i < 3; i++) {
    if (r === 1 && i === 1) continue;
    var x = A.x + i * (cw + g), y = A.y + r * (ch + g), label = others[idx % Math.max(1, others.length)] || "", tint = [c.accent, c.accent2, c.fg][idx % 3], f = fitFont($, label, "text", 30 * k, cw - 50 * k, { weight: 650 });
    // Neighbours travel further than the zoom alone would take them: nearer things pass faster.
    var px = (i - 1) * W * 0.16 * e, py = (r - 1) * H * 0.16 * e;
    wall += '<g transform="translate(' + $.fx(px) + " " + $.fx(py) + ')" opacity="' + $.fx(1 - 0.75 * e) + '">' + $.rect(x, y, cw, ch, { r: Math.min(22 * k, $.style.radius), fill: c.surface, stroke: c.line, sw: 1.5 * k }) + $.rect(x + 22 * k, y + 22 * k, cw - 44 * k, ch - 44 * k - f.size * 2.2, { r: 12 * k, fill: $.mix(c.surface, tint, 0.22) }) + $.text(label, Object.assign({}, f, { x: x + 26 * k, y: midY($, f, y + ch - f.size * 1.4), fill: c.mute })) + "</g>";
    idx++;
  }
  var hx = A.x + cw + g, hy = A.y + ch + g, lay = setHeadline($, String(p.title || ""), { x: hx + cw / 2, y: 0, maxW: cw * 0.84, size: cw * 0.15, lines: 2, min: cw * 0.06 }), bf = fitFont($, String(p.body || ""), "text", cw * 0.05, cw * 0.84, { weight: 500 });
  var total = lay.h + cw * 0.05 + capSize($, bf), ty = hy + ch / 2 - total / 2, hero = $.rect(hx, hy, cw, ch, { r: Math.min(22 * k, $.style.radius), fill: c.accent, shadow: "lg" });
  lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { hero += $.text(w.text, Object.assign({}, w.font, { x: w.x, y: w.y + ty, fill: $.on(c.accent) })); }); });
  hero += $.text(String(p.body || ""), Object.assign({}, bf, { x: hx + cw / 2, y: capTopY($, bf, ty + lay.h + cw * 0.05), anchor: "middle", fill: $.on(c.accent), op: 0.85 }));
  var inner = M.part("wall", { at: tin + 0.1, "in": "fade", dur: 0.6, out: "none", vary: false }, wall) + M.part("hero", { at: tin, "in": "pop", dur: 0.6, out: "none", box: { x: hx, y: hy, w: cw, h: ch } }, hero);
  s += camera($, z, W / 2, H / 2, 0, 0, inner);
  if (t >= tZ) $.enter(t, tZ, { dy: 300 });
  return s;
}
