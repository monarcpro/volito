// Close on one figure of the product's screen; the camera pulls back to the whole window and a line names it.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0), tPull = $.beat("pull", 0.9), pd = 1.6;
  const line = String(p.line || "").trim();
  const lay = line ? setHeadline($, line, { x: W / 2, size: (A.tall ? 92 : 84) * k, maxW: A.w * 0.96, lines: A.wide ? 1 : 2 }) : null;
  const headH = lay ? lay.h + 56 * k : 0;
  // The window: as large as the safe area leaves under the line, at a screen's proportions.
  const ww = Math.min(A.w, A.wide ? 1560 * k : A.w), wh = Math.min(A.h - headH, ww * (A.wide ? 0.56 : A.tall ? 1.1 : 0.82));
  const wx = W / 2 - ww / 2, top = H / 2 - (headH + wh) / 2, wy = top + headH;
  const win = windowUI($, wx, wy, ww, wh, { url: p.url });
  let screen, fx, fy;
  if ($.media && $.media.screenshot) {
    screen = $.image("screenshot", win.body.x, win.body.y, win.body.w, win.body.h, { fit: "cover" });
    fx = win.body.x + (win.body.w * $.clamp(Number(p.focusX) / 100)); fy = win.body.y + (win.body.h * $.clamp(Number(p.focusY) / 100));
  } else {
    const d = dashboard($, t, win.body, { title: p.title, metrics: p.metrics, from: tin + 0.15 });
    screen = d.m;
    const f0 = d.figures[0];
    fx = f0.x + f0.w * 0.42; fy = f0.y + f0.h * 0.5;
  }
  // The camera: on the figure at first (it sits in the middle of the frame), then back until the window is where it belongs.
  const q = ease01($, t, tPull, tPull + pd, "inOut"), z = $.lerp(A.wide ? 2.7 : 2.3, 1, q);
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.3], depth: "grid" }));
  s += camera($, z, fx, fy, (W / 2 - fx) * (1 - q), (H / 2 - fy) * (1 - q), M.part("window", { in: "none", out: "none" }, win.m + $.clip(win.body.x, win.body.y, win.body.w, win.body.h, 0, screen)));
  $.enter(t, tPull, { dy: 80 });
  if (lay) {
    lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += top; }); });
    s += drawHeadline($, M, "line", lay, tPull + pd * 0.62, { stagger: 0.08 });
  }
  return s;
}
