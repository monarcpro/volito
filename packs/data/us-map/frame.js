function frame(t, $) {
  const p = $.data, c = $.c, M = motion($, t);
  const picked = (p.states || []).map(function (r) { return { r: regionFind("us", r.name), v: Number(r.value) || 0 }; }).filter(function (q) { return q.r; });
  const vals = picked.map(function (q) { return q.v; }), lo = vals.length ? Math.min.apply(null, vals) : 0, hi = vals.length ? Math.max.apply(null, vals) : 1;
  const pale = $.mix(c.bg, c.accent, 0.18), shade = function (v) { return $.mix(pale, c.accent, hi > lo ? (v - lo) / (hi - lo) : 1); };
  const fit = regionMap($, "us", { x: 0, y: 0, w: 1000, h: 1000 }).box;
  return mapChart($, M, t, p, {
    aspect: fit.w / fit.h, legend: { lo: lo, hi: hi, from: pale, to: c.accent },
    rows: picked.slice().sort(function (a, b) { return b.v - a.v; }).map(function (q) { return { name: q.r.name, value: q.v }; }),
    draw: function (box, tin) { return regionFill($, M, t, regionMap($, "us", box), box, tin, picked, shade, Math.round(p.labels)); },
  });
}
