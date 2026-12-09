function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const k = $.k * (A.tall ? 1.25 : 1.2);
  const tin = landOn($, p.name, $.beat("in", 0.15));
  const right = p.side === "right", side = right ? "right" : "left";
  const name = String(p.name || "").toUpperCase(), role = String(p.role || "").toUpperCase();
  const on = $.on(c.accent), edge = $.mix(c.accent, "#000000", 0.32);
  const maxW = A.w * (A.tall ? 0.92 : 0.54);
  const padX = 36 * k, padY = 28 * k, edgeW = 16 * k;
  const nf = fitFont($, name, "display", 72 * k, maxW - padX * 2 - edgeW, { ls: -0.02 });
  const rf = fitFont($, role, "mono", 25 * k, maxW - padX * 2 - edgeW, { ls: 0.12, weight: 700 });
  const rw = role ? $.measure(role, rf) + rf.size * 0.12 * role.length : 0, gap = role ? 18 * k : 0;
  const w = edgeW + padX * 2 + Math.max($.measure(name, nf), rw);
  const h = padY * 2 + capSize($, nf) + (role ? gap + capSize($, rf) : 0);
  const y = (A.tall ? H * 0.65 : A.square ? H * 0.73 : H * 0.77) - h / 2;
  const x = right ? W - A.x - w : A.x;
  const ex = right ? x : x + w - edgeW;
  const tx = right ? x + w - padX : x + padX, anchor = right ? "end" : "start";
  const leave = { out: "slide", outFrom: side, distance: 90, outDur: 0.3 };
  const ys = role ? stackY($, [nf, rf], gap, y + h / 2) : [midY($, nf, y + h / 2)];
  let s = M.part("block", Object.assign({ at: tin, in: "slide", from: side, distance: 420, dur: 0.6, ease: "back", box: { x: x, y: y, w: w, h: h } }, leave),
    $.rect(x, y, w, h, { fill: c.accent, shadow: "lg" }), M.part("edge", { "in": "none", out: "none", vary: false, box: { x: ex, y: y, w: edgeW, h: h } }, $.rect(ex, y, edgeW, h, { fill: edge })));
  s += M.text("name", Object.assign({ at: tin + 0.24, in: "slide", from: side, distance: 60, dur: 0.45, ease: "expo" }, leave, nf, { x: tx, y: ys[0], anchor: anchor, fill: on }), name);
  if (role) s += M.text("role", Object.assign({ at: tin + 0.38, in: "fade", dur: 0.4 }, leave, rf, { x: tx, y: ys[1], anchor: anchor, fill: on, op: 0.86 }), role);
  return s;
}
