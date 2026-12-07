function frame(t, $) {
  const p = $.data, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.1), D = $.dur, face = $.font("display");
  // The cold: a deep blue ground, a pale light low behind the words, a fine fall of frost.
  let frost = "";
  for (let i = 0; i < 70; i++) { const x = $.hash(i * 3.1) * W, y = ((($.hash(i * 7.7) + t * (0.02 + 0.03 * $.hash(i * 1.3))) % 1) + 1) % 1 * H; frost += "M" + $.fx(x + Math.sin(t + i) * 10 * k) + " " + $.fx(y) + "h0.01"; }
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.rect(0, 0, W, H, { fill: $.gradient([[0, "#061224"], [1, "#0B2A4A"]], { angle: 180 }) }), $.rect(0, 0, W, H, { fill: $.gradient([[0, "#BFE6FF", 0.34], [0.6, "#7FC4F5", 0.06], [1, "#7FC4F5", 0]], { radial: true, cy: 0.56, r: 0.6 }) }), $.path(frost, { stroke: "#E6F6FF", sw: 3 * k, op: 0.5 }));
  const a = $.case(String(p.first || "")), b = $.case(String(p.second || "")), brk = tin + (D - tin) * 0.36, back = brk + 1.5, second = t >= brk + 0.75, str = second ? b : a, cy = H / 2;
  const fov = 30, f = focalFor($, fov), yaw = Math.sin(((t - tin) / Math.max(1, D - tin)) * Math.PI * 2 - 0.6) * Number(p.swing);
  const S = scene3d($, { camera: { fov: fov, distance: f * 1.12, yaw: yaw, pitch: -7, y: cy }, light: { ambient: 0.5, spec: 0.7, shine: 26 } });
  const size = Math.min(fit3d(S, a, { face: face }, A.w * 0.82, Math.min(A.h * 0.3, 300 * k)), fit3d(S, b || a, { face: face }, A.w * 0.82, Math.min(A.h * 0.3, 300 * k)));
  // Apart: how far each letter has been thrown, 0 together … 1 gone. It goes out, the words change, it comes back.
  const out = second ? 1 - $.E.out3($.seg(t, brk + 0.75, back)) : $.E.in2($.seg(t, brk, brk + 0.75)), rise = $.E.out3($.seg(t, tin, tin + 1.0));
  const mesh = S.text(str, { face: face, size: size, depth: size * Number(p.depth), color: "#EAF7FF", side: "#7FC8F2", back: "#3D8FC4", each: function (i, n) {
    const h = function (q) { return $.hash(i * 5.3 + q * 2.9 + (second ? 11 : 0)); }, e = out;
    return { rotate: [(h(1) - 0.5) * 520 * e, (h(2) - 0.5) * 620 * e, (h(3) - 0.5) * 300 * e], offset: [(h(4) - 0.5) * size * 5 * e, (h(5) - 0.6) * size * 3.4 * e + (1 - rise) * size * 0.5, (h(6) - 0.5) * size * 5 * e], scale: 1 - 0.35 * e };
  } });
  S.add(mesh, { position: [0, 0, 0] });
  return s + M.part("title", { at: tin, in: "fade", dur: 0.6, out: "fade", vary: false, box: { x: A.x, y: cy - size, w: A.w, h: size * 2 } }, S.render());
}
