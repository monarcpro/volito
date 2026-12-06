// The ask: a last line, one button, a pointer that presses it, and the address under it.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tPress = $.beat("press", 2.4);
  const label = String(p.button || ""), done = String(p.done || "").trim() || label, url = String(p.url || "").trim();
  const lay = setHeadline($, p.headline, { x: W / 2, size: (A.tall ? 124 : A.square ? 112 : 136) * k, maxW: A.w * 0.98, lines: A.wide ? 2 : 4 });
  const bs = (A.tall ? 60 : 62) * k, icon = p.icon || "arrowRight";
  // The button keeps the width of its wider state, so nothing jumps when it is pressed.
  const a = $.button.size(label, { size: bs, icon: icon }), b = $.button.size(done, { size: bs, icon: "check" }), bh = a.h;
  const uf = Object.assign({}, $.font("mono"), { size: (A.tall ? 44 : 42) * k });
  const total = lay.h + 76 * k + bh + (url ? 46 * k + uf.size : 0), top = H / 2 - total / 2;
  const by = top + lay.h + 76 * k, bcy = by + bh / 2;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, bcy / H], depth: "arcs", strength: 0.95 + 0.35 * $.bump(t, tPress, 0.1, 0.9) }));
  lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += top; }); });
  s += drawHeadline($, M, "headline", lay, tin, { stagger: 0.07 });
  const tBtn = headlineEnd(lay, tin, 0.07) - 0.25;
  s += M.part("button", { at: tBtn, in: "pop", box: { x: W / 2 - Math.max(a.w, b.w) / 2, y: by, w: Math.max(a.w, b.w), h: bh } }, $.button(t, label, W / 2, by, { size: bs, fill: c.accent, icon: icon, pressAt: tPress, done: done, doneFill: c.green, anchor: "middle" }));
  if (url) s += M.text("url", Object.assign({ at: tBtn + 0.25, in: "fade", dur: 0.4 }, uf, { x: W / 2, y: by + bh + 46 * k, anchor: "middle", fill: c.mute }), url);
  const pos = glideTo($, t, tPress - 0.85, tPress - 0.04, [W * 0.8, H * 0.95], [W / 2 + a.w * 0.2, bcy + 10 * k]);
  s += M.part("cursor", { at: tPress - 0.9, in: "fade", dur: 0.2, out: "fade", outAt: tPress + 0.8 }, pointerAt($, t, pos, tPress));
  return s;
}
