function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.1), D = $.dur, face = $.font("display");
  let s = M.part("ground", { in: "none", out: "none", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H }, glow: false, grid: false }), $.rect(0, 0, W, H, { fill: $.gradient([[0, c.accent, 0.26], [0.6, c.accent, 0.04], [1, c.accent, 0]], { radial: true, cy: 0.42, r: 0.62 }) }), $.rect(0, H * 0.62, W, H * 0.38, { fill: $.gradient([[0, "#000000", 0], [1, "#000000", 0.22]], { angle: 180 }) }));
  const title = $.case(String(p.title || "")), tf = title ? fitFont($, title, "display", 84 * k, A.w * 0.9, { ls: -0.03 }) : null, top = A.y + (tf ? tf.size * 1.4 : 0), cy = top + (A.y + A.h - top) * 0.5;
  if (tf) s += M.text("title", Object.assign({ at: tin + 0.2, in: "rise", distance: 24, dur: 0.6, out: "none" }, tf, { x: W / 2, y: A.y, anchor: "middle", fill: c.fg }), title);
  // A whole number of turns over the clip: the last frame is the first.
  const turn = (t / D) * 360 * Math.round(p.turns), u = Math.min(A.w * 0.3, (A.y + A.h - top) * 0.36), fov = 28, f = focalFor($, fov);
  const S = scene3d($, { camera: { fov: fov, distance: f * 1.04, pitch: -Number(p.tilt), y: cy }, light: { ambient: 0.42, spec: 0.5, shine: 22 } });
  S.add(S.disc(u * 1.25, u * 0.22, { color: $.mix(c.bg, c.fg, 0.16), side: $.mix(c.bg, c.fg, 0.3) }), { position: [0, u * 1.05, 0], rotate: [90, 0, 0] });
  const spin = { position: [0, 0, 0], rotate: [0, turn, 0] };
  if (p.product === "can") {
    // A can: a body in the accent between two bands, a lid on top.
    [[0.9, 0.16, $.mix(c.accent, "#000000", 0.35)], [0.42, 0.78, c.accent], [-0.34, 0.78, c.accent2], [-0.82, 0.18, $.mix(c.fg, c.bg, 0.25)]].forEach(function (b) { S.add(S.disc(u * (b[2] === c.accent || b[2] === c.accent2 ? 0.6 : 0.57), u * b[1], { color: b[2], side: b[2] }), { position: [0, u * b[0], 0], rotate: [90, 0, 0], parent: spin }); });
  } else {
    S.add(S.box(u * 1.15, u * 1.7, u * 0.72, { color: c.accent, side: $.mix(c.accent, "#000000", 0.3), radius: u * 0.05 }), { position: [0, u * 0.08, 0], parent: spin });
    const nm = $.case(String(p.name || "")), size = Math.min(u * 0.34, fit3d(S, nm, { face: face }, u * 0.95, u * 0.34));
    if (nm) { S.add(S.text(nm, { face: face, size: size, depth: size * 0.12, color: $.on(c.accent), side: $.on(c.accent) }), { position: [0, -u * 0.2, -u * 0.37], parent: spin }); S.add(S.card(u * 0.7, u * 0.07, { depth: u * 0.02, color: c.accent2, radius: u * 0.02 }), { position: [0, u * 0.24, -u * 0.37], parent: spin }); }
  }
  return s + M.part("product", { at: tin, in: "fade", dur: 0.6, out: "none", vary: false, box: { x: W / 2 - u * 1.5, y: cy - u * 1.3, w: u * 3, h: u * 2.6 } }, S.render());
}
