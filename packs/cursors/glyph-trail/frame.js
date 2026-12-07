function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const M = motion($, t), v = videoColors($);
  const tin = $.beat("in", 0.15), col = p.color || v.accent;
  const pts = (p.points || []).slice(0, 6).map(function (r) { return at$($, r.x, r.y); });
  if (pts.length < 1) return "";
  const start = [pts[0][0] - W * 0.16, pts[0][1] + H * 0.3], path = [start].concat(pts), leg = 0.85, dwell = 0.35, t0 = tin + 0.2;
  let s = "", pos = start, press = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], ta = t0 + (i - 1) * (leg + dwell), tb = ta + leg;
    if (t < ta) break;
    const bend = i % 2 ? 0.14 : -0.14, u = $.E.inOut3($.seg(t, ta, tb));
    const at = function (q) { const mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * bend, my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * bend; return [(1 - q) * (1 - q) * a[0] + 2 * (1 - q) * q * mx + q * q * b[0], (1 - q) * (1 - q) * a[1] + 2 * (1 - q) * q * my + q * q * b[1]]; };
    // Dots every 30 px of the curve, laid down as the cursor passes; the step before fades once this one starts.
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.06, n = Math.max(2, Math.floor(len / (30 * k)));
    const gone = p.fade ? $.seg(t, tb + dwell, tb + dwell + 0.5) : 0;
    if (i > 1 || true) for (let j = 1; j < n; j++) { const q = j / n; if (q <= u && gone < 1) { const d = at(q); s += $.circle(d[0], d[1], 5 * k, { fill: col, op: (1 - gone) * 0.9 }); } }
    pos = at(u);
    if (t >= tb) {
      const pop = $.clamp($.spring(t - tb, 2.6, 7), 0, 1.2), r = 30 * k, f = { size: 30 * k, weight: 800 };
      s += clickRings($, t, tb, b[0], b[1], col, 40 * k);
      s += '<g transform="' + $.tf({ s: pop, ox: b[0] - r * 1.5, oy: b[1] - r * 1.5 }) + '">' + $.circle(b[0] - r * 1.5, b[1] - r * 1.5, r, { fill: col, stroke: "#FFFFFF", sw: 3 * k }) + textMid($, String(i), Object.assign({}, f, { x: b[0] - r * 1.5, cy: b[1] - r * 1.5, anchor: "middle", fill: $.on(col) })) + "</g>";
      press += $.bump(t, tb, 0.05, 0.14);
      $.pop(t, tb);
    }
  }
  s += pointer($, pos[0], pos[1], 50 * k, { press: press });
  return $.g({ extra: videoShadow($, 24 * k) }, M.part("trail", { at: tin, "in": "fade", dur: 0.2, out: "fade" }, s));
}
