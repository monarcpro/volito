function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), stacked = !A.wide;
  var s = ground($, M, { light: [0.5, 0.56], depth: "beams" }), hd = headTop($, M, p.headline, tin);
  s += hd.m;
  var top = A.y + hd.h, areaH = A.y + A.h - top, gap = 44 * k;
  var cw = stacked ? Math.min(A.w * 0.9, 760 * k) : Math.min((A.w - gap) / 2, 700 * k), ch = stacked ? Math.min((areaH - gap) / 2, cw * 0.62) : Math.min(areaH * 0.92, cw * 0.86), cy = top + areaH / 2;
  var card = function (name, cx, cyy, dir, title, body, icon, badge, delay) {
    var x = cx - cw / 2, y = cyy - ch / 2, at = tin + 0.3 + delay, e = $.clamp($.spring(t - at, 1.8, 6.2), 0, 1.06);
    // Leaning in: a lean that eases off as it lands, and the smallest of floats after.
    var lean = dir * (7 - 5.5 * Math.min(1, e)), fl = Math.sin((t - tin) * 0.8 + (dir > 0 ? Math.PI : 0)) * 6 * k * Math.min(1, e);
    var m = featureCard($, x, y, cw, ch, { icon: icon, title: title, body: body });
    var g = '<g opacity="' + $.fx(Math.min(1, e * 2)) + '" transform="translate(' + $.fx((stacked ? 0 : -dir * W * 0.3) * (1 - Math.min(1, e))) + " " + $.fx((stacked ? dir * H * 0.2 : 0) * (1 - Math.min(1, e)) + fl) + ") translate(" + $.fx(cx) + " " + $.fx(cyy) + ") skewY(" + $.fx(stacked ? 0 : lean) + ") translate(" + $.fx(-cx) + " " + $.fx(-cyy) + ')">' + m + "</g>";
    if (t >= at) $.enter(t, at, { dx: W * 0.3 });
    var out = M.part(name, { "in": "none", out: "none", box: { x: x, y: y, w: cw, h: ch } }, g);
    var b = String(badge || "").toUpperCase();
    if (b) { var bf = Object.assign({}, $.font("mono"), { size: 26 * k, weight: 700, ls: 0.12 }), bw = $.measure(b, bf) + bf.size * 0.12 * b.length + 44 * k, bh = bf.size * 2.1, bx = stacked || dir < 0 ? x + cw - bw - 30 * k : x + 30 * k, by = y - bh / 2; out += M.part("badges", { at: at + 0.55, "in": "pop", dur: 0.45, out: "none", box: { x: bx, y: by, w: bw, h: bh } }, '<g transform="translate(0 ' + $.fx(fl) + ')">' + $.rect(bx, by, bw, bh, { r: bh / 2, fill: c.accent, shadow: "md" }) + $.text(b, Object.assign({}, bf, { x: bx + bw / 2, y: midY($, bf, by + bh / 2), anchor: "middle", fill: $.on(c.accent) })) + "</g>"); }
    return out;
  };
  var ax = stacked ? W / 2 : W / 2 - cw / 2 - gap / 2, bx2 = stacked ? W / 2 : W / 2 + cw / 2 + gap / 2;
  s += card("left", ax, stacked ? cy - ch / 2 - gap / 2 : cy, -1, p.titleA, p.bodyA, "bolt", p.badgeA, 0) + card("right", bx2, stacked ? cy + ch / 2 + gap / 2 : cy, 1, p.titleB, p.bodyB, "reel", p.badgeB, 0.12);
  return s;
}
