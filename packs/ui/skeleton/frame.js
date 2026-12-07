function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), A = safeArea($);
  var tin = $.beat("in", 0.15), tL = tin + 0.4 + p.loadFor, u = unit($, 0.05);
  var w = Math.min(A.w * 0.92, u * 13), pad = u * 0.8, av = u * 1.1, nf = { size: u * 0.64, weight: 700 }, df = { size: u * 0.44, weight: 500 }, bf = { size: u * 0.5, weight: 500 };
  var lines = $.wrap(String(p.body || ""), w - pad * 2, bf).slice(0, 3), h = pad * 2 + av * 2 + pad * 0.8 + lines.length * bf.size * 1.5, x = W / 2 - w / 2, y = H / 2 - h / 2;
  var bone = $.mix(c.surface, c.fg, 0.11), e = function (i) { return $.E.out3($.seg(t, tL + i * 0.1, tL + i * 0.1 + 0.4)); };
  var m = uiBox($, x, y, w, h, Math.min(u * 0.7, Math.max(10 * k, $.style.radius)), c.surface, "lg"), bones = "", real = "";
  var ax = x + pad + av, ay = y + pad + av, tx = ax + av + u * 0.5, ys = stackY($, [nf, df], u * 0.22, ay);
  bones += $.circle(ax, ay, av, { fill: bone, op: 1 - e(0) }) + $.rect(tx, ay - u * 0.5, u * 4.2, u * 0.46, { r: u * 0.23, fill: bone, op: 1 - e(1) }) + $.rect(tx, ay + u * 0.12, u * 5.6, u * 0.34, { r: u * 0.17, fill: bone, op: 1 - e(1) });
  lines.forEach(function (ln, i) { bones += $.rect(x + pad, y + pad + av * 2 + pad * 0.8 + i * bf.size * 1.5 + bf.size * 0.2, (w - pad * 2) * (i === lines.length - 1 ? 0.6 : 1), bf.size * 0.7, { r: bf.size * 0.35, fill: bone, op: 1 - e(2 + i) }); });
  // The light through the bones: a pale band crossing the card on a loop while it loads.
  if (t < tL + 0.6) { var gid = $.uid("sk"), sx = x - w * 0.4 + ((t * 0.9) % 1) * w * 1.8; $.def('<linearGradient id="' + gid + '" gradientUnits="userSpaceOnUse" x1="' + n2(sx) + '" y1="0" x2="' + n2(sx + w * 0.4) + '" y2="0"><stop offset="0" stop-color="' + c.surface + '" stop-opacity="0"/><stop offset="0.5" stop-color="' + c.surface + '" stop-opacity="0.7"/><stop offset="1" stop-color="' + c.surface + '" stop-opacity="0"/></linearGradient>'); bones += $.clip(x, y, w, h, 0, '<rect x="' + n2(x) + '" y="' + n2(y) + '" width="' + n2(w) + '" height="' + n2(h) + '" fill="url(#' + gid + ')" opacity="' + n2(1 - e(2)) + '"/>'); }
  real += '<g opacity="' + n2(e(0)) + '">' + avatar($, "", ax, ay, av, { name: p.name, fill: c.accent }) + "</g>";
  real += $.text(String(p.name || ""), Object.assign({}, nf, { x: tx, y: ys[0], fill: c.fg, op: e(1) })) + $.text(String(p.detail || ""), Object.assign({}, df, { x: tx, y: ys[1], fill: c.mute, op: e(1) }));
  lines.forEach(function (ln, i) { real += $.text(ln, Object.assign({}, bf, { x: x + pad, y: capTopY($, bf, y + pad + av * 2 + pad * 0.8 + i * bf.size * 1.5 + bf.size * 0.2), fill: c.fg, op: 0.86 * e(2 + i) })); });
  if (t >= tL) $.fadeIn(t, tL);
  return M.part("card", { at: tin, "in": "rise", distance: 30, dur: 0.5, out: "fade", box: { x: x, y: y, w: w, h: h } }, m + bones + real);
}
