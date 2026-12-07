function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.3);
  let s = litGround(M, $, t, { rings: false });
  const fit = fitLines($, $.case(String(p.text || "")), Object.assign({}, $.font("display"), { ls: -0.03 }), A.w * 0.9, Math.min(A.h * 0.22, 200 * k), 52 * k, 3), f = fit.font, lh = f.size * 1.05, sub = String(p.sub || "");
  const bh = fit.lines.length * lh, y0 = H / 2 - bh / 2 - (sub ? 26 * k : 0), top = y0 - f.size * 0.2, bot = y0 + bh + f.size * 0.2, n = Math.round(p.slices), sh = (bot - top) / n, dir = p.from === "right" ? 1 : -1;
  let words = "";
  fit.lines.forEach(function (ln, i) { words += $.text(ln, Object.assign({}, f, { x: W / 2, y: y0 + i * lh, anchor: "middle", fill: c.fg, within: { x: -1e5, y: -1e5, w: 2e5, h: 2e5 } })); });
  let out = "";
  for (let i = 0; i < n; i++) {
    // Each row sees the words as they were a little earlier; the lag is the whole effect.
    const u = t - tin - (i / n) * Number(p.lag), g = u <= 0 ? 0 : $.spring(u, 1.5, 5.5), dx = dir * (1 - Math.min(1.12, g)) * W * 1.1;
    if (u <= 0 || Math.abs(dx) > W * 1.05) continue;
    const id = $.uid("ss");
    $.def('<clipPath id="' + id + '"><rect x="0" y="' + $.fx(top + i * sh - 0.3) + '" width="' + W + '" height="' + $.fx(sh + 0.6) + '"/></clipPath>');
    out += '<g clip-path="url(#' + id + ')"><g transform="translate(' + $.fx(dx) + ' 0)">' + words + "</g></g>";
  }
  s += M.part("line", { at: tin, in: "none", out: "fade", vary: false }, out);
  if (sub) { const sf = fitFont($, sub, "text", 40 * k, A.w * 0.9, { weight: 500 }); s += M.text("sub", Object.assign({ at: tin + Number(p.lag) + 0.9, in: "rise", distance: 18, dur: 0.5, out: "fade" }, sf, { x: W / 2, y: y0 + bh + sf.size * 0.7, anchor: "middle", fill: c.mute }), sub); }
  return s;
}
