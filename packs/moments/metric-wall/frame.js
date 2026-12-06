// Four figures in a grid: each card pops in, its number counts up, a line draws its trend, a chip says the change.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tCount = $.beat("count", 0.7);
  const rows = (p.metrics || []).slice(0, 4), n = rows.length;
  if (!n) return "";
  const title = String(p.title || "").trim();
  const lay = title ? setHeadline($, title, { x: W / 2, size: (A.tall ? 76 : 72) * k, maxW: A.w * 0.96, lines: 2 }) : null;
  const headH = lay ? lay.h + 60 * k : 0;
  // Four across where the frame is wide, two by two elsewhere.
  const cols = A.wide ? n : Math.min(2, n), rowsN = Math.ceil(n / cols), gap = 26 * k;
  const gw = Math.min(A.w, (A.wide ? 1700 : 1000) * k), cw = (gw - gap * (cols - 1)) / cols;
  const ch = Math.min(A.wide ? 430 * k : cw * 0.92, (A.h - headH - gap * (rowsN - 1)) / rowsN);
  const top = H / 2 - (headH + rowsN * ch + (rowsN - 1) * gap) / 2, x0 = W / 2 - gw / 2;
  const lf = Object.assign({}, $.font("text"), { size: Math.max(30 * k, ch * 0.085), weight: 500 }), pad = ch * 0.1;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.35], depth: "grid" }));
  if (lay) { lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += top; }); }); s += drawHeadline($, M, "title", lay, tin, { stagger: 0.06 }); }
  rows.forEach(function (r, i) {
    const x = x0 + (i % cols) * (cw + gap), y = top + headH + Math.floor(i / cols) * (ch + gap);
    const at = tin + 0.35 + i * 0.12, t0 = tCount + i * 0.14, q = $.E.out3($.seg(t, t0, t0 + 1.1));
    const v = Number(r.value) || 0, unit = String(r.unit || ""), dec = v % 1 ? 1 : 0;
    const shown = (v * q).toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const final = v.toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    $.counter(t, t0, t0 + 1.1, v, {});
    let m = $.rect(x, y, cw, ch, { r: Math.min(30 * k, $.style.radius), fill: c.surface, stroke: $.rgba(c.fg, 0.1), sw: 1.5 * k, shadow: "lg" });
    m += $.text($.wrap(String(r.label || ""), cw - pad * 2, lf)[0] || "", Object.assign({}, lf, { x: x + pad, y: capTopY($, lf, y + pad), fill: c.mute }));
    // The figure, sized from its final value so it never shifts; the unit beside it in the accent.
    const uScale = unit.trim().length > 1 ? 0.42 : 0.6, disp = Object.assign({}, $.font("display"), { ls: -0.04 });
    let size = ch * 0.34;
    const need = $.measure(final, Object.assign({}, disp, { size: size })) + (unit ? $.measure(unit, Object.assign({}, disp, { size: size * uScale })) : 0);
    if (need > cw - pad * 2) size *= (cw - pad * 2) / need;
    const vf = Object.assign({}, disp, { size: size }), uf = Object.assign({}, disp, { size: size * uScale, ls: -0.01 });
    const vy = y + pad + capSize($, lf) + ch * 0.09, base = capTopY($, vf, vy);
    m += $.text(shown, Object.assign({}, vf, { x: x + pad, y: base, fill: c.fg }));
    if (unit) m += $.text(unit, Object.assign({}, uf, { x: x + pad + $.measure(final, vf) + size * 0.03, y: base + (vf.size - uf.size) * 0.8, fill: c.accent }));
    // The change, as a chip under the figure, and the trend drawing along the card's foot.
    const change = String(r.change || "").trim();
    if (change) {
      const cs = Math.max(26 * k, ch * 0.07);
      m += $.g({ op: $.seg(t, t0 + 0.9, t0 + 1.2) }, $.chip(change, x + pad, vy + capSize($, vf) + ch * 0.07, { size: cs, fill: $.rgba(c.green, 0.16), color: c.green }));
    }
    const sx = x + pad, sw = cw - pad * 2, sh = ch * 0.16, sy = y + ch - pad - sh;
    const pts = chartPoints([3, 4, 3.6, 5.2, 4.8, 6.4, 6, 7.8, 8.6, 10].map(function (b, j) { return b + 1.6 * $.hash(i * 7.3 + j * 1.9); }), sx, sy, sw, sh);
    m += $.path("M" + pts.map(function (q2) { return $.fx(q2[0]) + " " + $.fx(q2[1]); }).join("L"), { stroke: i === 0 ? c.accent : $.rgba(c.fg, 0.4), sw: Math.max(3 * k, ch * 0.012), draw: $.E.inOut3($.seg(t, t0 + 0.2, t0 + 1.4)) });
    s += M.part("cards", { at: at, in: "pop", dur: 0.5, ease: "spring(2, 9)", box: { x: x, y: y, w: cw, h: ch } }, m);
  });
  return s;
}
