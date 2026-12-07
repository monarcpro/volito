function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t);
  var tin = $.beat("in", 0.15), tS = Math.max(tin + 0.2, $.beat("swap", p.swapAt));
  var u = unit($, 0.06), f = { size: u * 0.72, weight: 700 }, a = String(p.label || ""), b = String(p.done || "");
  var e = $.E.inOut3($.seg(t, tS, tS + 0.32)), pr = $.bump(t, tS, 0.05, 0.16);
  var tw = Math.max($.measure(a, f), $.measure(b, f)), has = tw > 0, ic = u * 1.0, h = u * 2.3, w = h + (has ? tw + u * 1.1 : 0), x = W / 2 - w / 2, y = H / 2 - h / 2;
  var fill = $.mix(c.surface, c.accent, e), ink = e > 0.5 ? $.on(c.accent) : c.fg;
  var m = uiBox($, x, y, w, h, h / 2, fill, "lg");
  var cx = x + h / 2, cy = H / 2, bid = $.uid("is"), bl = Math.sin(Math.PI * e) * u * 0.14;
  var icon = function (name, s, op) { return name ? '<g opacity="' + n2(op) + '" transform="translate(' + n2(cx) + " " + n2(cy) + ") scale(" + n2(Math.max(0.01, s)) + ") translate(" + n2(-cx) + " " + n2(-cy) + ')">' + $.icon(name, cx - ic / 2, cy - ic / 2, ic, { color: ink, sw: 2.6 }) + "</g>" : ""; };
  var icons = icon(p.from, 1 - 0.75 * e, 1 - e) + icon(p.to, 0.25 + 0.75 * e, e);
  if (bl > 0.3) { $.def('<filter id="' + bid + '" filterUnits="userSpaceOnUse" x="' + n2(x) + '" y="' + n2(y) + '" width="' + n2(h) + '" height="' + n2(h) + '"><feGaussianBlur stdDeviation="' + n2(bl) + '"/></filter>'); icons = '<g filter="url(#' + bid + ')">' + icons + "</g>"; }
  m += icons;
  if (has) m += $.clip(x + h - u * 0.1, y, w - h, h, 0, '<g transform="translate(0 ' + n2(-e * h * 0.6) + ')" opacity="' + n2(1 - e) + '">' + textMid($, a, Object.assign({}, f, { x: x + h + u * 0.05, cy: cy, fill: ink })) + '</g><g transform="translate(0 ' + n2((1 - e) * h * 0.6) + ')" opacity="' + n2(e) + '">' + textMid($, b, Object.assign({}, f, { x: x + h + u * 0.05, cy: cy, fill: ink })) + "</g>");
  if (t >= tS) $.pop(t, tS);
  return M.part("button", { at: tin, "in": "pop", dur: 0.45, out: "fade", box: { x: x, y: y, w: w, h: h } }, posed(m, W / 2, H / 2, 1 - 0.06 * pr, 0, 0, 1));
}
