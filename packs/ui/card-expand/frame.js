function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), A = safeArea($);
  var tin = $.beat("in", 0.15), tE = Math.max(tin + 0.3, $.beat("expand", p.expandAt)), modal = p.to === "modal";
  var e = $.clamp($.spring(t - tE, 1.9, 6.4), 0, 1.06), q = $.E.out3($.seg(t, tE + 0.3, tE + 0.75));
  var u = unit($, 0.05);
  // Two layouts, measured once: the compact card and the open one. Everything between is a blend of the two.
  var a = { w: u * 7.2, h: u * 2.5 }, b = { w: Math.min(A.w * 0.92, u * (modal ? 12.5 : 11)), h: u * (modal ? 11.8 : 11.2) }, ban = 0.32;
  var w = $.lerp(a.w, b.w, e), h = $.lerp(a.h, b.h, e), x = W / 2 - w / 2, y = H / 2 - h / 2, r = $.lerp(u * 0.5, u * 0.7, e), pad = $.lerp(u * 0.45, u * 0.75, e);
  var s = "";
  if (modal) s += M.part("scrim", { "in": "none", out: "fade", vary: false }, $.rect(0, 0, W, H, { fill: "#000000", op: 0.5 * Math.min(1, e) }));
  var m = $.rect(x, y, w, h, { r: r, fill: c.surface, stroke: c.line, sw: 1.5 * k, shadow: "lg" });
  // The picture: a square thumbnail on the left when closed, a banner across the top when open.
  var ta = { x: x + pad, y: y + pad, w: a.h - u * 0.9, h: a.h - u * 0.9 }, tb = { x: x + pad, y: y + pad, w: w - pad * 2, h: b.h * ban };
  var tx = $.lerp(ta.x, tb.x, e), ty = $.lerp(ta.y, tb.y, e), tw = $.lerp(ta.w, tb.w, e), th = $.lerp(ta.h, tb.h, e);
  var gid = $.uid("ce");
  $.def('<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c.accent + '"/><stop offset="1" stop-color="' + c.accent2 + '"/></linearGradient>');
  m += $.rect(tx, ty, tw, th, { r: $.lerp(u * 0.3, u * 0.42, e), fill: "url(#" + gid + ")" }) + $.icon("play", tx + tw / 2 - u * 0.36, ty + th / 2 - u * 0.36, u * 0.72, { color: $.on(c.accent), sw: 2.4 });
  // Title and small line: beside the thumbnail, then under the banner.
  var tf = { size: $.lerp(u * 0.56, u * 0.82, e), weight: 700 }, mf = { size: $.lerp(u * 0.4, u * 0.46, e), weight: 500 };
  var ax = ta.x + ta.w + u * 0.42, ays = stackY($, [{ size: u * 0.56 }, { size: u * 0.4 }], u * 0.2, y + a.h / 2);
  var bx = x + pad, by = y + pad + b.h * ban + u * 0.55;
  var lx = $.lerp(ax, bx, e), ly = $.lerp(ays[0], capTopY($, { size: u * 0.82 }, by), e), my = $.lerp(ays[1], capTopY($, { size: u * 0.46 }, by + u * 1.15), e);
  m += $.text(String(p.title || ""), Object.assign({}, tf, { x: lx, y: ly, fill: c.fg })) + $.text(String(p.meta || ""), Object.assign({}, mf, { x: lx, y: my, fill: c.mute }));
  // What only the open card has.
  if (q > 0) {
    var bf = { size: u * 0.48, weight: 500 }, lines = $.wrap(String(p.body || ""), b.w - pad * 2, bf).slice(0, 2), yy = by + u * 2.1;
    lines.forEach(function (ln, i) { m += $.text(ln, Object.assign({}, bf, { x: bx, y: capTopY($, bf, yy + i * bf.size * 1.5), fill: c.fg, op: 0.82 * q })); });
    var af = { size: u * 0.46, weight: 700 }, aw = $.measure(String(p.action || ""), af) + u * 1.6, ah = u * 1.3, ay = y + h - pad - ah;
    m += '<g opacity="' + n2(q) + '" transform="translate(0 ' + n2((1 - q) * u * 0.4) + ')">' + $.rect(bx, ay, aw, ah, { r: ah / 2, fill: c.accent }) + textMid($, String(p.action || ""), Object.assign({}, af, { x: bx + aw / 2, cy: ay + ah / 2, anchor: "middle", fill: $.on(c.accent) })) + "</g>";
    if (modal) m += '<g opacity="' + n2(q) + '">' + $.icon("x", x + w - pad - u * 0.7 + u * 0.1, y + pad + u * 0.1, u * 0.5, { color: $.on(c.accent), sw: 2.4 }) + "</g>";
  }
  if (t >= tE) $.pop(t, tE);
  return s + M.part("card", { at: tin, "in": "pop", dur: 0.5, out: "fade", box: { x: x, y: y, w: w, h: h } }, m);
}
