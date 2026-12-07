function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), A = safeArea($);
  var tin = $.beat("in", 0.15), rows = (p.rows || []).slice(0, 4), n = rows.length, pick = Math.max(0, Math.min(n - 1, Math.round(p.open) - 1));
  var u = unit($, 0.05), w = Math.min(A.w * 0.94, u * 15), x = W / 2 - w / 2, head = u * 1.9, pad = u * 0.7;
  var tf = { size: u * 0.6, weight: 650 }, bf = { size: u * 0.5, weight: 500 }, tO = tin + 0.9;
  // The first row starts open; at tO it closes as the picked one opens (when they differ).
  var e = $.clamp($.spring(t - tO, 1.9, 6.2), 0, 1.04), s = "", sizes = [], total = 0;
  rows.forEach(function (r, i) {
    var lines = $.wrap(String(r.body || ""), w - pad * 2, bf).slice(0, 3), bodyH = lines.length * bf.size * 1.5 + pad * 0.9;
    var o = pick === 0 ? (i === 0 ? 1 : 0) : i === 0 ? 1 - e : i === pick ? e : 0;
    sizes.push({ lines: lines, bodyH: bodyH, o: Math.max(0, o) });
    total += head + bodyH * Math.max(0, o);
  });
  // Centred on its settled height, so nothing drifts once it has opened.
  var settled = n * head + sizes[pick].bodyH, y = H / 2 - settled / 2;
  var card = uiBox($, x, y, w, Math.max(total, head), Math.min(u * 0.6, Math.max(10 * k, $.style.radius)), c.surface, "lg"), yy = y;
  rows.forEach(function (r, i) {
    var z = sizes[i], rh = head + z.bodyH * z.o, cyh = yy + head / 2;
    if (i) card += $.line(x + pad, yy, x + w - pad, yy, { stroke: c.line, sw: 1.5 * k });
    card += textMid($, $.wrap(String(r.title || ""), w - pad * 2 - u * 1.2, tf)[0] || "", Object.assign({}, tf, { x: x + pad, cy: cyh, fill: z.o > 0.5 ? c.accent : c.fg }));
    var chx = x + w - pad - u * 0.3, a = u * 0.2;
    card += '<g transform="rotate(' + n2(180 * z.o) + " " + n2(chx) + " " + n2(cyh) + ')">' + $.path("M" + n2(chx - a) + " " + n2(cyh - a * 0.5) + "L" + n2(chx) + " " + n2(cyh + a * 0.5) + "L" + n2(chx + a) + " " + n2(cyh - a * 0.5), { stroke: z.o > 0.5 ? c.accent : c.mute, sw: u * 0.09 }) + "</g>";
    if (z.o > 0.02) {
      var body = "";
      z.lines.forEach(function (ln, j) { body += $.text(ln, Object.assign({}, bf, { x: x + pad, y: capTopY($, bf, yy + head - u * 0.1 + j * bf.size * 1.5), fill: c.mute, op: $.clamp((z.o - 0.4) / 0.6) })); });
      card += $.clip(x, yy + head - u * 0.3, w, z.bodyH * z.o + u * 0.3, 0, body);
    }
    yy += rh;
  });
  if (t >= tO && pick > 0) $.pop(t, tO);
  return M.part("panel", { at: tin, "in": "rise", distance: 30, dur: 0.5, out: "fade", box: { x: x, y: y, w: w, h: settled } }, card);
}
