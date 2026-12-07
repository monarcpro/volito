function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15), P = Math.PI;
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const ar = A.tall ? 0.82 : A.square ? 1.12 : 1.5, capH = p.caption ? 150 * k : 0;
  const ph = Math.min(A.h - capH - 90 * k, (A.w * 0.8) / ar), pw = ph * ar, x = (W - pw) / 2, y = A.y + 50 * k + (A.h - capH - 90 * k - ph) / 2, cx = W / 2, cy = y + ph / 2, fx = $.fx;
  // The picture, or a little scene standing in for it.
  let pic;
  if ($.media && $.media.image) pic = $.image("image", x, y, pw, ph, { r: 6 * k, fit: "cover" });
  else {
    pic = $.rect(x, y, pw, ph, { r: 6 * k, fill: $.mix(c.bg, c.accent2, 0.32) }) + $.circle(x + pw * 0.74, y + ph * 0.3, ph * 0.12, { fill: $.mix(c.bg, c.accent2, 0.85) });
    pic += $.clip(x, y, pw, ph, 6 * k, '<path d="M' + fx(x) + " " + fx(y + ph * 0.8) + "Q" + fx(x + pw * 0.28) + " " + fx(y + ph * 0.4) + " " + fx(x + pw * 0.56) + " " + fx(y + ph * 0.72) + "T" + fx(x + pw) + " " + fx(y + ph * 0.58) + "V" + fx(y + ph) + "H" + fx(x) + 'Z" fill="' + $.mix(c.bg, c.accent, 0.4) + '"/>');
    pic += $.ink(t, null, $.hand.hatch(x + pw * 0.06, y + ph * 0.82, pw * 0.46, ph * 0.12, { gap: 22 * k }), { color: $.rgba(c.fg, 0.28), sw: 3 * k });
  }
  const m = 20 * k, at = tin + 0.35, boil = Math.floor(t * 8 + 1e-6) * 5.3;
  const border = $.ink(t, at, $.hand.rect(x - m, y - m, pw + 2 * m, ph + 2 * m, { rough: 3.6 * k, boil: t, seed: 3 }), { color: c.fg, sw: 6 * k, dur: 0.9, pen: "pencil" }) +
    $.ink(t, at + 0.75, $.hand.rect(x - m - 8 * k, y - m + 6 * k, pw + 2 * m + 14 * k, ph + 2 * m - 8 * k, { rough: 4.4 * k, boil: t, seed: 11 }), { color: c.fg, sw: 3 * k, dur: 0.7, op: 0.7 });
  let doodles = "";
  if (p.doodles) {
    const j = function (q) { return ($.hash(boil + q) - 0.5) * 3 * k; }, da = at + 1.5;
    const star = [], curl = [];
    for (let i = 0; i <= 5; i++) { const a = -P / 2 + (i * P * 4) / 5; star.push([x - m - 34 * k + Math.cos(a) * 30 * k + j(i), y - m - 30 * k + Math.sin(a) * 30 * k + j(i + 9)]); }
    for (let i = 0; i <= 26; i++) { const a = i * 0.5, r = (4 + i * 1.35) * k; curl.push([x + pw + m + 36 * k + Math.cos(a) * r + j(i + 20), y + ph + m + 26 * k + Math.sin(a) * r + j(i + 50)]); }
    doodles += $.ink(t, da, star, { color: c.accent, sw: 5 * k, dur: 0.45 }) + $.ink(t, da + 0.6, curl, { color: c.accent, sw: 4 * k, dur: 0.5 });
    // Three sparks off the top right corner.
    [-70, -40, -10].forEach(function (deg, i) {
      const a = (deg * P) / 180, ox = x + pw + m + 8 * k, oy = y - m - 8 * k;
      doodles += $.ink(t, da + 0.3 + i * 0.1, $.hand.line(ox + Math.cos(a) * 16 * k, oy + Math.sin(a) * 16 * k, ox + Math.cos(a) * 52 * k, oy + Math.sin(a) * 52 * k, { boil: t, seed: i }), { color: c.fg, sw: 4.5 * k, dur: 0.18 });
    });
  }
  let cap = "";
  if (p.caption) {
    const cf = fitFace($, String(p.caption), penFace(72 * k), pw * 1.05), ca = at + 2.1, ty = y + ph + m + 42 * k, cw = $.measure(String(p.caption), cf);
    cap = $.write(t, ca, String(p.caption), Object.assign({}, cf, { x: cx, y: ty, anchor: "middle", fill: c.fg, cps: 20, pen: "pencil" }));
    cap += $.ink(t, ca + String(p.caption).length / 20 + 0.2, $.hand.arrow(cx - cw / 2 - 30 * k, ty + cf.size * 0.5, x - m - 4 * k + pw * 0.08, y + ph + m + 14 * k, { bend: -0.3, head: 22 * k, seed: 4 }), { color: c.accent, sw: 4.5 * k, dur: 0.4 });
  }
  return s + '<g transform="rotate(' + fx(Number(p.tilt)) + " " + fx(cx) + " " + fx(cy) + ')">' +
    M.part("picture", { at: tin, in: "pop", dur: 0.6, out: "fade", box: { x: x, y: y, w: pw, h: ph } }, pic) +
    M.part("border", { at: at, in: "none", out: "fade" }, border) + M.part("doodles", { at: at + 1.5, in: "none", out: "fade" }, doodles) + M.part("caption", { at: at + 2.1, in: "none", out: "fade" }, cap) + "</g>";
}
