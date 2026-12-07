function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2);
  var s = ground($, M, { light: [0.5, 0.5], depth: "grid" });
  var ww = Math.min(A.w * 0.96, A.h * 0.94 * (A.wide ? 1.66 : 1.1)), wh = Math.min(A.h * 0.94, ww / (A.wide ? 1.66 : 1.1)), wx = W / 2 - ww / 2, wy = H / 2 - wh / 2;
  var win = windowUI($, wx, wy, ww, wh, { url: p.url }), pts = (p.clicks || []).slice(0, 5).map(function (r) { return [win.body.x + (win.body.w * Math.max(0, Math.min(100, Number(r.x) || 0))) / 100, win.body.y + (win.body.h * Math.max(0, Math.min(100, Number(r.y) || 0))) / 100]; });
  if (!pts.length) pts = [[W / 2, H / 2]];
  var leg = 0.95, dwell = 0.5, t0 = tin + 0.9, times = pts.map(function (_, i) { return t0 + i * (leg + dwell) + leg; }), tEnd = times[times.length - 1] + dwell;
  // The cursor's path through the clicks, and out.
  var path = [[wx + ww * 0.5, wy + wh * 1.04]].concat(pts), cur = path[0], i;
  for (i = 1; i < path.length; i++) { var ta = times[i - 1] - leg; if (t >= ta) cur = glideTo($, t, ta, times[i - 1], path[i - 1], path[i], i % 2 ? 0.14 : -0.14); }
  if (t > tEnd) cur = glideTo($, t, tEnd, tEnd + 0.8, pts[pts.length - 1], [wx + ww * 1.02, wy + wh * 0.9], 0.1);
  // The camera aims a little ahead of the cursor (at the click it is heading for) and settles later than it.
  var zoomIn = $.E.inOut3($.seg(t, t0 - 0.1, t0 + 0.7)) * (1 - $.E.inOut3($.seg(t, tEnd + 0.1, tEnd + 0.9))), aim = pts[0];
  for (i = 0; i < pts.length; i++) { var tb = times[i] - leg - 0.15; if (t >= tb && i > 0) { var u = $.E.inOut3($.seg(t, tb, tb + leg + 0.25)); aim = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u]; } }
  var z = 1 + (p.zoom - 1) * zoomIn, dx = (W / 2 - aim[0]) * zoomIn, dy = (H / 2 - aim[1]) * zoomIn;
  var press = null, rings = "";
  times.forEach(function (tc, j) { if (t >= tc - 0.1 && t < tc + 0.4) press = tc; var q = $.clamp((t - tc) / 0.6); if (q > 0 && q < 1) rings += $.circle(pts[j][0], pts[j][1], 46 * k * (0.3 + q), { stroke: c.accent, sw: 5 * k * (1 - q), op: 1 - q }); if (t >= tc) $.pop(t, tc); });
  var scr = screenIn($, t, "screenshot", win.body, { from: tin + 0.7, button: "New film", pressAt: times[0] });
  var inner = M.part("window", { at: tin, "in": "rise", distance: 60, dur: 0.8, ease: "expo", out: "none", box: { x: wx, y: wy, w: ww, h: wh } }, win.m + $.clip(win.body.x, win.body.y, win.body.w, win.body.h, 0, scr.m));
  inner += M.part("cursor", { at: tin + 0.6, "in": "fade", dur: 0.2, out: "none" }, rings + pointerAt($, t, cur, press));
  return s + camera($, z, aim[0], aim[1], dx, dy, inner);
}
