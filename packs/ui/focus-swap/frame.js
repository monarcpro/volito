function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), A = safeArea($);
  var tin = $.beat("in", 0.15), tS = Math.max(tin + 0.4, $.beat("swap", p.swapAt)), u = unit($, 0.05), stacked = A.tall;
  var e = $.E.inOut3($.seg(t, tS, tS + 0.6)), fa = p.first === "left" ? 1 - e : e;
  var w = stacked ? Math.min(A.w * 0.8, u * 10) : Math.min(A.w * 0.42, u * 8.4), h = u * 5.2, gap = u * 0.9;
  var card = function (name, cx, cy, focus, title, body, icon, delay) {
    var x = cx - w / 2, y = cy - h / 2, pad = u * 0.8, tf = { size: u * 0.9, weight: 750 }, bf = { size: u * 0.5, weight: 500 };
    var m = $.rect(x, y, w, h, { r: Math.min(u * 0.8, Math.max(12 * k, $.style.radius)), fill: c.surface, stroke: focus > 0.5 ? c.accent : c.line, sw: (1.5 + 1.5 * focus) * k, shadow: "lg" });
    m += $.rect(x + pad, y + pad, u * 1.5, u * 1.5, { r: u * 0.4, fill: $.rgba(c.accent, 0.1 + 0.2 * focus) }) + $.icon(icon, x + pad + u * 0.4, y + pad + u * 0.4, u * 0.7, { color: readable($, c.accent, c.surface, 3), sw: 2.2 });
    m += $.text(String(title || ""), Object.assign({}, tf, { x: x + pad, y: capTopY($, tf, y + h - pad - capSize($, bf) - u * 0.42 - capSize($, tf)), fill: c.fg })) + $.text($.wrap(String(body || ""), w - pad * 2, bf)[0] || "", Object.assign({}, bf, { x: x + pad, y: capTopY($, bf, y + h - pad - capSize($, bf)), fill: c.mute }));
    // Stepped back: a veil of the dark, a blur, and a smaller size.
    m += $.rect(x, y, w, h, { r: Math.min(u * 0.8, Math.max(12 * k, $.style.radius)), fill: $.rgba("#000000", 0.28 * (1 - focus)) });
    var bl = (1 - focus) * 5 * k, g = posed(m, cx, cy, 0.86 + 0.14 * focus, 0, 0, 1);
    if (bl > 0.4) { var id = $.uid("fs"); $.def('<filter id="' + id + '" filterUnits="userSpaceOnUse" x="' + n2(x - 40 * k) + '" y="' + n2(y - 40 * k) + '" width="' + n2(w + 80 * k) + '" height="' + n2(h + 100 * k) + '"><feGaussianBlur stdDeviation="' + n2(bl) + '"/></filter>'); g = '<g filter="url(#' + id + ')">' + g + "</g>"; }
    return M.part(name, { at: tin + delay, "in": "rise", distance: 34, dur: 0.55, out: "fade", box: { x: x, y: y, w: w, h: h } }, g);
  };
  var a = stacked ? [W / 2, H / 2 - h / 2 - gap / 2] : [W / 2 - w / 2 - gap / 2, H / 2], b = stacked ? [W / 2, H / 2 + h / 2 + gap / 2] : [W / 2 + w / 2 + gap / 2, H / 2];
  if (t >= tS) $.pop(t, tS);
  // The one in focus is drawn last, so it sits in front.
  var A1 = card("left", a[0], a[1], fa, p.titleA, p.bodyA, "doc", 0), B1 = card("right", b[0], b[1], 1 - fa, p.titleB, p.bodyB, "sparkle", 0.08);
  return fa > 0.5 ? B1 + A1 : A1 + B1;
}
