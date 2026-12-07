function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), A = safeArea($);
  var tin = $.beat("in", 0.15), u = unit($, 0.05), cps = 17;
  var wrong = String(p.wrong || ""), right = String(p.right || "");
  var t1 = tin + 0.6, tErr = t1 + wrong.length / cps + 0.35, tClr = tErr + 1.2, t2 = tClr + 0.35, tOk = t2 + right.length / cps + 0.35;
  var f = { size: u * 0.62, weight: 500 }, lf = { size: u * 0.46, weight: 600 }, hf = { size: u * 0.44, weight: 500 };
  var w = Math.min(A.w * 0.86, Math.max(u * 11, $.measure(right, f) + u * 4, $.measure(String(p.hint || ""), hf) + u * 0.6)), h = u * 1.9, x = W / 2 - w / 2, y = H / 2 - h / 2;
  var err = t >= tErr && t < tClr + 0.2, ok = t >= tOk, sh = t >= tErr ? $.shake(t, tErr, 16 * k, 0.4) : [0, 0];
  var typed = t < tClr ? wrong.slice(0, Math.max(0, Math.floor((t - t1) * cps))) : right.slice(0, Math.max(0, Math.floor((t - t2) * cps)));
  // Cleared: the first try wipes away from its end.
  if (t >= tClr && t < t2) typed = wrong.slice(0, Math.max(0, Math.round(wrong.length * (1 - $.seg(t, tClr, tClr + 0.22)))));
  var edge = ok ? c.green : err ? c.red : $.mix(c.line, c.accent, $.seg(t, t1 - 0.2, t1));
  // The label, the field and its note share one card, so nothing sits bare on the footage.
  var cp = u * 0.8, cy0 = y - u * 0.5 - capSize($, lf) - cp, ch0 = h + u * 0.5 + capSize($, lf) + cp + u * 0.42 + capSize($, hf) + cp;
  var m = uiBox($, x - cp, cy0, w + cp * 2, ch0, Math.min(u * 0.7, Math.max(10 * k, $.style.radius)), c.surface, "lg");
  m += $.text(String(p.label || ""), Object.assign({}, lf, { x: x + u * 0.1, y: capTopY($, lf, y - u * 0.5 - capSize($, lf)), fill: c.fg }));
  m += $.rect(x, y, w, h, { r: Math.min(h / 2, Math.max(10 * k, $.style.radius * 0.6)), fill: $.mix(c.surface, c.fg, 0.05) }) + $.rect(x, y, w, h, { r: Math.min(h / 2, Math.max(10 * k, $.style.radius * 0.6)), fill: "none", stroke: edge, sw: (ok || err ? 3.5 : 2.5) * k });
  m += $.icon("mail", x + u * 0.55, H / 2 - u * 0.36, u * 0.72, { color: c.mute, sw: 2 });
  var tx = x + u * 1.65, tw = $.measure(typed, f);
  m += textMid($, typed, Object.assign({}, f, { x: tx, cy: H / 2, fill: c.fg }));
  var typing = (t >= t1 && t < tErr - 0.3) || (t >= t2 && t < tOk - 0.3) || (t >= tClr && t < t2);
  if (!ok && (typing || Math.floor(t * 2.2) % 2 === 0) && t > t1 - 0.3) m += $.rect(tx + tw + 3 * k, H / 2 - f.size * 0.6, 3 * k, f.size * 1.2, { fill: c.accent });
  // The mark at the right end: a cross you could press to clear, then the tick.
  var mx = x + w - u * 0.95;
  if (err) m += posed($.circle(mx, H / 2, u * 0.42, { fill: $.rgba(c.red, 0.16) }) + crossMark($, mx, H / 2, u * 0.5, 1, c.red, u * 0.1), mx, H / 2, $.clamp($.spring(t - tErr, 2.6, 7), 0, 1.2) * (1 - 0.2 * $.bump(t, tClr, 0.05, 0.15)), 0, 0, 1 - $.seg(t, tClr, tClr + 0.2));
  if (ok) m += posed($.circle(mx, H / 2, u * 0.42, { fill: c.green }), mx, H / 2, $.clamp($.spring(t - tOk, 2.6, 7), 0, 1.2), 0, 0, 1) + checkMark($, mx, H / 2, u * 0.4, $.seg(t, tOk + 0.08, tOk + 0.36), "#FFFFFF", u * 0.1);
  var note = ok ? String(p.ok || "") : err ? String(p.hint || "") : "";
  if (note) m += $.text(note, Object.assign({}, hf, { x: x + u * 0.1, y: capTopY($, hf, y + h + u * 0.42), fill: ok ? c.green : c.red, op: ok ? $.fadeIn(t, tOk, 0.3) : $.fadeIn(t, tErr, 0.2) * (1 - $.seg(t, tClr, tClr + 0.2)) }));
  $.typed(t, t1, wrong, cps);
  if (t >= t2) $.typed(t, t2, right, cps);
  if (t >= tOk) $.pop(t, tOk);
  return M.part("field", { at: tin, "in": "rise", distance: 26, dur: 0.5, out: "fade", box: { x: x, y: y, w: w, h: h } }, '<g transform="translate(' + n2(sh[0]) + ' 0)">' + m + "</g>");
}
