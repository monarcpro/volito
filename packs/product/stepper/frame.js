function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function cardBox($, x, y, w, h) { return $.rect(x, y, w, h, { r: Math.min(26 * $.k, $.style.radius), fill: $.c.surface, stroke: $.c.line, sw: 1.5 * $.k, shadow: "lg" }); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), steps = (p.steps || []).slice(0, 4), n = steps.length;
  var s = ground($, M, { light: [0.5, 0.5], depth: "rings" });
  var cw = Math.min(A.w * 0.92, 1120 * k), ch = Math.min(A.h * 0.62, 600 * k), railH = 120 * k, total = railH + ch, x = W / 2 - cw / 2, y = H / 2 - total / 2 + railH;
  var each = p.hold + 0.5, press = function (i) { return tin + 0.9 + i * each + p.hold; }, cur = 0;
  for (var i = 0; i < n - 1; i++) if (t >= press(i) + 0.12) cur = i + 1;
  var flip = cur > 0 ? $.E.inOut3($.seg(t, press(cur - 1) + 0.12, press(cur - 1) + 0.5)) : 1;
  // The rail: numbered dots joined by a line that fills to the current one.
  var rail = "", rw = cw * 0.7, rx = W / 2 - rw / 2, ry = y - railH * 0.56, R = 24 * k, nf = Object.assign({}, $.font("mono"), { size: 24 * k, weight: 700 });
  var fillTo = (cur - 1 + (cur > 0 ? flip : 0)) / Math.max(1, n - 1);
  rail += $.line(rx, ry, rx + rw, ry, { stroke: $.rgba(c.fg, 0.18), sw: 4 * k }) + $.line(rx, ry, rx + rw * Math.max(0, fillTo + (cur === 0 ? 0 : 0)), ry, { stroke: c.accent, sw: 4 * k });
  for (var j = 0; j < n; j++) { var dx = rx + (rw * j) / Math.max(1, n - 1), state = j < cur ? 2 : j === cur ? 1 : 0; rail += $.circle(dx, ry, R, { fill: state ? c.accent : c.bg, stroke: state ? c.accent : $.rgba(c.fg, 0.3), sw: 2.5 * k }) + (state === 2 ? tick($, t, press(j) + 0.15, dx, ry, R * 0.95, $.on(c.accent)) : textMid($, String(j + 1), Object.assign({}, nf, { x: dx, cy: ry, anchor: "middle", fill: state ? $.on(c.accent) : c.mute }))); }
  s += M.part("rail", { at: tin, "in": "fade", dur: 0.5, out: "none", box: { x: rx - R, y: ry - R, w: rw + R * 2, h: R * 2 } }, rail);
  // The card: the current step; it slides across as the next one comes.
  var pad = 56 * k, st = steps[cur] || {}, tf = fitFont($, String(st.title || ""), "display", 68 * k, cw - pad * 2, { ls: -0.03 }), bf = Object.assign({}, $.font("text"), { size: 34 * k, weight: 500 });
  var last = cur === n - 1, label = last ? String(p.done || p.button) : String(p.button || ""), lf = Object.assign({}, $.font("text"), { size: 32 * k, weight: 700 }), bw = $.measure(label, lf) + 110 * k, bh = 86 * k, bx = x + cw - pad - bw, by = y + ch - pad - bh;
  var pr = 0; for (var q = 0; q < n; q++) pr += $.bump(t, press(q), 0.06, 0.2);
  var inner = $.text("STEP " + (cur + 1) + " OF " + n, Object.assign({}, nf, { x: x + pad, y: capTopY($, nf, y + pad), fill: readable($, c.accent, c.surface, 3), ls: 0.12 }));
  inner += $.text(String(st.title || ""), Object.assign({}, tf, { x: x + pad, y: capTopY($, tf, y + pad + 60 * k), fill: c.fg })) + $.text($.wrap(String(st.body || ""), cw - pad * 2, bf).slice(0, 2).join("\n"), Object.assign({}, bf, { x: x + pad, y: capTopY($, bf, y + pad + 60 * k + capSize($, tf) + 34 * k), lh: 1.4, fill: c.mute }));
  // A field for the step, drawn as furniture.
  inner += $.rect(x + pad, by + bh / 2 - 34 * k, cw - pad * 3 - bw, 68 * k, { r: 16 * k, fill: $.rgba(c.fg, 0.06), stroke: c.line, sw: 1.5 * k }) + $.rect(x + pad + 24 * k, by + bh / 2 - 7 * k, (cw - pad * 3 - bw) * 0.5, 14 * k, { r: 7 * k, fill: $.rgba(c.fg, 0.26) });
  var done = last && t > press(n - 1) + 0.1;
  var btn = '<g transform="' + $.tf({ s: 1 - 0.05 * pr, ox: bx + bw / 2, oy: by + bh / 2 }) + '">' + $.rect(bx, by, bw, bh, { r: bh / 2, fill: done ? c.green : c.accent }) + textMid($, label, Object.assign({}, lf, { x: bx + bw / 2 - 16 * k, cy: by + bh / 2, anchor: "middle", fill: $.on(done ? c.green : c.accent) })) + $.icon(done ? "check" : "arrowRight", bx + bw - 62 * k, by + bh / 2 - 16 * k, 32 * k, { color: $.on(done ? c.green : c.accent), sw: 2.6 }) + "</g>";
  var card = cardBox($, x, y, cw, ch) + $.clip(x, y, cw, ch, Math.min(26 * k, $.style.radius), '<g opacity="' + $.fx(flip) + '" transform="translate(' + $.fx((1 - flip) * 80 * k) + ' 0)">' + inner + "</g>") + btn;
  s += M.part("card", { at: tin + 0.15, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: { x: x, y: y, w: cw, h: ch } }, card);
  var target = [bx + bw * 0.5, by + bh * 0.56], pos = glideTo($, t, tin + 0.5, press(0) - 0.1, [x + cw * 0.3, y + ch + 140 * k], target, 0.18), which = null;
  for (var z = 0; z < n; z++) if (t >= press(z) - 0.1 && t < press(z) + 0.5) which = press(z);
  s += M.part("cursor", { at: tin + 0.5, "in": "fade", dur: 0.2, out: "none" }, pointerAt($, t, pos, which));
  for (var w2 = 0; w2 < n; w2++) if (t >= press(w2)) $.pop(t, press(w2));
  return s;
}
