function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15);
  const t0 = tin + 0.9, t1 = Math.max(t0 + 1.2, $.dur - 1.7), g = $.E.inOut2($.seg(t, t0, t1)), dark = $.style.mode !== "light";
  const from = Number(p.from) || 0, to = Number(p.to) || 0, span = from - to, down = span >= 0, bad = down ? c.red : c.green;
  const fmt = function (v) { return fmtNum(v, p.decimals, p.prefix, p.suffix); };
  // The room sours with the number: a dark brand sinks toward black, a light one takes a wash of the colour.
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }),
    $.rect(0, 0, W, H, { fill: dark ? "#000000" : bad, op: (dark ? 0.5 : 0.1) * g }),
    $.rect(0, H * 0.35, W, H * 0.65, { fill: $.gradient([[0, bad, 0], [1, bad, (dark ? 0.3 : 0.16) * g]], { angle: 180 }) }));
  const lf = Object.assign({}, $.font("mono"), { size: 26 * k, ls: 0.1 });
  s += M.text("label", Object.assign({ at: tin, in: "fade", dur: 0.4 }, lf, { x: A.x, y: A.y, fill: c.mute }), String(p.label).toUpperCase());
  const wide = fmt(Math.abs(from) > Math.abs(to) ? from : to), nf = fitFont($, wide, "display", (A.tall ? 210 : 190) * k, A.w * (A.wide ? 0.6 : 1), { ls: -0.03 });
  const ny = A.y + lf.size * 2.2, cap = capSize($, nf);
  s += M.part("number", { at: tin + 0.15, in: "rise", distance: 30, out: "fade", box: { x: A.x, y: ny, w: $.measure(wide, nf), h: cap } }, $.text(fmt(from - span * g), Object.assign({}, nf, { x: A.x, y: capTopY($, nf, ny), fill: c.fg })));
  // The size of the fall, landing as the line stops.
  const pct = from ? Math.abs(span / from) * 100 : 0, cf = Object.assign({}, $.font("mono"), { size: 30 * k, weight: 700 }), cstr = fmtNum(pct, pct < 10 ? 1 : 0, "", "%");
  const cw = $.measure(cstr, cf) + 76 * k, ch = cf.size * 1.8, cy0 = ny + cap + 36 * k, ink = $.on(bad);
  s += M.part("delta", { at: t1 - 0.1, in: "pop", origin: "left", out: "fade", box: { x: A.x, y: cy0, w: cw, h: ch } },
    $.rect(A.x, cy0, cw, ch, { r: ch / 2, fill: bad }),
    '<path d="' + (down ? "M0 -7L16 -7L8 7Z" : "M0 7L16 7L8 -7Z") + '" transform="translate(' + $.fx(A.x + 24 * k) + " " + $.fx(cy0 + ch / 2) + ") scale(" + $.fx(k * 1.25) + ')" fill="' + ink + '"/>',
    $.text(cstr, Object.assign({}, cf, { x: A.x + 54 * k, y: midY($, cf, cy0 + ch / 2), fill: ink })));
  if (p.note) {
    const qf = fitFont($, String(p.note), "text", 30 * k, A.w - cw - 24 * k, { weight: 500 });
    s += M.text("delta", Object.assign({ at: t1 + 0.1, in: "fade", dur: 0.4 }, qf, { x: A.x + cw + 20 * k, y: midY($, qf, cy0 + ch / 2), fill: c.fg }), String(p.note));
  }
  // The line: your own points, or a curve from Was to Now with a little life in it.
  const xf = Object.assign({}, $.font("mono"), { size: 22 * k }), cTop = cy0 + ch + 60 * k, cBot = A.y + A.h - xf.size * 2.3, cH = cBot - cTop, x0 = A.x, x1 = A.x + A.w;
  const own = (p.values || []).map(function (r) { return Number(r.value); }).filter(function (v) { return isFinite(v); }), N = own.length > 1 ? own.length : 56;
  const val = function (i) {
    if (own.length > 1) return own[i];
    const u = i / (N - 1), e = u * u * (3 - 2 * u);
    return from - span * (0.25 * u + 0.75 * e) + span * 0.06 * Math.sin(Math.PI * u) * (Math.sin(u * 23.1) * 0.6 + Math.sin(u * 9.7 + 1.3) * 0.4);
  };
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < N; i++) { lo = Math.min(lo, val(i)); hi = Math.max(hi, val(i)); }
  const X = function (i) { return x0 + ((x1 - x0) * i) / (N - 1); }, Y = function (v) { return cBot - cH * 0.05 - (hi > lo ? (v - lo) / (hi - lo) : 0.5) * cH * 0.88; };
  const gy = Y(val(0));
  s += M.part("axis", { at: tin + 0.5, in: "fade", dur: 0.5, out: "fade", vary: false },
    $.line(x0, gy, x1, gy, { stroke: $.rgba(c.fg, 0.3), sw: 2 * k, dash: $.fx(3 * k) + " " + $.fx(11 * k) }),
    $.line(x0, cBot, x1, cBot, { stroke: $.rgba(c.fg, 0.3), sw: 2 * k }),
    $.text(String(p.startLabel), Object.assign({}, xf, { x: x0, y: cBot + xf.size * 0.7, fill: c.mute })),
    $.text(String(p.endLabel), Object.assign({}, xf, { x: x1, y: cBot + xf.size * 0.7, anchor: "end", fill: c.mute })));
  if (g > 0) {
    const at = g * (N - 1), last = Math.floor(at), fr = at - last, pts = [];
    for (let i = 0; i <= last; i++) pts.push([X(i), Y(val(i))]);
    if (last < N - 1) pts.push([X(last) + (X(last + 1) - X(last)) * fr, Y(val(last)) + (Y(val(last + 1)) - Y(val(last))) * fr]);
    const d = "M" + pts.map(function (q) { return $.fx(q[0]) + " " + $.fx(q[1]); }).join("L"), e = pts[pts.length - 1], col = $.mix(c.fg, bad, Math.min(1, g * 1.6));
    s += M.part("chart", { at: t0, in: "none", out: "fade" },
      $.path(d + "L" + $.fx(e[0]) + " " + $.fx(cBot) + "L" + $.fx(x0) + " " + $.fx(cBot) + "Z", { fill: $.gradient([[0, bad, 0.3], [1, bad, 0]], { angle: 180 }) }),
      $.path(d, { stroke: col, sw: 6 * k }),
      $.circle(e[0], e[1], 22 * k, { fill: bad, op: 0.22 }), $.circle(e[0], e[1], 10 * k, { fill: col, stroke: c.bg, sw: 3 * k }));
  }
  return s;
}
