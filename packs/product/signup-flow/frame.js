function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function cardBox($, x, y, w, h) { return $.rect(x, y, w, h, { r: Math.min(26 * $.k, $.style.radius), fill: $.c.surface, stroke: $.c.line, sw: 1.5 * $.k, shadow: "lg" }); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), email = String(p.email || ""), cps = 17;
  var s = ground($, M, { light: [0.5, 0.5], depth: "arcs" });
  var cw = Math.min(A.w * 0.9, 820 * k), pad = 56 * k, fh = 92 * k, gap = 26 * k, ch = pad * 2 + 70 * k + fh * 4 + gap * 3 + 54 * k, x = W / 2 - cw / 2, y = H / 2 - ch / 2, fw = cw - pad * 2;
  var t1 = tin + 1.0, t2 = t1 + email.length / cps + 0.35, t3 = t2 + 10 / cps + 0.5, tOk = t3 + 0.55;
  var tf = Object.assign({}, $.font("display"), { size: 52 * k, ls: -0.02 }), f = Object.assign({}, $.font("text"), { size: 32 * k, weight: 500 }), bf = Object.assign({}, $.font("text"), { size: 32 * k, weight: 700 });
  var m = cardBox($, x, y, cw, ch) + $.text(fitFont($, String(p.title || ""), "display", 52 * k, fw, { ls: -0.02 }).size ? String(p.title || "") : "", Object.assign({}, fitFont($, String(p.title || ""), "display", 52 * k, fw, { ls: -0.02 }), { x: x + pad, y: capTopY($, tf, y + pad), fill: c.fg }));
  var yy = y + pad + 70 * k;
  // Continue with an account: an outline button with a generic mark.
  m += $.rect(x + pad, yy, fw, fh, { r: fh / 2, fill: "none", stroke: $.rgba(c.fg, 0.3), sw: 2 * k }) + $.circle(x + pad + fh * 0.55, yy + fh / 2, fh * 0.22, { fill: "none", stroke: c.fg, sw: 3 * k }) + textMid($, String(p.social || ""), Object.assign({}, bf, { x: x + cw / 2 + fh * 0.2, cy: yy + fh / 2, anchor: "middle", fill: c.fg }));
  yy += fh + gap;
  m += $.line(x + pad, yy + 27 * k, x + cw / 2 - 40 * k, yy + 27 * k, { stroke: c.line, sw: 1.5 * k }) + $.line(x + cw / 2 + 40 * k, yy + 27 * k, x + cw - pad, yy + 27 * k, { stroke: c.line, sw: 1.5 * k }) + textMid($, "or", Object.assign({}, f, { size: 26 * k, x: x + cw / 2, cy: yy + 27 * k, anchor: "middle", fill: c.mute }));
  yy += 54 * k;
  var field = function (fy, icon, shown, focus, place) {
    var r = $.rect(x + pad, fy, fw, fh, { r: 18 * k, fill: $.rgba(c.fg, 0.05), stroke: focus ? c.accent : c.line, sw: (focus ? 3 : 1.5) * k }) + $.icon(icon, x + pad + 26 * k, fy + fh / 2 - 18 * k, 36 * k, { color: c.mute, sw: 2 });
    r += textMid($, shown || place, Object.assign({}, f, { x: x + pad + 82 * k, cy: fy + fh / 2, fill: shown ? c.fg : c.mute }));
    if (focus && Math.floor(t * 2.4) % 2 === 0) r += $.rect(x + pad + 82 * k + (shown ? $.measure(shown, f) : 0) + 4 * k, fy + fh / 2 - 20 * k, 3 * k, 40 * k, { fill: c.accent });
    return r;
  };
  var typed = email.slice(0, Math.max(0, Math.floor((t - t1) * cps))), dots = "•".repeat(Math.max(0, Math.min(10, Math.floor((t - t2) * cps))));
  m += field(yy, "mail", typed, t >= t1 - 0.2 && t < t2, "Email"); var emailY = yy; yy += fh + gap;
  m += field(yy, "lock", dots, t >= t2 && t < t3, "Password"); yy += fh + gap;
  var ok = t >= tOk, pr = $.bump(t, t3 + 0.35, 0.06, 0.2), label = ok ? String(p.done || "") : String(p.button || "");
  m += '<g transform="' + $.tf({ s: 1 - 0.04 * pr, ox: x + cw / 2, oy: yy + fh / 2 }) + '">' + $.rect(x + pad, yy, fw, fh, { r: fh / 2, fill: ok ? c.green : c.accent }) + (ok ? tick($, t, tOk, x + cw / 2 - $.measure(label, bf) / 2 - 34 * k, yy + fh / 2, 30 * k, $.on(c.green)) : "") + textMid($, label, Object.assign({}, bf, { x: x + cw / 2 + (ok ? 14 * k : 0), cy: yy + fh / 2, anchor: "middle", fill: $.on(ok ? c.green : c.accent) })) + "</g>";
  s += M.part("card", { at: tin, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: { x: x, y: y, w: cw, h: ch } }, m);
  var btn = [x + cw * 0.62, yy + fh * 0.6], fieldPt = [x + cw * 0.5, emailY + fh * 0.6], pos = glideTo($, t, tin + 0.4, t1 - 0.25, [x + cw * 0.9, y + ch + 120 * k], fieldPt, 0.16);
  if (t > t2 + 0.1) pos = glideTo($, t, t2 + 0.2, t3 + 0.3, fieldPt, btn, -0.2);
  s += M.part("cursor", { at: tin + 0.4, "in": "fade", dur: 0.2, out: "none" }, pointerAt($, t, pos, t < t2 ? t1 - 0.2 : t3 + 0.35));
  $.typed(t, t1, email, cps);
  if (t >= t2) $.typed(t, t2, "••••••••••", cps);
  if (t >= tOk) $.pop(t, tOk);
  return s;
}
