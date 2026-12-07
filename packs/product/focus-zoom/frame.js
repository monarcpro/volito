function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), tZ = Math.max(tin + 0.3, $.beat("zoom", p.zoomAt));
  var s = ground($, M, { light: [0.5, 0.5], depth: "grid" });
  var ww = Math.min(A.w * 0.96, A.h * 0.94 * (A.wide ? 1.66 : 1.1)), wh = Math.min(A.h * 0.94, ww / (A.wide ? 1.66 : 1.1)), wx = W / 2 - ww / 2, wy = H / 2 - wh / 2;
  var win = windowUI($, wx, wy, ww, wh, { url: p.url }), scr = screenIn($, t, "screenshot", win.body, { from: tin + 0.7 });
  var fx = win.body.x + (win.body.w * p.x) / 100, fy = win.body.y + (win.body.h * p.y) / 100;
  // The camera: in on the focus, which glides to the middle of the frame as it grows.
  var e = $.E.inOut3($.seg(t, tZ, tZ + 0.9)), z = 1 + (p.zoom - 1) * e, dx = (W / 2 - fx) * e, dy = (H / 2 - fy) * e;
  var halo = "";
  if (p.halo && e > 0.3) { var hp = $.clamp((e - 0.3) / 0.7), hr = Math.min(win.body.w, win.body.h) * 0.13; halo = $.circle(fx, fy, hr * (1.25 - 0.25 * hp), { stroke: c.accent, sw: 4 * k / z * 1.6, fill: $.rgba(c.accent, 0.08 * hp), op: hp }); }
  var inner = M.part("window", { at: tin, "in": "rise", distance: 60, dur: 0.8, ease: "expo", out: "none", box: { x: wx, y: wy, w: ww, h: wh } }, win.m + $.clip(win.body.x, win.body.y, win.body.w, win.body.h, 0, scr.m)) + M.part("halo", { "in": "none", out: "none", vary: false }, halo);
  s += camera($, z, fx, fy, dx, dy, inner);
  var note = String(p.note || "");
  if (note) { var nf = Object.assign({}, $.font("text"), { size: 34 * k, weight: 700 }), nw = $.measure(note, nf) + 56 * k, nh = nf.size * 2.1, ny = Math.min(A.y + A.h - nh, H / 2 + Math.min(win.body.w, win.body.h) * 0.13 * p.zoom + 26 * k); s += M.part("note", { at: tZ + 0.8, "in": "pop", dur: 0.45, out: "none", box: { x: W / 2 - nw / 2, y: ny, w: nw, h: nh } }, $.rect(W / 2 - nw / 2, ny, nw, nh, { r: nh / 2, fill: c.accent, shadow: "md" }) + textMid($, note, Object.assign({}, nf, { x: W / 2, cy: ny + nh / 2, anchor: "middle", fill: $.on(c.accent) }))); }
  if (t >= tZ) $.enter(t, tZ, { dx: 200 });
  return s;
}
