function frame(t, $) {
  const p = $.data, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t), v = videoColors($);
  const k = $.k * (A.tall ? 1.3 : 1.24);
  const tin = landOn($, p.name, $.beat("in", 0.15));
  const right = p.side === "right", side = right ? "right" : "left", anchor = right ? "end" : "start";
  const name = $.case(p.name), role = String(p.role || "").toUpperCase();
  const barW = 9 * k, gapX = 26 * k;
  const maxW = A.w * (A.tall ? 0.9 : 0.56) - barW - gapX;
  const nf = fitFont($, name, "display", 72 * k, maxW, { ls: -0.02 });
  const rf = fitFont($, role, "mono", 26 * k, maxW, { ls: 0.14, weight: 700 });
  const gap = role ? 22 * k : 0;
  const hText = capSize($, nf) + (role ? gap + capSize($, rf) : 0), h = hText + 28 * k;
  const y = (A.tall ? H * 0.66 : A.square ? H * 0.74 : H * 0.78) - h / 2;
  const bx = right ? W - A.x - barW : A.x;
  const tx = right ? bx - gapX : bx + barW + gapX;
  const ys = role ? stackY($, [nf, rf], gap, y + h / 2) : [midY($, nf, y + h / 2)];
  const leave = { out: "fade", outDur: 0.3 };
  const tw = Math.max($.measure(name, nf), role ? $.measure(role, rf) + rf.size * 0.14 * role.length : 0) + 20 * k;
  let s = M.part("scrim", { at: tin - 0.1, in: "fade", dur: 0.45, out: "fade", vary: false }, $.scrim(0, y - 240 * k, W, H - y + 240 * k, { to: "bottom", a: 0.5 }));
  s += $.g({ extra: videoShadow($, 24 * k) }, M.part("bar", Object.assign({ at: tin, in: "grow-y", origin: "center", dur: 0.5, ease: "expo", box: { x: bx, y: y, w: barW, h: h } }, leave), $.rect(bx, y, barW, h, { r: barW / 2, fill: v.accent })));
  // The words slide out from behind the bar: clipped at its inner edge.
  const cx = right ? tx - tw : tx - 6 * k;
  s += $.clip(cx, y - 30 * k, tw + 6 * k, h + 60 * k, 0,
    $.g({ extra: videoShadow($, nf.size) }, M.text("name", Object.assign({ at: tin + 0.2, in: "slide", from: side, distance: 70, dur: 0.5, ease: "expo" }, leave, nf, { x: tx, y: ys[0], anchor: anchor, fill: v.text }), name)) +
    (role ? $.g({ extra: videoShadow($, rf.size) }, M.text("role", Object.assign({ at: tin + 0.34, in: "slide", from: side, distance: 50, dur: 0.5, ease: "expo" }, leave, rf, { x: tx, y: ys[1], anchor: anchor, fill: v.text }), role)) : ""));
  return s;
}
