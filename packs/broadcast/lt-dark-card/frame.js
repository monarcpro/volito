function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const k = $.k * (A.tall ? 1.3 : 1.24);
  const tin = landOn($, p.name, $.beat("in", 0.15));
  const right = p.side === "right", side = right ? "right" : "left";
  const name = $.case(p.name), role = String(p.role || "");
  const ground = "#14171C", ink = "#F4F6F8";
  const accent = readable($, c.accent, ground, 3);
  const maxW = A.w * (A.tall ? 0.9 : 0.5);
  const padX = 38 * k, padY = 28 * k;
  const nf = fitFont($, name, "display", 58 * k, maxW - padX * 2, { ls: -0.015 });
  const rf = fitFont($, role, "text", 30 * k, maxW - padX * 2, { weight: 500 });
  const nw = $.measure(name, nf), ruleH = 6 * k, g1 = 16 * k, g2 = role ? 16 * k : 0;
  const w = padX * 2 + Math.max(nw, role ? $.measure(role, rf) : 0);
  const h = padY * 2 + capSize($, nf) + g1 + ruleH + (role ? g2 + capSize($, rf) : 0);
  const y = (A.tall ? H * 0.64 : A.square ? H * 0.72 : H * 0.76) - h / 2;
  const x = right ? W - A.x - w : A.x;
  const tx = right ? x + w - padX : x + padX, anchor = right ? "end" : "start";
  const ny = capTopY($, nf, y + padY), ry = y + padY + capSize($, nf) + g1;
  const leave = { out: "slide", outFrom: "down", distance: 30, outDur: 0.35 };
  let s = M.part("card", Object.assign({ at: tin, in: "slide", from: "down", distance: 60, dur: 0.55, ease: "expo", box: { x: x, y: y, w: w, h: h } }, leave), $.rect(x, y, w, h, { r: 14 * k, fill: ground, stroke: "rgba(255,255,255,0.1)", sw: 1.5 * k, shadow: "lg" }));
  s += M.text("name", Object.assign({ at: tin + 0.2, in: "rise", distance: 20, dur: 0.45 }, leave, nf, { x: tx, y: ny, anchor: anchor, fill: ink }), name);
  const rx = right ? tx - nw : tx;
  s += M.part("rule", Object.assign({ at: tin + 0.42, in: "grow-x", origin: side, dur: 0.5, ease: "expo", box: { x: rx, y: ry, w: nw, h: ruleH } }, leave), $.rect(rx, ry, nw, ruleH, { r: ruleH / 2, fill: accent }));
  if (role) s += M.text("role", Object.assign({ at: tin + 0.6, in: "fade", dur: 0.4 }, leave, rf, { x: tx, y: capTopY($, rf, ry + ruleH + g2), anchor: anchor, fill: "rgba(244,246,248,0.74)" }), role);
  return s;
}
