function frame(t, $) {
  const p = $.data, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t), v = videoColors($);
  const k = $.k * (A.tall ? 1.3 : 1.24);
  const tin = landOn($, p.name, $.beat("in", 0.15));
  const right = p.side === "right", side = right ? "right" : "left", anchor = right ? "end" : "start";
  const name = $.case(p.name), role = String(p.role || "");
  const maxW = A.w * (A.tall ? 0.92 : 0.56);
  const nf = fitFont($, name, "display", 76 * k, maxW, { ls: -0.02 });
  const rf = fitFont($, role, "text", 32 * k, maxW, { weight: 500 });
  const nw = $.measure(name, nf), ruleH = 7 * k, g1 = 20 * k, g2 = 18 * k;
  const total = capSize($, nf) + g1 + ruleH + (role ? g2 + capSize($, rf) : 0);
  const y = (A.tall ? H * 0.66 : A.square ? H * 0.74 : H * 0.78) - total / 2;
  const x = right ? W - A.x : A.x;
  const rx = right ? x - nw : x, ry = y + capSize($, nf) + g1;
  const leave = { out: "fade", outDur: 0.3 };
  let s = M.part("scrim", { at: tin - 0.1, in: "fade", dur: 0.45, out: "fade", vary: false }, $.scrim(0, y - 240 * k, W, H - y + 240 * k, { to: "bottom", a: 0.5 }));
  s += $.g({ extra: videoShadow($, nf.size) }, M.text("name", Object.assign({ at: tin, in: "rise", distance: 34, dur: 0.55, split: "words", stagger: 0.06 }, leave, nf, { x: x, y: capTopY($, nf, y), anchor: anchor, fill: v.text }), name));
  s += $.g({ extra: videoShadow($, 20 * k) }, M.part("rule", Object.assign({ at: tin + 0.3, in: "grow-x", origin: side, dur: 0.55, ease: "expo", box: { x: rx, y: ry, w: nw, h: ruleH } }, leave), $.rect(rx, ry, nw, ruleH, { r: ruleH / 2, fill: v.accent })));
  if (role) s += $.g({ extra: videoShadow($, rf.size) }, M.text("role", Object.assign({ at: tin + 0.55, in: "fade", dur: 0.45 }, leave, rf, { x: x, y: capTopY($, rf, ry + ruleH + g2), anchor: anchor, fill: v.text }), role));
  return s;
}
