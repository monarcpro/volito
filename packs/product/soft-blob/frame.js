function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), tT = Math.max(tin + 0.4, $.beat("touch", p.touchAt)), day = $.style.mode === "light";
  var s = M.part("stage", { "in": "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: c.bg }) + $.glow(t, W / 2, H * 0.46, { r: Math.max(W, H) * 0.6, color: c.accent, a: day ? 0.12 : 0.2 }));
  var label = String(p.label || ""), lf = fitFont($, label, "text", 40 * k, A.w * 0.86, { weight: 600 });
  var R = Math.min(A.w, A.h - (label ? 150 * k : 0)) * 0.3, cx = W / 2, cy = H / 2 - (label ? 60 * k : 0);
  var tp = [A.x + (A.w * p.touchX) / 100, A.y + (A.h * p.touchY) / 100], ta = Math.atan2(tp[1] - cy, tp[0] - cx);
  // The pull: rises as the touch lands, holds, then lets go on a spring that overshoots.
  var held = $.E.out3($.seg(t, tT, tT + 0.45)), rel = tT + 1.5, pull = t < rel ? held : Math.exp(-(t - rel) * 5) * Math.cos((t - rel) * 11);
  var N = 72, pts = [], i;
  for (i = 0; i < N; i++) {
    var a = (i / N) * Math.PI * 2, da = Math.atan2(Math.sin(a - ta), Math.cos(a - ta));
    var r = R * (1 + 0.07 * Math.sin(a * 2 + t * 0.7) + 0.05 * Math.sin(a * 3 - t * 0.9 + 1) + 0.03 * Math.sin(a * 5 + t * 1.3) + 0.3 * pull * Math.exp(-(da * da) / 0.34) - 0.05 * pull * Math.exp(-((Math.abs(da) - Math.PI) * (Math.abs(da) - Math.PI)) / 0.8));
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  var gid = $.uid("sb"), fid = $.uid("sf"), pad = R * 0.9, bx = cx - R - pad, by = cy - R - pad, bw = (R + pad) * 2;
  $.def('<radialGradient id="' + gid + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(cx - R * 0.25 + Math.cos(ta) * R * 0.3 * pull) + '" cy="' + $.fx(cy - R * 0.3 + Math.sin(ta) * R * 0.3 * pull) + '" r="' + $.fx(R * 1.5) + '"><stop offset="0" stop-color="' + $.mix(c.accent, "#FFFFFF", 0.55) + '"/><stop offset="0.5" stop-color="' + c.accent + '"/><stop offset="1" stop-color="' + $.mix(c.accent, c.accent2, 0.7) + '"/></radialGradient>');
  // A blur softens the outline; the grain rides on top, clipped to the shape by its own alpha.
  $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="' + $.fx(bx) + '" y="' + $.fx(by) + '" width="' + $.fx(bw) + '" height="' + $.fx(bw) + '" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="' + $.fx(R * 0.07) + '" result="b"/>' + (p.grain ? '<feTurbulence type="fractalNoise" baseFrequency="' + (0.9 / Math.max(0.5, k)).toFixed(3) + '" numOctaves="2" seed="' + (3 + (Math.floor(t * 12) % 7)) + '" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.9 0 0 0 -0.34" result="g"/><feComposite in="g" in2="b" operator="in" result="gi"/><feMerge><feMergeNode in="b"/><feMergeNode in="gi"/></feMerge>' : "") + "</filter>");
  var blob = '<g filter="url(#' + fid + ')"><path d="' + $.smooth(pts, true) + '" fill="url(#' + gid + ')"/></g>';
  s += M.part("blob", { at: tin, "in": "grow", dur: 0.9, ease: "expo", out: "none", box: { x: cx - R, y: cy - R, w: R * 2, h: R * 2 } }, $.glow(t, cx, cy, { r: R * 2.1, color: c.accent, a: 0.28 }) + blob);
  var down = $.seg(t, tT - 0.5, tT) * (1 - $.seg(t, rel, rel + 0.3)), from = [tp[0] + Math.cos(ta) * R * 1.6, tp[1] + Math.sin(ta) * R * 1.6], e = $.E.out3($.seg(t, tT - 0.5, tT)), tx = from[0] + (tp[0] - from[0]) * e, ty = from[1] + (tp[1] - from[1]) * e;
  if (down > 0) s += M.part("touch", { "in": "none", out: "none" }, $.circle(tx, ty, 34 * k, { fill: $.rgba(c.fg, 0.2 * down), stroke: $.rgba(c.fg, 0.7 * down), sw: 3 * k }));
  if (label) s += M.text("label", Object.assign({ at: tin + 0.6, "in": "fade", dur: 0.7, out: "none" }, lf, { x: W / 2, y: capTopY($, lf, cy + R * 1.34 + 46 * k), anchor: "middle", fill: c.fg }), label);
  if (t >= tT) $.pop(t, tT);
  return s;
}
function sound($) { var tT = Math.max(0.6, $.beat("touch", $.data.touchAt)); return { cues: [{ at: tT - 0.1, kind: "swell", dur: 0.7, level: 0.7 }, { at: tT + 1.5, kind: "pop", level: 0.6 }], bed: true }; }
