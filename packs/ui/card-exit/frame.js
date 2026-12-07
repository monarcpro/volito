function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), A = safeArea($);
  var tin = $.beat("in", 0.15), tX = Math.max(tin + 0.4, $.beat("exit", p.exitAt)), u = unit($, 0.05);
  var w = Math.min(A.w * 0.86, u * 10), h = u * 4.4, x = W / 2 - w / 2, y = H / 2 - h / 2, pad = u * 0.85;
  var tf = { size: u * 0.86, weight: 750 }, bf = { size: u * 0.52, weight: 500 };
  var m = $.rect(x, y, w, h, { r: Math.min(u * 0.8, Math.max(12 * k, $.style.radius)), fill: c.surface, stroke: c.line, sw: 1.5 * k, shadow: "lg" });
  m += $.circle(x + pad + u * 0.6, y + h / 2, u * 0.6, { fill: $.rgba(c.red, 0.16) }) + $.icon("x", x + pad + u * 0.6 - u * 0.3, y + h / 2 - u * 0.3, u * 0.6, { color: c.red, sw: 2.6 });
  var ys = stackY($, [tf, bf], u * 0.3, y + h / 2);
  m += $.text(String(p.title || ""), Object.assign({}, tf, { x: x + pad + u * 1.6, y: ys[0], fill: c.fg })) + $.text($.wrap(String(p.body || ""), w - pad * 2 - u * 1.6, bf)[0] || "", Object.assign({}, bf, { x: x + pad + u * 1.6, y: ys[1], fill: c.mute }));
  // After the release the card is a body: a first velocity, gravity, a spin. No easing, no fade.
  var d = Math.max(0, t - tX), dx = 0, dy = 0, rot = 0, pre = $.bump(t, tX - 0.12, 0.1, 0.1);
  if (p.mode === "toss") { dx = (W * 1.1) * d * 1.5 - pre * 26 * k; dy = -H * 0.5 * d + H * 2.6 * d * d; rot = 240 * d; }
  else if (p.mode === "drop") { dy = H * 3.2 * d * d - pre * 20 * k; rot = 34 * d * d * 3; dx = 30 * k * d; }
  else { dx = -(W * 0.5) * d - W * 5 * d * d + pre * 30 * k; rot = -4 * Math.min(1, d * 6); }
  if (t >= tX) $.enter(t, tX, { dx: W * 0.6 });
  if (d > 1.2) return "";
  return M.part("card", { at: tin, "in": "rise", distance: 34, dur: 0.5, out: "none", box: { x: x, y: y, w: w, h: h } }, '<g transform="translate(' + n2(dx) + " " + n2(dy) + ") rotate(" + n2(rot) + " " + n2(W / 2) + " " + n2(H / 2) + ')">' + m + "</g>");
}
