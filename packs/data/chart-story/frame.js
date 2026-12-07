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
  const rows = (p.rows || []).map(function (r) { return { label: String(r.label), v: Number(r.value) || 0 }; }), n = Math.max(1, rows.length);
  const hi = Math.max.apply(null, rows.map(function (r) { return r.v; }).concat([1e-9]));
  let em = Math.round(p.emphasis) - 1;
  if (em < 0 || em >= n) { em = 0; rows.forEach(function (r, i) { if (r.v > rows[em].v) em = i; }); }
  const fmt = function (v) { return fmtNum(v, p.decimals, p.prefix, p.suffix); }, quiet = $.mix(c.bg, c.fg, 0.26), bottom = A.y + A.h, t0 = tin + 0.5;
  const lf = Object.assign({}, $.font("text"), { size: 28 * k, weight: 600 }), vf = Object.assign({}, $.font("mono"), { size: 24 * k, weight: 700 }), cs = 40 * k;
  const callout = function (str, x, y, at) {
    const sz = $.chip.size(str, { size: cs }), bx = Math.max(A.x, Math.min(A.x + A.w - sz.w, x - sz.w / 2));
    return M.part("callout", { at: at, in: "pop", origin: "bottom", out: "fade", box: { x: bx, y: y - sz.h, w: sz.w, h: sz.h } }, $.chip(str, bx, y - sz.h, { size: cs, fill: c.accent, color: $.on(c.accent) }));
  };
  let body = "", labs = "", call = "";
  if (p.chart === "line") {
    // A line drawn left to right over its filled area; the point that matters gets a dot and its number.
    const base = bottom - lf.size * 2, ph = base - top - cs * 2.4, slot = A.w / n, lo = Math.min.apply(null, rows.map(function (r) { return r.v; }));
    const pts = rows.map(function (r, i) { return [A.x + slot * (i + 0.5), base - ph * (0.08 + 0.92 * (hi > lo ? (r.v - lo) / (hi - lo) : 0.5))]; });
    const g = $.E.inOut2($.seg(t, t0, t0 + 1.4)), d = "M" + pts.map(function (q) { return $.fx(q[0]) + " " + $.fx(q[1]); }).join("L"), wipe = pts[0][0] + (pts[n - 1][0] - pts[0][0]) * g;
    body += $.line(A.x, base, A.x + A.w, base, { stroke: $.rgba(c.fg, 0.35), sw: 2 * k });
    if (g > 0) body += $.clip(A.x, top, wipe - A.x, base - top, 0, $.path(d + "L" + $.fx(pts[n - 1][0]) + " " + $.fx(base) + "L" + $.fx(pts[0][0]) + " " + $.fx(base) + "Z", { fill: $.gradient([[0, c.accent, 0.34], [1, c.accent, 0.02]], { angle: 180 }) })) + $.path(d, { stroke: c.accent, sw: 6 * k, draw: g });
    rows.forEach(function (r, i) {
      const at = t0 + (n > 1 ? i / (n - 1) : 0) * 1.3, xl = fitFont($, r.label, "text", lf.size, slot - 10 * k, { weight: 600 });
      labs += $.text(r.label, Object.assign({}, xl, { x: pts[i][0], y: base + lf.size * 0.6, anchor: "middle", fill: i === em ? c.fg : c.mute }));
      if (t >= at) body += $.circle(pts[i][0], pts[i][1], (i === em ? 13 : 8) * k * Math.min(1.25, $.pop(t, at)), { fill: i === em ? c.accent : c.bg, stroke: i === em ? c.bg : c.accent, sw: 4 * k });
      if (i === em) call = callout(fmt(r.v), pts[i][0], pts[i][1] - 26 * k, at + 0.15);
    });
  } else if (p.chart === "donut") {
    // A donut swept round from the top; the part that matters in the accent, its number in the middle.
    const sum = rows.reduce(function (a, r) { return a + Math.max(0, r.v); }, 0) || 1, side = A.wide, room = bottom - top;
    const R = Math.min(side ? A.w * 0.24 : A.w * 0.4, room * (side ? 0.48 : 0.3)), cx = side ? A.x + R + A.w * 0.04 : W / 2, cy = side ? top + room / 2 : top + R + 10 * k;
    const g = $.E.inOut2($.seg(t, t0, t0 + 1.5)) * Math.PI * 2;
    let a = 0;
    rows.forEach(function (r, i) {
      const a1 = a + (Math.max(0, r.v) / sum) * Math.PI * 2, end = Math.min(a1, g);
      if (end > a + 1e-4) body += $.path(arcPath(cx, cy, R * 0.62, i === em ? R * 1.04 : R, a, end), { fill: i === em ? c.accent : $.mix(c.bg, c.fg, 0.14 + 0.22 * ((i * 3) % 4) / 3), stroke: c.bg, sw: 3 * k });
      a = a1;
    });
    const nf = fitFont($, fmt(rows[em].v), "display", R * 0.46, R * 1.0, { ls: -0.02 }), ef = fitFont($, rows[em].label, "text", 26 * k, R * 0.95, { weight: 600 }), ys = stackY($, [nf, ef], 10 * k, cy);
    call = M.part("callout", { at: t0 + 1.2, in: "pop", out: "fade", box: { x: cx - R * 0.5, y: cy - R * 0.4, w: R, h: R * 0.8 } }, $.text(fmt(rows[em].v), Object.assign({}, nf, { x: cx, y: ys[0], anchor: "middle", fill: c.fg })), $.text(rows[em].label, Object.assign({}, ef, { x: cx, y: ys[1], anchor: "middle", fill: c.mute })));
    // The key: every part with its value, beside the donut or under it.
    const kx = side ? cx + R + A.w * 0.08 : A.x, kw = Math.min(A.x + A.w - kx, side ? 600 * k : A.w), ktop = side ? top : cy + R + 50 * k, rh = Math.min(74 * k, (bottom - ktop) / n), ky0 = side ? top + (room - rh * n) / 2 : ktop;
    rows.forEach(function (r, i) {
      const y = ky0 + rh * (i + 0.5), qf = fitFont($, r.label, "text", Math.min(lf.size, rh * 0.5), kw - 150 * k, { weight: 600 });
      labs += $.g({ op: $.fadeIn(t, t0 + 0.3 + i * 0.1, 0.3) }, $.rect(kx, y - 10 * k, 20 * k, 20 * k, { r: 5 * k, fill: i === em ? c.accent : $.mix(c.bg, c.fg, 0.14 + 0.22 * ((i * 3) % 4) / 3) }), $.text(r.label, Object.assign({}, qf, { x: kx + 36 * k, y: midY($, qf, y), fill: i === em ? c.fg : c.mute })), $.text(fmt(r.v), Object.assign({}, vf, { x: kx + kw, y: midY($, vf, y), anchor: "end", fill: c.fg })));
    });
  } else if (p.chart === "progress") {
    // Rows that fill to their value on one scale; the one that matters in the accent.
    const full = Number(p.max) > 0 ? Number(p.max) : hi, room = bottom - top, rh = Math.min(150 * k, room / n), y0 = top + (room - rh * n) / 2, w = A.wide ? Math.min(A.w, 1400 * k) : A.w, x = A.wide ? (W - w) / 2 : A.x;
    rows.forEach(function (r, i) {
      const at = t0 + i * 0.16, g = $.E.out3($.seg(t, at, at + 0.9)), y = y0 + rh * i, th = Math.min(26 * k, rh * 0.2), ty = y + rh * 0.56, f = Math.max(0, Math.min(1, r.v / full));
      const nf = Object.assign({}, $.font("display"), { size: Math.min(i === em ? 46 * k : 38 * k, rh * 0.3) });
      labs += $.g({ op: $.fadeIn(t, at - 0.1, 0.3) }, $.text(r.label, Object.assign({}, lf, { x: x, y: ty - 18 * k - lf.size, fill: i === em ? c.fg : c.mute })), $.text(fmt(r.v * g), Object.assign({}, nf, { x: x + w, y: ty - 16 * k - nf.size, anchor: "end", fill: i === em ? readable($, c.accent, c.bg, 3) : c.fg })));
      body += $.rect(x, ty, w, th, { r: th / 2, fill: $.rgba(c.fg, 0.1) }) + $.rect(x, ty, Math.max(th, w * f * g), th, { r: th / 2, fill: i === em ? c.accent : quiet });
    });
  } else {
    // Bars that rise in order; the one that matters in the accent with its number above it.
    const base = bottom - lf.size * 2, ph = base - top - cs * 2.3, slot = A.w / n, bw = Math.min(slot * 0.62, 170 * k);
    body += $.line(A.x, base, A.x + A.w, base, { stroke: $.rgba(c.fg, 0.35), sw: 2 * k });
    rows.forEach(function (r, i) {
      const at = t0 + i * 0.13, g = $.E.out3($.seg(t, at, at + 0.75)), h = (r.v / hi) * ph, cx = A.x + slot * (i + 0.5), xl = fitFont($, r.label, "text", lf.size, slot - 10 * k, { weight: 600 });
      if (g > 0) body += $.rect(cx - bw / 2, base - h * g, bw, h * g, { r: Math.min(10 * k, bw * 0.1), fill: i === em ? c.accent : quiet });
      labs += $.text(r.label, Object.assign({}, xl, { x: cx, y: base + lf.size * 0.6, anchor: "middle", fill: i === em ? c.fg : c.mute }));
      if (i === em) call = callout(fmt(r.v), cx, base - h - 16 * k, at + 0.6);
      else labs += $.text(fmt(r.v), Object.assign({}, vf, { x: cx, y: base - h - vf.size * 1.5, anchor: "middle", fill: c.mute, op: $.fadeIn(t, at + 0.55, 0.3) }));
    });
  }
  return s + M.part("chart", { at: t0, in: "none", out: "fade" }, body) + M.part("labels", { at: tin + 0.4, in: "fade", dur: 0.4, out: "fade", vary: false }, labs) + call;
}
