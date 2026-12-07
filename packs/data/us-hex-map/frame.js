function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, M = motion($, t), by = {};
  (p.states || []).forEach(function (r) { const g = regionFind("us", r.name); if (g) by[g.code] = Number(r.value) || 0; });
  const codes = Object.keys(by), vals = codes.map(function (q) { return by[q]; }), lo = vals.length ? Math.min.apply(null, vals) : 0, hi = vals.length ? Math.max.apply(null, vals) : 1;
  const pale = $.mix(c.bg, c.accent, 0.18), shade = function (v) { return $.mix(pale, c.accent, hi > lo ? (v - lo) / (hi - lo) : 1); };
  const fmt = function (v) { return fmtNum(v, p.decimals, p.prefix, p.suffix); }, tiles = regionTiles(), R3 = Math.sqrt(3);
  return mapChart($, M, t, p, {
    aspect: R3, legend: { lo: lo, hi: hi, from: pale, to: c.accent },
    rows: tiles.filter(function (q) { return by[q.code] != null; }).sort(function (a, b) { return by[b.code] - by[a.code]; }).map(function (q) { return { name: q.name, value: by[q.code] }; }),
    draw: function (box, tin) {
      const r = Math.min(box.w / (12.5 * R3), box.h / 12.5), w = R3 * r, x0 = box.x + (box.w - 12.5 * w) / 2, y0 = box.y + (box.h - 12.5 * r) / 2;
      const cf = Object.assign({}, $.font("display"), { size: r * 0.46 }), vf = Object.assign({}, $.font("mono"), { size: r * 0.28, weight: 700 }), both = vf.size >= 15 * k;
      let out = "";
      tiles.forEach(function (q) {
        const cx = x0 + (q.col + (q.row % 2 ? 0.5 : 0) + 0.5) * w, cy = y0 + r + q.row * 1.5 * r, has = by[q.code] != null, at = tin + 0.35 + (q.col + q.row * 0.7) * 0.05;
        if (t < at) return;
        const fill = has ? shade(by[q.code]) : $.mix(c.bg, c.fg, 0.1), ink = has ? $.on(fill) : c.mute;
        let d = "";
        for (let i = 0; i < 6; i++) { const a = ((-90 + 60 * i) * Math.PI) / 180; d += (i ? "L" : "M") + $.fx(cx + Math.cos(a) * r * 0.95) + " " + $.fx(cy + Math.sin(a) * r * 0.95); }
        let tile = $.path(d + "Z", { fill: fill });
        if (both && has) {
          const ys = stackY($, [cf, vf], r * 0.1, cy);
          tile += $.text(q.code, Object.assign({}, cf, { x: cx, y: ys[0], anchor: "middle", fill: ink })) + $.text(fmt(by[q.code]), Object.assign({}, vf, { x: cx, y: ys[1], anchor: "middle", fill: ink }));
        } else tile += $.text(q.code, Object.assign({}, cf, { x: cx, y: midY($, cf, cy), anchor: "middle", fill: ink }));
        out += $.g({ transform: $.tf({ s: Math.max(0.02, $.pop(t, at)), ox: cx, oy: cy }) }, tile);
      });
      return M.part("map", { at: tin + 0.2, in: "none", out: "fade", box: box }, out);
    },
  });
}
