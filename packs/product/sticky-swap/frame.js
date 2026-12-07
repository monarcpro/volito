function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), rows = (p.features || []).slice(0, 5), n = rows.length, wide = A.wide;
  var s = ground($, M, { light: wide ? [0.72, 0.5] : [0.5, 0.36], depth: "rings" });
  var each = p.hold + 0.5, at = function (i) { return tin + 0.7 + i * each; };
  var cur = Math.max(0, Math.min(n - 1, Math.floor((t - tin - 0.7) / each))), kinds = ["home", "stats", "list", "player", "profile"];
  var ph = wide ? A.h * 0.94 : A.h * 0.6, ps = phoneSize(ph), px = wide ? A.x + A.w * 0.56 + (A.w * 0.44 - ps.w) / 2 : W / 2 - ps.w / 2, py = wide ? H / 2 - ph / 2 : A.y;
  var inner = "";
  for (var i = 0; i <= cur; i++) { var e = i === 0 ? 1 : $.E.inOut3($.seg(t, at(i), at(i) + 0.45)); if (e > 0) inner += '<g opacity="' + $.fx(e) + '" transform="translate(0 ' + $.fx((1 - e) * 40) + ')">' + appScreen($, kinds[i % 5], { t: t, from: at(i), tint: i % 2 ? c.accent2 : c.accent }) + "</g>"; }
  s += M.part("phone", { at: tin + 0.1, "in": "rise", distance: 80, dur: 0.8, ease: "expo", out: "none", box: { x: px, y: py, w: ps.w, h: ph } }, phone($, px, py, ps.w, inner));
  // Captions: one at a time, in a column beside the phone (or under it).
  var tw = wide ? A.w * 0.48 : A.w * 0.92, tx = wide ? A.x : W / 2, anchor = wide ? "start" : "middle", ty = wide ? H / 2 : py + ph + (A.y + A.h - py - ph) / 2;
  var tf = Object.assign({}, $.font("display"), { ls: -0.03 }), bf = Object.assign({}, $.font("text"), { size: 40 * k, weight: 500 }), kick = String(p.kicker || "").trim();
  var r = rows[cur] || {}, fit = fitLines($, $.case(String(r.title || "")), tf, tw, (wide ? 104 : 76) * k, 40 * k, 2), body = $.wrap(String(r.body || ""), tw, bf).slice(0, 2);
  var hT = fit.lines.length * fit.size * 1.06, hB = body.length * bf.size * 1.4, g = 26 * k, y0 = ty - (hT + g + hB) / 2;
  if (kick && wide) { var eb = eyebrow($, kick, tx, y0 - 30 * k * 2.6, { anchor: anchor }); s += M.part("caption", { at: tin, "in": "fade", dur: 0.5, out: "none", box: { x: eb.x, y: y0 - 78 * k, w: eb.w, h: eb.h } }, eb.m); }
  var leave = cur < n - 1 ? $.seg(t, at(cur + 1) - 0.28, at(cur + 1)) : 0, op = 1 - leave;
  var cap = M.text("caption", Object.assign({ at: at(cur) + (cur ? 0.12 : -0.4), "in": "rise", split: "lines", stagger: 0.08, distance: 34, dur: 0.5, out: "none" }, fit.font, { x: tx, y: y0, lh: 1.06, anchor: anchor, fill: c.fg }), fit.lines.join("\n"));
  cap += M.text("caption", Object.assign({ at: at(cur) + (cur ? 0.3 : -0.2), "in": "fade", dur: 0.5, out: "none" }, bf, { x: tx, y: y0 + hT + g, lh: 1.4, anchor: anchor, fill: c.mute }), body.join("\n"));
  s += '<g opacity="' + $.fx(op) + '" transform="translate(0 ' + $.fx(-leave * 30 * k) + ')">' + cap + "</g>";
  // Where you are among the features.
  var dots = "", dw = 16 * k, dx0 = wide ? tx : W / 2 - (n * dw * 2) / 2, dy = wide ? y0 + hT + g + hB + 54 * k : A.y + A.h - dw;
  for (var j = 0; j < n; j++) dots += $.rect(dx0 + j * dw * 2, dy, j === cur ? dw * 2.4 - dw * 0.4 : dw, dw, { r: dw / 2, fill: j === cur ? c.accent : $.rgba(c.fg, 0.24) });
  if (wide || true) s += M.part("progress", { at: tin + 0.5, "in": "fade", dur: 0.4, out: "none", box: { x: dx0, y: dy, w: n * dw * 2, h: dw } }, dots);
  for (var z = 1; z <= cur; z++) $.pop(t, at(z));
  return s;
}
