function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), I = p.intensity;
  // A profile: slow drift (amplitude, speed), fast jitter (amplitude, speed), turn in degrees, and a hit that decays.
  var P = { handheld: [14, 0.9, 2.2, 7, 0.5, 0], telephoto: [5, 1.6, 6, 16, 0.25, 0], rig: [10, 0.45, 0.6, 3, 0.35, 0], walk: [16, 1.9, 3, 9, 0.7, 0], vehicle: [6, 2.6, 5, 22, 0.3, 0], breath: [9, 0.28, 0.4, 2, 0.2, 0], impact: [3, 0.8, 1.5, 9, 0.3, 60], earthquake: [22, 3.2, 10, 19, 1.3, 0], jitter: [0, 1, 7, 30, 0.15, 0] }[p.profile] || [14, 0.9, 2.2, 7, 0.5, 0];
  // Sums of sines at unrelated speeds: smooth, never repeating in a clip, and a pure function of t.
  var wave = function (sp, ph) { return Math.sin(t * sp * 6.283 + ph) * 0.6 + Math.sin(t * sp * 6.283 * 1.71 + ph * 2.3) * 0.3 + Math.sin(t * sp * 6.283 * 2.93 + ph * 0.7) * 0.1; };
  var hit = P[5] ? Math.exp(-Math.max(0, t - 1.2) * 5) * (t >= 1.2 ? 1 : 0) : 0;
  var dx = (wave(P[1], 0.3) * P[0] + wave(P[3], 1.9) * P[2] + Math.sin((t - 1.2) * 60) * P[5] * hit) * k * I, dy = (wave(P[1] * 0.83, 2.1) * P[0] * (p.profile === "walk" ? 1.6 : 1) + wave(P[3] * 1.13, 4.2) * P[2] + Math.cos((t - 1.2) * 53) * P[5] * hit) * k * I, rot = p.rotation ? (wave(P[1] * 0.6, 5.1) * P[4] + Math.sin((t - 1.2) * 41) * hit * 1.6) * I : 0;
  // The scene is drawn larger than the frame, so the move never shows an edge.
  var inner;
  if ($.media && $.media.image) inner = $.image("image", -W * 0.06, -H * 0.06, W * 1.12, H * 1.12, { fit: "cover" });
  else {
    var lay = setHeadline($, p.text, { x: W / 2, y: 0, maxW: A.w * 0.84, size: 150 * k, lines: 3 }), lf = Object.assign({}, $.font("mono"), { size: 30 * k, weight: 700, ls: 0.14 });
    lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += H / 2 - lay.h / 2; }); });
    inner = '<g transform="translate(' + $.fx(-W * 0.06) + " " + $.fx(-H * 0.06) + ') scale(1.12)">' + stage($, { light: [0.5, 0.46], depth: "grid" }) + "</g>" + drawHeadline($, M, "scene", lay, tin, {}) + M.text("scene", Object.assign({ at: tin + 0.6, "in": "fade", dur: 0.5, out: "none" }, lf, { x: W / 2, y: capTopY($, lf, H / 2 + lay.h / 2 + 50 * k), anchor: "middle", fill: c.mute }), String(p.profile).toUpperCase());
  }
  if (P[5] && t >= 1.2) $.shake(t, 1.2, 30);
  return '<g transform="translate(' + $.fx(dx) + " " + $.fx(dy) + ") rotate(" + $.fx(rot) + " " + $.fx(W / 2) + " " + $.fx(H / 2) + ')">' + M.part("scene", { "in": "none", out: "none", vary: false }, inner) + "</g>";
}
