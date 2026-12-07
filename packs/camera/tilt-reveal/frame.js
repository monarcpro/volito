function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.2), D = $.dur;
  let s = ground($, M, { light: [0.5, 0.5], depth: "grid" });
  const head = String(p.headline || ""), hh = head ? 150 * k : 0, ww = Math.min(A.w * 0.8, (A.h - hh) * 1.45), wh = ww / 1.5, wx = (W - ww) / 2, wy = A.y + hh + (A.h - hh - wh) / 2, cx = W / 2, cy = wy + wh / 2;
  // Flat, then a push, then the tilt; at the end it leaves.
  const push = $.E.inOut3($.seg(t, tin + 0.9, tin + 2.0)), g = $.E.inOut3($.seg(t, tin + 1.7, tin + 3.0)) * Number(p.tilt), away = p.exit ? $.E.in3($.seg(t, D - 0.9, D - 0.1)) : 0;
  const base = "translate(" + $.fx(cx - away * W * 0.9) + " " + $.fx(cy) + ") scale(" + n5((1 + 0.1 * push - 0.14 * g) * (1 - 0.5 * away)) + " " + n5((1 + 0.1 * push - 0.14 * g) * (1 - 0.3 * g) * (1 - 0.5 * away)) + ") skewX(" + $.fx(-24 * g - 20 * away) + ") rotate(" + $.fx(-7 * g) + ") translate(" + $.fx(-cx) + " " + $.fx(-cy) + ")";
  // A layer d steps above the surface slides up and back along the lean, and throws a shadow on what is under it.
  const layer = function (d, m, x, y, w, h) { const lift = d * 46 * k * g; return (d ? '<g transform="translate(' + $.fx(lift * 0.3) + " " + $.fx(lift * 1.2) + ')">' + $.rect(x, y, w, h, { r: 18 * k, fill: "#000000", op: 0.18 * g }) + "</g>" : "") + '<g transform="translate(' + $.fx(-lift * 0.5) + " " + $.fx(-lift) + ')">' + m + "</g>"; };
  const u = windowUI($, wx, wy, ww, wh, { title: String(p.title || "") }), b = u.body, sb = b.w * 0.2, pad = 22 * k, colw = (b.w - sb - pad * 3) / 2;
  let rows = "";
  for (let i = 0; i < 6; i++) rows += $.rect(b.x + pad, b.y + pad + i * 46 * k, sb - pad * 2, 22 * k, { r: 8 * k, fill: $.rgba(c.fg, i === 1 ? 0.24 : 0.09) });
  const card = function (x, y, w, h, tone, inner) { return $.rect(x, y, w, h, { r: 18 * k, fill: c.surface, stroke: c.line, sw: 1.5 * k }) + $.rect(x + 20 * k, y + 20 * k, w * 0.4, 14 * k, { r: 7 * k, fill: $.rgba(c.fg, 0.2) }) + inner + $.rect(x + 20 * k, y + h - 30 * k, w * 0.3, 10 * k, { r: 5 * k, fill: tone }); };
  let bars = "", line = "M";
  for (let i = 0; i < 7; i++) { const hgt = (0.3 + 0.6 * $.hash(i * 2.7)) * (b.h * 0.5 - 110 * k) * $.E.out3($.seg(t, tin + 0.5 + i * 0.05, tin + 1.1 + i * 0.05)); bars += $.rect(b.x + sb + pad + 20 * k + i * ((colw - 40 * k) / 7), b.y + pad + b.h * 0.5 - 50 * k - hgt, (colw - 40 * k) / 7 - 8 * k, hgt, { r: 5 * k, fill: i === 4 ? c.accent : $.rgba(c.fg, 0.2) }); line += (i ? "L" : "") + $.fx(b.x + sb + pad * 2 + colw + 20 * k + i * ((colw - 40 * k) / 6)) + " " + $.fx(b.y + pad + b.h * 0.5 - 60 * k - (0.2 + 0.6 * $.hash(i * 5.1 + 2)) * (b.h * 0.5 - 130 * k)); }
  const c1 = card(b.x + sb + pad, b.y + pad, colw, b.h * 0.5 - pad, c.accent, bars), c2 = card(b.x + sb + pad * 2 + colw, b.y + pad, colw, b.h * 0.5 - pad, c.accent2, $.path(line, { stroke: c.accent2, sw: 4 * k })), c3 = card(b.x + sb + pad, b.y + b.h * 0.5 + pad, colw * 2 + pad, b.h * 0.5 - pad * 2, c.green, "");
  const win = layer(0, u.m + $.rect(b.x, b.y, sb, b.h, { fill: $.mix(c.surface, c.fg, 0.05) }) + rows, wx, wy, ww, wh) + layer(1, c3, b.x + sb + pad, b.y + b.h * 0.5 + pad, colw * 2 + pad, b.h * 0.5 - pad * 2) + layer(2, c1, b.x + sb + pad, b.y + pad, colw, b.h * 0.5 - pad) + layer(3, c2, b.x + sb + pad * 2 + colw, b.y + pad, colw, b.h * 0.5 - pad);
  if (head) { const lay = setHeadline($, head, { x: W / 2, y: A.y, maxW: A.w * 0.92, size: 84 * k, lines: 2 }); s += drawHeadline($, M, "headline", lay, tin + 0.3, {}); }
  return s + M.part("window", { at: tin, in: "rise", distance: 50, dur: 0.7, out: "none", vary: false, box: { x: wx, y: wy, w: ww, h: wh } }, '<g opacity="' + $.fx(1 - $.seg(away, 0.6, 1)) + '" transform="' + base + '">' + win + "</g>");
}
