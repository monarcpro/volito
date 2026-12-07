function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.3), D = $.dur;
  const fit = fitLines($, $.case(String(p.text || "")), Object.assign({}, $.font("display"), { ls: -0.02 }), A.w * 0.82, Math.min(A.h * 0.22, 190 * k), 52 * k, 3), f = fit.font, lh = f.size * 1.06, sub = String(p.sub || "");
  const bh = fit.lines.length * lh, y0 = H / 2 - bh / 2 - (sub ? 26 * k : 0), cy = y0 + bh / 2, u = $.seg(t, tin, D - 0.5), e = $.E.inOut2(u);
  // Where the light is.
  let lx, ly;
  if (p.path === "orbit") { lx = W / 2 + Math.cos(u * Math.PI * 2 - 2.2) * A.w * 0.34; ly = cy + Math.sin(u * Math.PI * 2 - 2.2) * A.h * 0.3; }
  else if (p.path === "rest") { lx = W * 0.3 + Math.sin(t * 0.7) * 20 * k; ly = cy - A.h * 0.26; }
  else { lx = A.x + A.w * (0.06 + 0.88 * e); ly = cy - A.h * 0.24 + Math.sin(e * Math.PI) * A.h * 0.5; }
  const on = $.E.out3($.seg(t, tin, tin + 0.7)), gl = $.uid("cl"), lit = $.uid("cl");
  $.def('<radialGradient id="' + gl + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(lx) + '" cy="' + $.fx(ly) + '" r="' + $.fx(Math.max(W, H) * 0.5) + '"><stop offset="0" stop-color="#FFFFFF" stop-opacity="' + $.fx(0.2 * on) + '"/><stop offset="0.3" stop-color="' + c.accent + '" stop-opacity="' + $.fx(0.07 * on) + '"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="' + lit + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(lx) + '" cy="' + $.fx(ly) + '" r="' + $.fx(Math.max(W, H) * 0.62) + '"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.45" stop-color="#C9CED8"/><stop offset="1" stop-color="#4A4F5A"/></radialGradient>');
  let s = M.part("ground", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: "#050608" }), $.rect(0, 0, W, H, { fill: "url(#" + gl + ")" }));
  const words = function (fill) { let m = ""; fit.lines.forEach(function (ln, i) { m += $.text(ln, Object.assign({}, f, { x: W / 2, y: y0 + i * lh, anchor: "middle", fill: fill, within: { x: -1e5, y: -1e5, w: 2e5, h: 2e5 } })); }); return m; };
  // The shadows: the words again and again, each a little larger about the light, so they stream away from it.
  const n = 16, cols = ["#FF2D55", "#FF7A1A", "#FFD21A", "#2DE6A6", "#2D8CFF", "#8A4DFF"];
  let rays = "";
  for (let i = n; i >= 1; i--) { const sc = 1 + i * 0.03 * Number(p.reach); rays += '<g transform="translate(' + $.fx(lx) + " " + $.fx(ly) + ") scale(" + $.fx(sc) + ") translate(" + $.fx(-lx) + " " + $.fx(-ly) + ')" opacity="' + $.fx(0.34 * on * (1 - i / (n + 1))) + '">' + words(cols[i % cols.length]) + "</g>"; }
  s += M.part("rays", { at: tin, in: "none", out: "fade", vary: false }, rays) + M.part("line", { at: tin, in: "fade", dur: 0.6, out: "fade", vary: false }, words("url(#" + lit + ")"));
  if (p.pointer) s += M.part("cursor", { at: tin, in: "fade", dur: 0.3, out: "fade" }, $.circle(lx, ly, 26 * k, { fill: "#FFFFFF", op: 0.16 }), $.cursor(lx, ly, { scale: 2.2 * k }));
  if (sub) { const sf = fitFont($, sub, "mono", 28 * k, A.w * 0.9, { ls: 0.12 }); s += M.text("sub", Object.assign({ at: tin + 0.9, in: "fade", dur: 0.5, out: "fade" }, sf, { x: W / 2, y: y0 + bh + sf.size * 1.3, anchor: "middle", fill: "#9AA2B1" }), sub.toUpperCase()); }
  return s;
}
