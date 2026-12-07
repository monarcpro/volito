function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function cardBox($, x, y, w, h) { return $.rect(x, y, w, h, { r: Math.min(26 * $.k, $.style.radius), fill: $.c.surface, stroke: $.c.line, sw: 1.5 * $.k, shadow: "lg" }); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2);
  var s = ground($, M, { light: [0.5, 0.42], depth: "rings" });
  var lay = String(p.headline || "").trim() ? setHeadline($, p.headline, { x: W / 2, y: 0, maxW: A.w * 0.92, size: 84 * k, lines: 3 }) : null;
  var badges = [].concat(p.apple ? [["Download on the", "App Store", "phone"]] : [], p.google ? [["Get it on", "Google Play", "play"]] : []);
  var is = 170 * k, bh = 128 * k, bw = 410 * k, gap = 30 * k, stacked = A.w < bw * 2 + gap, note = String(p.note || ""), nf = Object.assign({}, $.font("text"), { size: 30 * k, weight: 500 }), af = Object.assign({}, $.font("text"), { size: 34 * k, weight: 700 });
  var bH = badges.length ? (stacked ? badges.length * bh + (badges.length - 1) * gap : bh) : 0;
  var total = is + 26 * k + capSize($, af) + (lay ? 56 * k + lay.h : 0) + (bH ? 60 * k + bH : 0) + (note ? 40 * k + capSize($, nf) : 0), y = H / 2 - total / 2;
  s += M.part("icon", { at: tin, "in": "pop", dur: 0.6, out: "none", box: { x: W / 2 - is / 2, y: y, w: is, h: is } }, $.media && $.media.icon ? $.image("icon", W / 2 - is / 2, y, is, is, { r: is * 0.23 }) : logoMark($, "", p.app, W / 2, y + is / 2, is));
  y += is + 26 * k;
  s += M.text("icon", Object.assign({ at: tin + 0.2, "in": "fade", dur: 0.5, out: "none" }, af, { x: W / 2, y: capTopY($, af, y), anchor: "middle", fill: c.mute }), String(p.app || ""));
  y += capSize($, af);
  if (lay) { y += 56 * k; lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += y; }); }); s += drawHeadline($, M, "headline", lay, tin + 0.35, {}); y += lay.h; }
  if (bH) {
    y += 60 * k;
    var sf = Object.assign({}, $.font("text"), { size: 25 * k, weight: 500 }), lf = Object.assign({}, $.font("text"), { size: 46 * k, weight: 700 }), tw = stacked ? bw : badges.length * bw + (badges.length - 1) * gap;
    badges.forEach(function (b, i) {
      var bx = stacked ? W / 2 - bw / 2 : W / 2 - tw / 2 + i * (bw + gap), by = stacked ? y + i * (bh + gap) : y, ys = stackY($, [sf, lf], 12 * k, by + bh / 2);
      var m = $.rect(bx, by, bw, bh, { r: 20 * k, fill: "#0B0C0F", stroke: "rgba(255,255,255,0.34)", sw: 2 * k, shadow: "md" }) + $.icon(b[2], bx + 34 * k, by + bh / 2 - 32 * k, 64 * k, { color: "#FFFFFF", sw: 2.2 }) + $.text(b[0], Object.assign({}, sf, { x: bx + 124 * k, y: ys[0], fill: "rgba(255,255,255,0.8)" })) + $.text(b[1], Object.assign({}, lf, { x: bx + 124 * k, y: ys[1], fill: "#FFFFFF" }));
      s += M.part("badges", { at: tin + 0.9 + i * 0.14, "in": "rise", distance: 30, dur: 0.55, ease: "back", out: "none", box: { x: bx, y: by, w: bw, h: bh } }, m);
    });
    y += bH;
  }
  if (note) s += M.text("note", Object.assign({ at: tin + 1.4, "in": "fade", dur: 0.6, out: "none" }, nf, { x: W / 2, y: capTopY($, nf, y + 40 * k), anchor: "middle", fill: c.mute }), note);
  return s;
}
