function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), tall = !A.wide;
  var s = ground($, M, { light: [0.5, 0.5], depth: "none" });
  var a = tall ? [W / 2, A.y + A.h * 0.14] : [A.x + A.w * 0.14, H * 0.58], b = tall ? [W / 2, A.y + A.h * 0.66] : [A.x + A.w * 0.86, H * 0.58], span = tall ? b[1] - a[1] : b[0] - a[0];
  // The curve as a point at u, in the frame's long direction (across on wide frames, down on tall ones).
  var at = function (u) {
    var along = u, off = 0;
    if (p.path === "s-curve") off = Math.sin(u * Math.PI * 2) * 0.24;
    else if (p.path === "loop") { var th = u * Math.PI * 2; along = u + Math.sin(th) * -0.14; off = -(1 - Math.cos(th)) * 0.2; }
    else off = -Math.sin(u * Math.PI) * 0.36;
    return tall ? [a[0] - off * span * 0.9, a[1] + along * span] : [a[0] + along * span, a[1] + off * span * 0.62];
  };
  var N = 60, t0 = tin + 0.9, t1 = t0 + 2.1, u = $.E.inOut3($.seg(t, t0, t1)), drawn = Math.min(1, $.E.out3($.seg(t, tin + 0.4, tin + 1.3))), d = "", dd = "";
  for (var i = 0; i <= N; i++) { var q = at(i / N); d += (i ? "L" : "M") + $.fx(q[0]) + " " + $.fx(q[1]); if (i / N <= u) dd += (dd ? "L" : "M") + $.fx(q[0]) + " " + $.fx(q[1]); }
  var ink = readable($, c.accent, c.bg, 3);
  s += M.part("path", { "in": "none", out: "none", vary: false }, $.path(d, { stroke: $.rgba(c.fg, 0.22), sw: 3 * k, draw: drawn, dash: undefined }) + (dd.indexOf("L") > 0 ? '<path d="' + dd + '" fill="none" stroke="' + ink + '" stroke-width="' + $.fx(5 * k) + '" stroke-linecap="round" stroke-linejoin="round"/>' : ""));
  var f = Object.assign({}, $.font("text"), { size: 40 * k, weight: 700 }), end = function (pt, label, icon, lit, at2) {
    var r = 74 * k, m = $.circle(pt[0], pt[1], r * 1.5, { fill: $.rgba(c.accent, 0.1 + 0.14 * lit) }) + $.circle(pt[0], pt[1], r, { fill: c.surface, stroke: lit > 0.5 ? c.accent : c.line, sw: (2 + lit) * k, shadow: "md" }) + $.icon(icon, pt[0] - r * 0.44, pt[1] - r * 0.44, r * 0.88, { color: readable($, c.accent, c.surface, 3), sw: 2.2 });
    var lf = fitFont($, String(label || ""), "text", f.size, A.w * 0.4, { weight: 700 });
    m += $.text(String(label || ""), Object.assign({}, lf, { x: pt[0], y: capTopY($, lf, pt[1] + r * 1.5 + 20 * k), anchor: "middle", fill: c.fg }));
    return M.part("ends", { at: at2, "in": "pop", dur: 0.5, out: "none", box: { x: pt[0] - r, y: pt[1] - r, w: r * 2, h: r * 2 } }, m);
  };
  var landed = $.seg(t, t1, t1 + 0.25);
  s += end(a, p.from, "terminal", 0, tin + 0.2) + end(b, p.to, "globe", landed, tin + 0.35);
  var q2 = $.clamp((t - t1) / 0.7); if (q2 > 0 && q2 < 1) s += $.circle(b[0], b[1], 74 * k * (1 + 1.2 * q2), { stroke: ink, sw: 5 * k * (1 - q2), op: 1 - q2 });
  // What travels: a chip with its nose along the path.
  if (t >= t0 - 0.2 && u < 1) {
    var pos = at(u), nx = at(Math.min(1, u + 0.01)), ang = (Math.atan2(nx[1] - pos[1], nx[0] - pos[0]) * 180) / Math.PI, label = String(p.traveler || ""), tf = Object.assign({}, $.font("text"), { size: 34 * k, weight: 700 }), tw = $.measure(label, tf) + 84 * k, th2 = tf.size * 2.1;
    var upright = Math.abs(ang) > 90 ? ang + 180 : ang;
    s += M.part("traveler", { at: t0 - 0.2, "in": "pop", dur: 0.3, out: "none", box: { x: pos[0] - tw / 2, y: pos[1] - th2 / 2, w: tw, h: th2 } }, '<g transform="rotate(' + $.fx(upright) + " " + $.fx(pos[0]) + " " + $.fx(pos[1]) + ')">' + $.rect(pos[0] - tw / 2, pos[1] - th2 / 2, tw, th2, { r: th2 / 2, fill: c.accent, shadow: "md" }) + $.icon("send", pos[0] - tw / 2 + 20 * k, pos[1] - 17 * k, 34 * k, { color: $.on(c.accent), sw: 2.2 }) + textMid($, label, Object.assign({}, tf, { x: pos[0] - tw / 2 + 64 * k, cy: pos[1], fill: $.on(c.accent) })) + "</g>");
  }
  var note = String(p.note || "");
  if (note) { var nf = fitFont($, note, "display", 60 * k, A.w * 0.9, { ls: -0.02 }); s += M.text("note", Object.assign({ at: t1 + 0.2, "in": "rise", distance: 24, dur: 0.6, out: "none" }, nf, { x: W / 2, y: capTopY($, nf, tall ? A.y + A.h - capSize($, nf) : A.y + A.h * 0.9 - capSize($, nf)), anchor: "middle", fill: c.fg }), note); }
  if (t >= t0) $.enter(t, t0, { dx: span });
  if (t >= t1) $.pop(t, t1);
  return s;
}
