function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function cardBox($, x, y, w, h) { return $.rect(x, y, w, h, { r: Math.min(26 * $.k, $.style.radius), fill: $.c.surface, stroke: $.c.line, sw: 1.5 * $.k, shadow: "lg" }); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), text = String(p.text || ""), wrong = String(p.wrong || ""), cps = p.speed;
  var s = ground($, M, { light: [0.5, 0.48], depth: "rings" });
  // What is in the box at t: the words in bursts, then (when there is a wrong word) rub it out and type the right one.
  var words = text.split(" "), lastWord = words[words.length - 1] || "", base = wrong ? words.slice(0, -1).join(" ") + (words.length > 1 ? " " : "") : text;
  var ev = [], at = tin + 0.9;
  Array.from(base).forEach(function (ch, i) { at += (ch === " " ? 2.6 : 0.6 + 0.7 * $.hash(i * 5.7)) / cps; ev.push(at); });
  var tBase = at, typedBase = 0; ev.forEach(function (e) { if (t >= e) typedBase++; });
  var shown = Array.from(base).slice(0, typedBase).join(""), tEnd = tBase;
  if (wrong) {
    var w0 = tBase + 0.1, w1 = w0 + wrong.length / cps, del0 = w1 + 0.5, del1 = del0 + wrong.length / (cps * 1.6), r0 = del1 + 0.2, r1 = r0 + lastWord.length / cps;
    if (t >= w0 && t < del0) shown += wrong.slice(0, Math.floor((t - w0) * cps) + 1);
    else if (t >= del0 && t < del1) shown += wrong.slice(0, Math.max(0, wrong.length - Math.floor((t - del0) * cps * 1.6) - 1));
    else if (t >= r0) shown += lastWord.slice(0, Math.min(lastWord.length, Math.floor((t - r0) * cps) + 1));
    tEnd = r1;
  }
  var tSend = tEnd + 0.55, sent = t > tSend + 0.1;
  var bw = Math.min(A.w * 0.94, 1320 * k), f = Object.assign({}, $.font("text"), { size: (A.wide ? 46 : 42) * k, weight: 500 }), pad = 40 * k, btn = 96 * k, tw = bw - pad * 3 - btn - 60 * k;
  var full = $.wrap(text + "  ", tw, f), lines = $.wrap(shown, tw, f), nL = Math.max(1, full.length), bh = Math.max(btn + pad * 1.2, nL * f.size * 1.36 + pad * 1.6), x = W / 2 - bw / 2, y = H / 2 - bh / 2 + 20 * k;
  var kick = String(p.kicker || "").trim();
  if (kick) { var eb = eyebrow($, kick, W / 2, y - 76 * k, {}); s += M.part("kicker", { at: tin, "in": "fade", dur: 0.5, out: "none", box: { x: eb.x, y: y - 76 * k, w: eb.w, h: eb.h } }, eb.m); }
  var m = $.rect(x, y, bw, bh, { r: Math.min(bh / 2, 44 * k), fill: c.surface, stroke: sent ? c.accent : $.rgba(c.accent, 0.5), sw: 2.5 * k, shadow: "lg" }) + $.icon(p.glyph || "sparkle", x + pad, y + bh / 2 - 26 * k, 52 * k, { color: readable($, c.accent, c.surface, 3), sw: 2.2 });
  var tx = x + pad + 80 * k, ty0 = y + bh / 2 - (nL * f.size * 1.36) / 2, cx = tx, cy = ty0;
  if (!lines.length) lines = [""];
  lines.forEach(function (ln, i) { m += $.text(ln, Object.assign({}, f, { x: tx, y: capTopY($, f, ty0 + i * f.size * 1.36 + (f.size * 1.36 - capSize($, f)) / 2), fill: c.fg, op: sent ? 0.6 : 1 })); cx = tx + $.measure(ln, f); cy = ty0 + i * f.size * 1.36; });
  var typing = t < tEnd + 0.1 && t > tin + 0.9;
  if (!sent && t > tin + 0.6 && (typing || Math.floor(t * 2.2) % 2 === 0)) m += $.rect(cx + 4 * k, cy + f.size * 0.12, 3.5 * k, f.size * 1.1, { fill: c.accent });
  var pr = $.bump(t, tSend, 0.06, 0.2), bx = x + bw - pad * 0.6 - btn, by = y + bh / 2 - btn / 2, ready = t > tEnd ? 1 : 0.4;
  m += '<g transform="' + $.tf({ s: 1 - 0.08 * pr, ox: bx + btn / 2, oy: by + btn / 2 }) + '">' + $.circle(bx + btn / 2, by + btn / 2, btn / 2, { fill: c.accent, op: ready }) + $.icon(sent ? "check" : "arrowUp", bx + btn * 0.28, by + btn * 0.28, btn * 0.44, { color: $.on(c.accent), sw: 2.8 }) + "</g>";
  s += M.part("box", { at: tin + 0.1, "in": "rise", distance: 40, dur: 0.7, ease: "expo", out: "none", box: { x: x, y: y, w: bw, h: bh } }, m);
  var target = [bx + btn * 0.56, by + btn * 0.6], pos = glideTo($, t, tEnd - 0.2, tSend - 0.08, [x + bw * 0.7, y + bh + 150 * k], target, 0.2);
  if (t > tEnd - 0.2) s += M.part("cursor", { at: tEnd - 0.2, "in": "fade", dur: 0.2, out: "none" }, pointerAt($, t, pos, tSend));
  $.typed(t, tin + 0.9, base, cps * 0.8);
  if (t >= tSend) $.pop(t, tSend);
  return s;
}
