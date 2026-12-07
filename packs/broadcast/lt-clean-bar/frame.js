function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const k = $.k * (A.tall ? 1.3 : 1.24);
  const tin = landOn($, p.name, $.beat("in", 0.15));
  const right = p.side === "right", side = right ? "right" : "left";
  const name = $.case(p.name), role = String(p.role || "");
  const maxW = A.w * (A.tall ? 0.9 : 0.5);
  const tab = 10 * k, padX = 34 * k, padY = 24 * k;
  const nf = fitFont($, name, "display", 56 * k, maxW - tab - padX * 2, { ls: -0.015 });
  const rf = fitFont($, role, "text", 30 * k, maxW - tab - padX * 2, { weight: 500 });
  const gap = role ? 20 * k : 0;
  const w = tab + padX * 2 + Math.max($.measure(name, nf), role ? $.measure(role, rf) : 0);
  const h = padY * 2 + capSize($, nf) + (role ? gap + capSize($, rf) * 1.5 : 0);
  const y = (A.tall ? H * 0.64 : A.square ? H * 0.72 : H * 0.76) - h / 2;
  const x = right ? W - A.x - w : A.x;
  const leave = { out: "wipe", outFrom: side, outDur: 0.35 };
  const tx = right ? x + w - tab - padX : x + tab + padX, anchor = right ? "end" : "start";
  const ys = role ? stackY($, [nf, rf], gap, y + h / 2) : [midY($, nf, y + h / 2)];
  let s = M.part("card", Object.assign({ at: tin, in: "wipe", from: side, dur: 0.5, ease: "expo", box: { x: x, y: y, w: w, h: h } }, leave), $.rect(x, y, w, h, { r: 6 * k, fill: c.surface, shadow: "md" }));
  s += M.part("tab", Object.assign({ at: tin - 0.05, in: "grow-y", origin: "center", dur: 0.35, ease: "expo", box: { x: right ? x + w - tab : x, y: y, w: tab, h: h } }, leave), $.rect(right ? x + w - tab : x, y, tab, h, { r: 3 * k, fill: c.accent }));
  s += $.clip(x, y, w, h, 0,
    M.text("name", Object.assign({ at: tin + 0.22, in: "rise", distance: 26, dur: 0.5 }, leave, nf, { x: tx, y: ys[0], anchor: anchor, fill: c.fg }), name) +
    (role ? M.text("role", Object.assign({ at: tin + 0.36, in: "rise", distance: 18, dur: 0.45 }, leave, rf, { x: tx, y: ys[1], anchor: anchor, fill: c.mute }), role) : ""));
  return s;
}
