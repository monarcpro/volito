function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.3);
  let s = litGround(M, $, t, { rings: false });
  const fit = fitLines($, $.case(String(p.text || "")), Object.assign({}, $.font("display"), { ls: -0.03 }), A.w * 0.88, Math.min(A.h * 0.24, 210 * k), 56 * k, 3), f = fit.font, lh = f.size * 1.05, sub = String(p.sub || "");
  const bh = fit.lines.length * lh, bw = widest($, fit.lines, f), y0 = H / 2 - bh / 2 - (sub ? 26 * k : 0), x0 = W / 2 - bw / 2 - 30 * k, yy = y0 - 20 * k, gw = bw + 60 * k, gh = bh + 40 * k;
  let words = "";
  fit.lines.forEach(function (ln, i) { words += $.text(ln, Object.assign({}, f, { x: W / 2, y: y0 + i * lh, anchor: "middle", fill: c.fg, within: { x: -1e5, y: -1e5, w: 2e5, h: 2e5 } })); });
  // A jittered grid over the words, each cell cut corner to corner: those are the shards.
  const n = Math.round(p.pieces), cols = Math.max(2, Math.round(Math.sqrt((n / 2) * (gw / gh)))), rows = Math.max(1, Math.round(n / 2 / cols)), sd = Number(p.seed) * 7.7;
  const V = function (i, j) { const edge = i === 0 || j === 0 || i === cols || j === rows; return [x0 + (i / cols) * gw + (edge ? 0 : ($.hash(i * 3.1 + j * 7.3 + sd) - 0.5) * (gw / cols) * 0.6), yy + (j / rows) * gh + (edge ? 0 : ($.hash(i * 5.3 + j * 2.9 + sd + 4) - 0.5) * (gh / rows) * 0.6)]; };
  const settle = $.seg(t, tin + 1.9, tin + 2.6);
  let out = "", q = 0;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = V(i, j), b = V(i + 1, j), d = V(i, j + 1), e = V(i + 1, j + 1), flip = $.hash(i * 1.7 + j * 9.1 + sd) > 0.5;
    [flip ? [a, b, e] : [a, b, d], flip ? [a, e, d] : [b, e, d]].forEach(function (tri) {
      const h = function (z) { return $.hash(q * 6.13 + z * 3.7 + sd); }, mx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, my = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
      const at = tin + h(1) * 0.9, g = t <= at ? 0 : $.E.out3($.seg(t, at, at + 0.95)), ang = h(2) * 6.28, far = Math.max(W, H) * (0.6 + 0.5 * h(3));
      q++;
      if (g <= 0) return;
      const dx = Math.cos(ang) * far * (1 - g), dy = Math.sin(ang) * far * (1 - g), rot = (h(4) - 0.5) * 260 * (1 - g);
      if (mx + dx < -200 * k || mx + dx > W + 200 * k || my + dy < -200 * k || my + dy > H + 200 * k) return;
      const id = $.uid("gs"), pts = tri.map(function (v) { return $.fx(v[0]) + " " + $.fx(v[1]); }).join("L");
      $.def('<clipPath id="' + id + '"><path d="M' + pts + 'Z"/></clipPath>');
      out += '<g transform="translate(' + $.fx(dx) + " " + $.fx(dy) + ") rotate(" + $.fx(rot) + " " + $.fx(mx) + " " + $.fx(my) + ')"><g clip-path="url(#' + id + ')">' + words + "</g>" + (settle < 1 ? '<path d="M' + pts + 'Z" fill="' + $.rgba(c.fg, 0.05 * (1 - settle)) + '" stroke="' + $.rgba(c.fg, 0.35 * (1 - settle)) + '" stroke-width="' + $.fx(1.5 * k) + '"/>' : "") + "</g>";
    });
  }
  s += M.part("shards", { at: tin, in: "none", out: "fade", vary: false }, out);
  // Haze drifting across the front.
  const haze = 1 - $.seg(t, tin + 1.4, tin + 2.8);
  if (haze > 0) for (let i = 0; i < 3; i++) s += $.rect(0, 0, W, H, { fill: $.gradient([[0, c.fg, 0.1 * haze], [1, c.fg, 0]], { radial: true, cx: 0.2 + 0.3 * i + 0.1 * Math.sin(t * 0.5 + i), cy: 0.4 + 0.15 * Math.cos(t * 0.4 + i * 2), r: 0.5 }) });
  if (sub) { const sf = fitFont($, sub, "text", 40 * k, A.w * 0.9, { weight: 500 }); s += M.text("sub", Object.assign({ at: tin + 2.3, in: "rise", distance: 18, dur: 0.5, out: "fade" }, sf, { x: W / 2, y: y0 + bh + sf.size * 0.8, anchor: "middle", fill: c.mute }), sub); }
  return s;
}
