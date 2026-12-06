// The product at work in its window: one press, the figures count, the chart draws, a note says it is done.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tClick = $.beat("click", 1.6), tDone = Math.max(tClick + 0.8, $.beat("done", 3));
  const ww = Math.min(A.w, A.wide ? 1640 * k : A.w), wh = Math.min(A.h, ww * (A.wide ? 0.56 : A.tall ? 1.25 : 0.9));
  const wx = W / 2 - ww / 2, wy = H / 2 - wh / 2;
  const win = windowUI($, wx, wy, ww, wh, { url: p.url });
  const shot = !!($.media && $.media.screenshot);
  let screen, target;
  if (shot) {
    screen = $.image("screenshot", win.body.x, win.body.y, win.body.w, win.body.h, { fit: "cover" });
    target = [win.body.x + win.body.w * $.clamp(Number(p.clickX) / 100), win.body.y + win.body.h * $.clamp(Number(p.clickY) / 100)];
  } else {
    const d = dashboard($, t, win.body, { title: p.title, metrics: p.metrics, button: p.button, pressAt: tClick, from: tClick + 0.1 });
    screen = d.m;
    target = [d.button.x + d.button.w * 0.6, d.button.y + d.button.h * 0.62];
  }
  // The note: a small card with a tick, a line and a second line.
  const nf = Object.assign({}, $.font("text"), { size: Math.max(30 * k, wh * 0.042), weight: 700 }), df = Object.assign({}, $.font("text"), { size: nf.size * 0.78, weight: 500 });
  const detail = String(p.resultDetail || "").trim(), result = String(p.result || "");
  const r = nf.size * 0.72, nw = Math.max($.measure(result, nf), detail ? $.measure(detail, df) : 0) + r * 2 + nf.size * 2.4, nh = nf.size * (detail ? 3.5 : 2.6);
  // It sits in the window's bottom-right corner, over the empty part of the chart, so it hides no figure.
  const nx = wx + ww - nw - nf.size * 1.3, ny = wy + wh - nh - nf.size * 1.3, slide = ease01($, t, tDone, tDone + 0.55, "expo");
  let note = $.rect(nx, ny, nw, nh, { r: Math.min(nh * 0.3, 26 * k), fill: c.surface, stroke: $.rgba(c.accent, 0.5), sw: 2 * k, shadow: "lg" });
  note += tickBadge($, t, tDone + 0.25, nx + nf.size * 0.9 + r, ny + nh / 2, r, c.green);
  const tx = nx + nf.size * 1.5 + r * 2;
  if (detail) { const ys = stackY($, [nf, df], nf.size * 0.42, ny + nh / 2); note += $.text(result, Object.assign({}, nf, { x: tx, y: ys[0], fill: c.fg })) + $.text(detail, Object.assign({}, df, { x: tx, y: ys[1], fill: c.mute })); }
  else note += textMid($, result, Object.assign({}, nf, { x: tx, cy: ny + nh / 2, fill: c.fg }));
  $.enter(t, tDone, { dx: 120 });
  let scene = M.part("window", { at: tin, in: "rise", distance: 50, dur: 0.7, ease: "expo", box: { x: wx, y: wy, w: ww, h: wh } }, win.m + $.clip(win.body.x, win.body.y, win.body.w, win.body.h, 0, screen));
  if (slide > 0) scene += M.part("note", { in: "none", out: "none" }, $.g({ op: Math.min(1, slide * 1.5), transform: $.tf({ x: (1 - slide) * 140 * k }) }, note));
  const pos = glideTo($, t, tClick - 0.9, tClick - 0.04, [wx + ww * 0.3, wy + wh * 0.92], target, -0.14);
  scene += M.part("cursor", { at: tClick - 0.95, in: "fade", dur: 0.2, out: "fade", outAt: tDone - 0.1 }, pointerAt($, t, pos, tClick));
  // The camera leans toward the note once it is in.
  const z = 1 + 0.07 * ease01($, t, tDone + 0.1, tDone + 1.5);
  return M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.25], depth: "grid" })) + camera($, z, nx + nw / 2, ny + nh / 2, 0, 0, scene);
}
