function boardSketch(name) {
  const S = {
    bulb: [["M70 122 C36 100 38 44 100 40 C162 44 164 100 130 122 L130 142 L70 142 Z", 0], ["M76 154 H124", 0], ["M80 166 H120", 0], ["M90 178 H110", 0], ["M84 122 L92 88 L100 106 L108 88 L116 122", 1], ["M100 6 V24", 1], ["M34 34 L46 46", 1], ["M166 34 L154 46", 1], ["M8 92 H26", 1], ["M192 92 H174", 1]],
    flow: [["M10 60 H66 V100 H10 Z", 0], ["M70 80 H92", 0], ["M84 72 L94 80 L84 88", 0], ["M128 46 L162 80 L128 114 L94 80 Z", 0], ["M164 80 H186", 0], ["M178 72 L188 80 L178 88", 0], ["M128 116 V150", 0], ["M120 142 L128 152 L136 142", 0], ["M98 154 H158 V190 H98 Z", 0], ["M190 80 a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0", 1], ["M198 80 L205 88 L217 72", 1]],
    rocket: [["M100 14 C132 46 136 100 124 140 L76 140 C64 100 68 46 100 14 Z", 0], ["M86 72 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0", 0], ["M74 108 L48 150 L76 140", 0], ["M126 108 L152 150 L124 140", 0], ["M86 142 C84 164 96 170 100 192 C104 170 116 164 114 142", 1], ["M28 40 V58", 1], ["M19 49 H37", 1], ["M168 28 V42", 1], ["M161 35 H175", 1], ["M36 178 L50 164", 0], ["M164 178 L150 164", 0]],
    chart: [["M28 16 V172 H190", 0], ["M50 172 V124 H72 V172", 0], ["M90 172 V98 H112 V172", 0], ["M130 172 V70 H152 V172", 0], ["M44 104 C80 84 112 60 172 28", 1], ["M150 26 L174 26 L168 50", 1]],
    target: [["M30 100 a70 70 0 1 0 140 0 a70 70 0 1 0 -140 0", 0], ["M56 100 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0", 0], ["M82 100 a18 18 0 1 0 36 0 a18 18 0 1 0 -36 0", 0], ["M190 10 L104 96", 1], ["M104 74 V96 H126", 1], ["M190 10 L170 13", 1], ["M190 10 L187 30", 1]],
  };
  return S[name] || S.bulb;
}
function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15);
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const title = String(p.title || ""), cap = String(p.caption || "");
  const tf = title ? fitFace($, title, markerFace(86 * k), A.w) : null, cf = cap ? fitFace($, cap, noteFace(50 * k), A.w) : null;
  const top = A.y + (tf ? tf.size * 1.55 : 0), bot = A.y + A.h - (cf ? cf.size * 2 : 0);
  if (tf) s += M.part("title", { at: tin, in: "none", out: "fade" }, $.write(t, tin + 0.15, title, Object.assign({}, tf, { x: W / 2, y: A.y, anchor: "middle", fill: c.fg, cps: 22, pen: "marker" })));
  // The strokes: your own when given, else the drawing chosen.
  const own = (p.paths || []).filter(function (r) { return r && String(r.d || "").trim(); });
  const list = own.length ? own.map(function (r) { return [String(r.d), Number(r.accent) > 0]; }) : boardSketch(p.sketch);
  const strokes = [], accent = [];
  list.forEach(function (q) { pathStrokes(q[0], 12).forEach(function (st) { strokes.push(st); accent.push(!!q[1]); }); });
  const fit = fitStrokes(strokes, { x: A.x + A.w * 0.08, y: top + 20 * k, w: A.w * 0.84, h: bot - top - 40 * k });
  let at = tin + 0.35 + (tf ? title.length / 22 + 0.3 : 0), ink = "";
  const speed = 1100 * k * Number(p.speed), a0 = at;
  const drawn = fit.strokes.map(function (st, i) { const pts = resample($, st, 26 * k, 1.5 * k, i * 13); return { pts: pts, dur: Math.max(0.16, Math.min(1.8, strokeLength(pts) / speed)) }; });
  // A long drawing is drawn faster, so the last stroke is always down before the clip ends.
  const f = Math.min(1, Math.max(0.12, ($.dur - a0 - 1.3) / drawn.reduce(function (a, q) { return a + q.dur + 0.07; }, 0.01))), tw = a0 + (t - a0) / f;
  drawn.forEach(function (q, i) {
    ink += $.ink(tw, at, q.pts, { color: accent[i] ? c.accent : c.fg, sw: 7 * k, dur: q.dur, pen: "marker" });
    at += q.dur + 0.07;
  });
  s += M.part("drawing", { at: tin + 0.35, in: "none", out: "fade" }, ink);
  if (cf) s += M.text("caption", Object.assign({ at: a0 + (at - a0) * f + 0.1, in: "rise", distance: 16, dur: 0.5 }, cf, { x: W / 2, y: A.y + A.h - cf.size * 1.25, anchor: "middle", fill: c.fg }), cap);
  return s;
}
