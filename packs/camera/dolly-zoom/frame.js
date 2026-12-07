function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), e = $.E.inOut3($.seg(t, p.startAt, p.startAt + p.length)), away = p.direction === "stretches away";
  // The room: nested frames running to a vanishing point. Its field of view changes; the subject's size does not.
  var fov = away ? 1 + 1.5 * p.strength * e : 1 + 1.5 * p.strength * (1 - e), cx = W / 2, cy = H / 2, rings = "", day = $.style.mode === "light";
  var N = 16;
  for (var i = N; i >= 1; i--) {
    // Each frame's depth; perspective division with the current field of view (a wider lens makes far things smaller).
    var d = i / N, sc = 1 / (1 + d * 3.2 * fov), w = W * 1.5 * sc, h = H * 1.5 * sc, lit = 1 - d;
    rings += $.rect(cx - w / 2, cy - h / 2, w, h, { r: 18 * k * sc, fill: $.mix(c.bg, c.accent, (i % 2 ? 0.02 : 0.1) + 0.42 * lit * lit), stroke: $.rgba(c.fg, 0.1 + 0.4 * lit), sw: Math.max(1.5, 4 * k * sc * 3) });
  }
  // Lines from the corners to the vanishing point.
  var rays = "", far = 1 / (1 + 3.2 * fov);
  [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (q) { rays += $.line(cx + q[0] * W * 0.75, cy + q[1] * H * 0.75, cx + q[0] * W * 0.75 * far, cy + q[1] * H * 0.75 * far, { stroke: $.rgba(c.fg, 0.1), sw: 1.5 * k }); });
  var s = M.part("room", { "in": "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: c.bg }) + rings + rays + $.glow(t, cx, cy, { r: Math.min(W, H) * 0.5 * far * 3, color: c.accent, a: day ? 0.2 : 0.4 }) + $.vignette({ a: 0.55 }));
  var lay = setHeadline($, p.text, { x: W / 2, y: 0, maxW: A.w * 0.84, size: 170 * k, lines: 2 });
  lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += H / 2 - lay.h / 2; }); });
  s += drawHeadline($, M, "subject", lay, tin, { "in": "fade", dur: 0.5, stagger: 0.02 });
  if (t >= p.startAt) $.enter(t, p.startAt, { dy: 400 });
  return s;
}
function sound($) { return { cues: [{ at: $.data.startAt, kind: "riser", dur: $.data.length, level: 0.9 }, { at: $.data.startAt + $.data.length, kind: "sub", level: 0.9 }] }; }
