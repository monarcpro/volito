function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.3), D = $.dur;
  let s = litGround(M, $, t, { rings: false });
  const fit = fitLines($, $.case(String(p.text || "")), Object.assign({}, $.font("display"), { ls: -0.02 }), A.w * 0.9, Math.min(A.h * 0.26, 230 * k), 60 * k, 3), f = fit.font, lh = f.size * 1.04, bh = fit.lines.length * lh, y0 = H / 2 - bh / 2, bw = widest($, fit.lines, f);
  const raw = $.E.inOut2($.seg(t, tin, Math.min(D - 0.8, tin + 2.6))), g = p.way === "dissolve" ? 1 - $.E.inOut2($.seg(t, Math.max(tin + 0.9, D - 2.8), D - 0.3)) : raw;
  const words = function (fill) { let m = ""; fit.lines.forEach(function (ln, i) { m += $.text(ln, Object.assign({}, f, { x: W / 2, y: y0 + i * lh, anchor: "middle", fill: fill })); }); return m; };
  // Every speck has a place on a loose grid over the words; the mask keeps only those that land on a letter.
  const n = Math.round(p.count), bx = W / 2 - bw / 2 - 20 * k, by = y0 - 10 * k, gw = bw + 40 * k, gh = bh + 20 * k, cols = Math.max(1, Math.round(Math.sqrt((n * gw) / gh))), rows = Math.ceil(n / cols), cell = gw / cols;
  let free = "", held = "";
  for (let i = 0; i < n; i++) {
    const h = function (q) { return $.hash(i * 7.31 + q * 19.7 + Number(p.seed) * 2.3); };
    const tx = bx + ((i % cols) + 0.5 + (h(1) - 0.5) * 0.8) * cell, ty = by + (Math.floor(i / cols) + 0.5 + (h(2) - 0.5) * 0.8) * (gh / rows);
    const lag = h(3) * 0.4, e = $.clamp((g - lag) / 0.6), ee = e * e * (3 - 2 * e), a = h(4) * 6.28 + (1 - ee) * 3 + t * 0.4 * (1 - ee), r = (1 - ee) * Math.max(W, H) * (0.25 + 0.5 * h(5));
    const x = tx + Math.cos(a) * r, y = ty + Math.sin(a) * r * 0.7;
    if (x < 0 || x > W || y < 0 || y > H) continue;
    const dot = "M" + $.fx(x) + " " + $.fx(y) + "h0.01";
    held += dot;
    if (ee < 0.985) free += dot;
  }
  const mk = $.uid("pt"), solid = $.E.inOut2($.seg(g, 0.82, 1));
  $.def('<mask id="' + mk + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '">' + words("#FFFFFF") + "</mask>");
  s += M.part("cloud", { at: tin, in: "fade", dur: 0.4, out: "none", vary: false }, $.path(free, { stroke: $.mix(c.bg, c.fg, 0.55), sw: 3.4 * k }));
  s += M.part("type", { at: tin, in: "none", out: "none", vary: false }, '<g mask="url(#' + mk + ')">' + $.path(held, { stroke: c.fg, sw: 3.4 * k + (Math.max(4 * k, cell * 1.3) - 3.4 * k) * $.E.inOut2($.seg(g, 0.45, 0.95)) }) + "</g>" + (solid > 0 ? $.g({ op: solid }, words(c.fg)) : ""));
  return s;
}
