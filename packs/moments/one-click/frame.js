// One click: a pointer presses the button, the button's colour floods the frame, the result is written on it.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tClick = $.beat("click", 1.7);
  const kick = String(p.kicker || "").trim(), label = String(p.button || "");
  const bs = (A.tall ? 62 : 66) * k, sz = $.button.size(label, { size: bs, icon: p.icon || "sparkle" });
  const kf = Object.assign({}, $.font("text"), { size: (A.tall ? 50 : 54) * k, weight: 500 });
  const kH = kick ? kf.size + 46 * k : 0;
  const by = H / 2 - (kH + sz.h) / 2 + kH, bcx = W / 2, bcy = by + sz.h / 2;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.5], depth: "rings" }));
  // Once the flood has covered them, the line and the button are no longer drawn.
  const covered = t > tClick + 0.85;
  if (kick && !covered) s += M.text("kicker", Object.assign({ at: tin, in: "rise", distance: 18, dur: 0.5 }, kf, { x: W / 2, y: by - kH, anchor: "middle", fill: c.mute }), kick);
  if (!covered) s += M.part("button", { at: tin + 0.2, in: "pop", box: { x: bcx - sz.w / 2, y: by, w: sz.w, h: sz.h } }, $.button(t, label, bcx, by, { size: bs, fill: c.accent, icon: p.icon || "sparkle", pressAt: tClick, anchor: "middle" }));
  const pos = glideTo($, t, tClick - 0.85, tClick - 0.04, [W * 0.82, H * 0.94], [bcx + sz.w * 0.18, bcy + 10 * k]);
  // The flood: the button's own colour opens from it until it is the ground.
  const fl = ease01($, t, tClick + 0.06, tClick + 0.8, "inOut");
  const ink = $.on(c.accent);
  if (fl > 0) {
    const R = Math.hypot(W, H) * 0.62 * fl + sz.h * 0.4;
    s += $.circle(bcx, bcy, R, { fill: c.accent });
    // The new ground is lit too: a soft light where the button was, and rings opening with the flood.
    s += $.circle(bcx, bcy, R, { fill: $.gradient([[0, "#FFFFFF", 0.08], [0.5, "#FFFFFF", 0], [1, "#000000", 0.24]], { radial: true }) });
    for (let i = 1; i <= 5; i++) s += $.circle(bcx, bcy, R * 0.17 * i, { stroke: $.rgba(ink, 0.1 * (1 - i / 7)), sw: 1.5 * k, fill: "none" });
  }
  s += M.part("cursor", { at: tClick - 0.9, in: "fade", dur: 0.2, out: "fade", outAt: tClick + 0.45 }, pointerAt($, t, pos, tClick));
  // The result, in the colour that reads on the flood.
  const lay = setHeadline($, p.result, { x: W / 2, size: (A.tall ? 128 : 150) * k, maxW: A.w * 0.96, lines: A.wide ? 2 : 3, fill: ink, accent: ink });
  const ly = H / 2 - lay.h / 2;
  lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += ly; }); });
  s += drawHeadline($, M, "result", lay, tClick + 0.5, { stagger: 0.09 });
  return s;
}

function sound($) {
  const tClick = $.beat("click", 1.7);
  return { cues: [{ at: $.beat("in", 0.1) + 0.2, kind: "pop" }, { at: tClick, kind: "click" }, { at: tClick + 0.06, kind: "whoosh", dur: 0.7, level: 1.1 }, { at: tClick + 0.12, kind: "sub", level: 0.8 }, { at: tClick + 0.55, kind: "ding", note: "A5", level: 0.5 }], auto: false };
}
