function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15);
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const head = chartHead($, M, t, tin, p.title, A, k);
  s += head.s;
  let top = head.y;
  if (p.subtitle) {
    const sf = fitFont($, String(p.subtitle), "text", (A.tall ? 34 : 30) * k, A.w, { weight: 500 });
    s += M.text("title", Object.assign({ at: tin + 0.15, in: "fade", dur: 0.4 }, sf, { x: A.x, y: top - 26 * k, fill: c.mute }), String(p.subtitle));
    top += sf.size * 1.1 + 8 * k;
  }
  const rows = (p.rows || []).map(function (r) { return { name: String(r.name), v: Math.max(0, Number(r.value) || 0) }; }).sort(function (a, b) { return b.v - a.v; }), n = Math.max(1, rows.length);
  const hi = rows.length ? rows[0].v || 1 : 1, fmt = function (v) { return fmtNum(v, p.decimals, p.prefix, p.suffix); };
  const room = A.y + A.h - top, rh = Math.min((A.tall ? 190 : 140) * k, room / n), y0 = top + (room - rh * n) / 2, stacked = !A.wide;
  // The week plays out between t0 and t1; everyone stops together.
  const t0 = tin + 0.9, t1 = Math.max(t0 + 2, $.dur - 1.5), g = $.E.inOut2($.seg(t, t0, t1)), done = $.seg(t, t1, t1 + 0.4);
  const nf = Object.assign({}, $.font("display"), { size: Math.min(36 * k, rh * 0.27) }), vf = Object.assign({}, $.font("display"), { size: Math.min(60 * k, rh * 0.42), ls: -0.02 });
  const r = rh * (stacked ? 0.21 : 0.3), valW = $.measure(fmt(hi), vf) + 26 * k;
  const nameW = stacked ? 0 : Math.min(A.w * 0.26, widest($, rows.map(function (q) { return q.name; }), nf) + 30 * k);
  const x0 = A.x + nameW + r, x1 = A.x + A.w - valW - r;
  let lanes = "", names = "", runners = "", counts = "";
  rows.forEach(function (q, i) {
    const top2 = y0 + rh * i, cy = stacked ? top2 + rh * 0.66 : top2 + rh / 2, lead = i === 0, col = lead ? c.accent : seriesColor($, i + 1);
    // Ground covered so far, folded back and forth between the walls.
    const d = Number(p.laps) * (q.v / hi) * g, f = d % 2, u = f < 1 ? f : 2 - f, x = x0 + (x1 - x0) * u, dir = f < 1 ? 1 : -1;
    const speed = g > 0 && g < 1 ? Math.sin(Math.PI * g) : 0, near = Math.min(u, 1 - u), squash = speed > 0.05 && near < 0.03 ? 0.8 + (near / 0.03) * 0.2 : 1;
    lanes += $.line(x0 - r, cy + r + 6 * k, x1 + r, cy + r + 6 * k, { stroke: $.rgba(c.fg, 0.16), sw: 3 * k }) + $.line(x0 - r, cy - r, x0 - r, cy + r + 6 * k, { stroke: $.rgba(c.fg, 0.3), sw: 3 * k }) + $.line(x1 + r, cy - r, x1 + r, cy + r + 6 * k, { stroke: $.rgba(c.fg, 0.3), sw: 3 * k });
    if (speed > 0.05) { const len = r * 2.6 * speed * (q.v / hi), tx = Math.max(x0 - r, Math.min(x1 + r, x - dir * len)); runners += $.rect(Math.min(x, tx), cy - r * 0.62, Math.abs(x - tx), r * 1.24, { r: r * 0.62, fill: col, op: 0.22 }); }
    runners += $.g({ transform: $.tf({ sx: squash, sy: 2 - squash, ox: x + dir * r, oy: cy }) }, avatar($, null, x, cy, r, { name: q.name, fill: col }), lead && done > 0 ? $.circle(x, cy, r + 7 * k, { stroke: c.fg, sw: 3 * k, op: done }) : "");
    const qf = fitFont($, q.name, "display", nf.size, stacked ? A.w - valW : nameW - 22 * k);
    names += $.text(q.name, Object.assign({}, qf, { x: A.x, y: stacked ? top2 + rh * 0.1 : midY($, qf, cy), fill: c.fg, op: $.fadeIn(t, tin + 0.3 + i * 0.08, 0.3) }));
    counts += $.text(fmt(q.v * g), Object.assign({}, vf, { x: A.x + A.w, y: midY($, vf, cy), anchor: "end", fill: lead && done > 0.5 ? readable($, c.accent, c.bg, 3) : c.fg, op: $.fadeIn(t, tin + 0.4 + i * 0.08, 0.3) }));
  });
  return s + M.part("lanes", { at: tin + 0.3, in: "fade", dur: 0.5, out: "fade", vary: false }, lanes) + M.part("names", { at: tin + 0.3, in: "none", out: "fade" }, names) + M.part("runners", { at: tin + 0.5, in: "fade", dur: 0.4, out: "fade" }, runners) + M.part("counts", { at: tin + 0.4, in: "none", out: "fade" }, counts);
}
