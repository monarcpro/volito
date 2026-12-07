function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), tR = Math.max(tin + 0.3, $.beat("rack", p.rackAt)), e = $.E.inOut3($.seg(t, tR, tR + 0.9));
  var s = ground($, M, { light: [0.62, 0.42], depth: "beams" });
  var wide = A.wide, cw = Math.min(A.w * (wide ? 0.4 : 0.78), 760 * k), ch = cw * 0.62;
  var card = function (name, cx, cy, sc, focus, title, body, icon, delay) {
    var x = cx - cw / 2, y = cy - ch / 2, m = featureCard($, x, y, cw, ch, { icon: icon, title: title, body: body, lit: focus }) + $.rect(x, y, cw, ch, { r: Math.min(24 * k, $.style.radius), fill: $.rgba("#000000", 0.4 * (1 - focus)) });
    var g = defocus($, '<g transform="' + $.tf({ s: sc, ox: cx, oy: cy }) + '">' + m + "</g>", (1 - focus) * 13 * k, x - cw * 0.2, y - ch * 0.2, cw * 1.4, ch * 1.4);
    return M.part(name, { at: tin + delay, "in": "fade", dur: 0.6, out: "none", box: { x: x, y: y, w: cw, h: ch } }, g);
  };
  // The near card sits lower and larger; a rack slides the two a few pixels apart (breathing).
  var fx = wide ? W / 2 + A.w * 0.25 : W / 2 + A.w * 0.08, fy = H / 2 - (wide ? ch * 0.3 : ch * 0.66), nx = wide ? W / 2 - A.w * 0.24 : W / 2 - A.w * 0.06, ny = H / 2 + (wide ? ch * 0.28 : ch * 0.64);
  s += card("far", fx + 10 * k * e, fy - 6 * k * e, 0.82 + 0.02 * e, e, p.labelB, p.bodyB, "reel", 0.1);
  s += card("near", nx - 14 * k * e, ny + 8 * k * e, 1.08 + 0.03 * e, 1 - e, p.labelA, p.bodyA, "doc", 0);
  if (t >= tR) $.fadeIn(t, tR);
  return s;
}
function sound($) { var tR = $.beat("rack", $.data.rackAt); return { cues: [{ at: tR, kind: "swell", dur: 0.9, level: 0.6 }, { at: tR + 0.85, kind: "tick" }] }; }
