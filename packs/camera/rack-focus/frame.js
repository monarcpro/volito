function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), e = $.E.inOut3($.seg(t, p.pullAt, p.pullAt + p.length)), blades = Math.round(p.blades);
  var s = M.part("stage", { "in": "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: "#07080C" }) + $.glow(t, W * 0.5, H * 0.55, { r: Math.max(W, H) * 0.6, color: c.accent, a: 0.14 }));
  // Lights at two depths: each is a disc whose size is how far it is from the plane in focus.
  var cols = [c.accent, c.accent2, "#FFD9A0", "#FFFFFF", "#FF8FB1"], lights = "";
  var poly = function (cx, cy, r, rot) { var d = ""; for (var i = 0; i < blades; i++) { var a = rot + (i / blades) * Math.PI * 2; d += (i ? "L" : "M") + $.fx(cx + Math.cos(a) * r) + " " + $.fx(cy + Math.sin(a) * r); } return d + "Z"; };
  for (var i = 0; i < 46; i++) {
    var farL = i % 3 !== 0, x = W * $.hash(i * 3.1 + 1), y = H * (0.08 + 0.84 * $.hash(i * 7.7 + 2)), out = farL ? 1 - e : e, r = (5 + (farL ? 60 : 110) * out * (0.6 + 0.4 * $.hash(i * 1.3))) * k, col = cols[i % 5], tw = 0.75 + 0.25 * Math.sin(t * (1 + $.hash(i) * 2) + i);
    // A disc out of focus is dimmer (the same light over more area) and has a brighter rim; near the corners it is cut to a cat's eye.
    var op = Math.min(1, 0.85 / (1 + out * 5)) * tw, off = Math.hypot(x - W / 2, y - H / 2) / Math.hypot(W / 2, H / 2), d = poly(x, y, r, 0.3 + i);
    var disc = '<path d="' + d + '" fill="' + col + '" fill-opacity="' + $.fx(op) + '" stroke="' + col + '" stroke-opacity="' + $.fx(Math.min(1, op * 1.8)) + '" stroke-width="' + $.fx(Math.max(1, r * 0.06)) + '"/>';
    if (out > 0.3 && off > 0.55) { var id = $.uid("rf"), sh = r * 1.5 * (off - 0.55), ang = Math.atan2(H / 2 - y, W / 2 - x); $.def('<clipPath id="' + id + '"><circle cx="' + $.fx(x + Math.cos(ang) * sh) + '" cy="' + $.fx(y + Math.sin(ang) * sh) + '" r="' + $.fx(r * 1.05) + '"/></clipPath>'); disc = '<g clip-path="url(#' + id + ')">' + disc + "</g>"; }
    lights += disc;
  }
  s += M.part("lights", { at: tin, "in": "fade", dur: 0.8, out: "none", vary: false }, lights);
  var word = function (name, str, cy, size, focus, at) {
    var f = fitFont($, $.case(str), "display", size, A.w * 0.86, { ls: -0.04 }), tw2 = $.measure($.case(str), f), m = $.text($.case(str), Object.assign({}, f, { x: W / 2, y: midY($, f, cy), anchor: "middle", fill: "#FFFFFF", op: 0.35 + 0.65 * focus }));
    return M.part(name, { at: at, "in": "fade", dur: 0.6, out: "none", box: { x: W / 2 - tw2 / 2, y: cy - f.size / 2, w: tw2, h: f.size } }, defocus($, m, (1 - focus) * 22 * k, W / 2 - tw2 / 2 - 60 * k, cy - f.size, tw2 + 120 * k, f.size * 2));
  };
  s += word("far", p.far, H * 0.36, 150 * k, e, tin + 0.1) + word("near", p.near, H * 0.66, 250 * k, 1 - e, tin);
  if (t >= p.pullAt) $.fadeIn(t, p.pullAt);
  return s;
}
