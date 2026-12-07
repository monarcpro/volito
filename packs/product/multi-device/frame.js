function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2);
  var s = ground($, M, { light: [0.5, 0.56], depth: "arcs" });
  var txt = String(p.headline || "").trim(), lay = txt ? setHeadline($, txt, { x: W / 2, y: 0, maxW: A.w * 0.9, size: 80 * k, lines: 2 }) : null, th = lay ? lay.h + 50 * k : 0;
  var availH = A.h - th, spread = A.wide ? 0.42 : 0.24, dw = Math.min(A.w * (A.wide ? 0.6 : 0.66), availH * 1.5), dh = dw / 1.6, cy = A.y + th + availH / 2 - dh * 0.02, cx = W / 2;
  if (lay) { var ty = A.y + (availH - dh * 1.08) / 2 * 0.6; lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += ty; }); }); s += drawHeadline($, M, "headline", lay, tin + 0.1, {}); }
  // One spring fans the three out of the stack; each floats on its own phase after.
  var e = $.clamp($.spring(t - tin - 0.4, 1.7, 6), 0, 1.06), fl = function (ph) { return Math.sin((t - tin) * 0.85 + ph) * 6 * k * Math.min(1, e); };
  var win = windowUI($, cx - dw / 2, cy - dh / 2, dw, dh, { title: "Overview" }), desk = win.m + $.clip(win.body.x, win.body.y, win.body.w, win.body.h, 0, screenIn($, t, "screenshot", win.body, { from: tin + 1 }).m);
  var tabW = dw * 0.46, tabH = tabW * 1.3, bz = tabW * 0.03, tb = { x: cx - tabW / 2 + bz, y: cy - tabH / 2 + bz, w: tabW - bz * 2, h: tabH - bz * 2 };
  var tablet = $.rect(cx - tabW / 2, cy - tabH / 2, tabW, tabH, { r: tabW * 0.06, fill: "#0E0F12", stroke: "#3A3D45", sw: 3 * k, shadow: "lg" }) + $.clip(tb.x, tb.y, tb.w, tb.h, tabW * 0.04, $.rect(tb.x, tb.y, tb.w, tb.h, { fill: c.surface }) + dashboard($, t, tb, { from: tin + 1.1, title: "Projects" }).m);
  var phH = dh * 0.86, ps = phoneSize(phH), ph = phone($, cx - ps.w / 2, cy - phH / 2, ps.w, appScreen($, "stats", { t: t, from: tin + 1.2 }));
  var put = function (m, dx, dy, rot, sc) { return '<g transform="translate(' + $.fx(dx * e) + " " + $.fx(dy * e) + ") rotate(" + $.fx(rot * e) + " " + $.fx(cx) + " " + $.fx(cy) + ") " + $.tf({ s: 0.82 + (sc - 0.82) * e, ox: cx, oy: cy }) + '">' + m + "</g>"; };
  var all = put(desk, 0, -dh * 0.04 + fl(0), 0, 1) + put(tablet, -dw * spread, dh * (A.wide ? 0.16 : 0.5) + fl(1.6), -5, 1) + put(ph, dw * (spread + 0.02), dh * (A.wide ? 0.2 : 0.56) + fl(3.1), 5, 1);
  s += M.part("devices", { at: tin + 0.3, "in": "rise", distance: 70, dur: 0.8, ease: "expo", out: "none", box: { x: cx - dw * 0.7, y: cy - dh / 2, w: dw * 1.4, h: dh * 1.2 } }, all);
  if (t >= tin + 0.4) $.pop(t, tin + 0.4);
  return s;
}
