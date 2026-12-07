function frame(t, $) {
  var p = $.data, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), T = codeTheme($, p.theme), tin = $.beat("in", 0.2);
  var lines = codeLines(p.code, 20), w = Math.min(A.w * 0.98, A.h * 0.96 * (A.wide ? 1.7 : 0.8)), h = Math.min(A.h * 0.96, w / (A.wide ? 1.7 : 0.8)), x = W / 2 - w / 2, y = H / 2 - h / 2;
  var s = codeGround($, M), r = Math.min(20 * k, Math.max(10 * k, $.style.radius)), u = Math.max(28 * k, Math.min(w, h) * 0.04);
  var act = A.wide ? u * 1.9 : 0, side = A.wide ? w * 0.17 : 0, tab = u * 1.7, stat = u * 1.15, term = h * 0.24, bar = u * 1.5;
  var f = Object.assign({}, $.font("mono"), { size: u * 0.72, weight: 500 }), m = $.rect(x, y, w, h, { r: r, fill: T.bg, stroke: T.line, sw: 1.5 * k, shadow: "lg" });
  // Title bar.
  var top = $.rect(x, y, w, bar, { fill: T.bar });
  for (var d = 0; d < 3; d++) top += $.circle(x + bar * 0.6 + d * bar * 0.44, y + bar / 2, bar * 0.14, { fill: ["#FF5F57", "#FEBC2E", "#28C840"][d] });
  top += $.text(String(p.project || ""), Object.assign({}, f, { x: x + w / 2, y: midY($, f, y + bar / 2), anchor: "middle", fill: T.mute }));
  var ex = x + act + side, ew = w - act - side, ey = y + bar + tab, eh = h - bar - tab - term - stat, files = (p.files || []).map(function (q) { return String(q && typeof q === "object" ? q[Object.keys(q)[0]] : q); }).slice(0, 8);
  var chrome = top;
  if (act) { chrome += $.rect(x, y + bar, act, h - bar - stat, { fill: T.bar }); ["file", "search", "layers", "terminal", "gear"].forEach(function (ic, i) { var cy = y + bar + act * (0.6 + i * 0.95); chrome += (i === 0 ? $.rect(x, cy - act * 0.36, 3 * k, act * 0.72, { fill: T.fg }) : "") + $.icon(ic, x + act / 2 - act * 0.22, cy - act * 0.22, act * 0.44, { color: i === 0 ? T.fg : T.mute, sw: 2 }); }); }
  if (side) { chrome += $.rect(x + act, y + bar, side, h - bar - stat, { fill: T.panel }) + $.text(String(p.project || "").toUpperCase(), Object.assign({}, f, { size: f.size * 0.82, x: x + act + u * 0.6, y: midY($, f, y + bar + tab / 2), fill: T.mute, ls: 0.08 })); files.forEach(function (fn, i) { var cy = y + bar + tab + u * (0.7 + i * 1.35), on = fn === p.file; if (on) chrome += $.rect(x + act, cy - u * 0.62, side, u * 1.24, { fill: "rgba(255,255,255,0.07)" }); chrome += $.icon("file", x + act + u * 0.6, cy - u * 0.34, u * 0.68, { color: on ? T.kw : T.mute, sw: 2 }) + $.text($.wrap(fn, side - u * 2.2, f)[0] || "", Object.assign({}, f, { x: x + act + u * 1.6, y: midY($, f, cy), fill: on ? T.fg : T.mute })); }); }
  // Tabs: the open file, and one beside it.
  var tw = $.measure(String(p.file || ""), f) + u * 2.4;
  chrome += $.rect(ex, y + bar, ew, tab, { fill: T.bar }) + $.rect(ex, y + bar, tw, tab, { fill: T.bg }) + $.rect(ex, y + bar, tw, 3 * k, { fill: T.kw }) + $.text(String(p.file || ""), Object.assign({}, f, { x: ex + u * 0.9, y: midY($, f, y + bar + tab / 2), fill: T.fg })) + $.circle(ex + tw - u * 0.7, y + bar + tab / 2, u * 0.14, { fill: T.mute });
  // Status bar.
  var sy = y + h - stat;
  chrome += $.rect(x, sy, w, stat, { fill: p.theme === "modern" ? "#0078D4" : T.kw }) + $.text("main", Object.assign({}, f, { size: f.size * 0.86, x: x + u * 0.7, y: midY($, f, sy + stat / 2), fill: $.on(p.theme === "modern" ? "#0078D4" : T.kw) })) + $.text("Ln " + lines.length + "  UTF-8  TypeScript", Object.assign({}, f, { size: f.size * 0.86, x: x + w - u * 0.7, y: midY($, f, sy + stat / 2), anchor: "end", fill: $.on(p.theme === "modern" ? "#0078D4" : T.kw) }));
  s += M.part("window", { at: tin, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: { x: x, y: y, w: w, h: h } }, m + $.clip(x, y, w, h, r, chrome));
  // The file, typing.
  var G = codeGrid($, lines, { x: ex, y: ey, w: ew, h: eh }, { top: true, pad: u * 0.7, max: u * 0.95 }), budget = Math.max(0, t - tin - 0.8) * p.speed, code = "", caret = [0, G.y], typed = 0, total = 0;
  lines.forEach(function (ln) { total += Array.from(ln).length + 3; });
  for (var i = 0; i < lines.length; i++) { var len = Array.from(lines[i]).length, yy = G.y + i * G.lh, shown = Math.max(0, Math.min(len, Math.floor(budget))); if (budget > 0 || i === 0) { code += codeNumber($, T, G, i + 1, yy) + codeLine($, T, G, lines[i], yy, { shown: shown }); caret = [shown, yy]; } budget -= len + 3; typed += len + 3; if (budget <= 0) break; }
  var tDone = tin + 0.8 + total / p.speed, saved = t >= tDone;
  code += codeCaret($, T, G, caret[0], caret[1], t, { blink: saved });
  s += M.part("code", { at: tin + 0.5, "in": "fade", dur: 0.3, out: "none", vary: false, box: { x: ex, y: ey, w: ew, h: eh } }, $.clip(ex, ey, ew, eh, 0, code));
  // The terminal: the command types once the file is saved, then the output prints.
  var ty = y + h - stat - term, cmd = String(p.command || ""), tC = tDone + 0.4, nC = Math.max(0, Math.min(cmd.length, Math.floor((t - tC) * 22))), tO = tC + cmd.length / 22 + 0.5, tf = Object.assign({}, f, { size: Math.min(f.size * 1.05, G.size) });
  var tm = $.rect(ex, ty, ew, term, { fill: T.panel }) + $.line(ex, ty, ex + ew, ty, { stroke: T.line, sw: 1.5 * k }) + $.text("TERMINAL", Object.assign({}, f, { size: f.size * 0.82, x: ex + u * 0.8, y: midY($, f, ty + u * 0.85), fill: T.fg, ls: 0.08 })) + $.rect(ex + u * 0.8, ty + u * 1.45, u * 3.6, 2 * k, { fill: T.kw });
  var ly = ty + u * 2.5;
  tm += $.text("$", Object.assign({}, tf, { x: ex + u * 0.8, y: midY($, tf, ly), fill: T.str })) + $.text(cmd.slice(0, nC), Object.assign({}, tf, { x: ex + u * 0.8 + $.measure("$ ", tf), y: midY($, tf, ly), fill: T.fg }));
  if (saved && t < tO && Math.floor(t * 2.1) % 2 === 0) tm += $.rect(ex + u * 0.8 + $.measure("$ " + cmd.slice(0, nC), tf), ly - tf.size * 0.55, tf.size * 0.5, tf.size * 1.1, { fill: T.caret });
  if (t >= tO) tm += $.text($.wrap(String(p.output || ""), ew - u * 1.6, tf)[0] || "", Object.assign({}, tf, { x: ex + u * 0.8, y: midY($, tf, ly + tf.size * 1.7), fill: T.str, op: $.fadeIn(t, tO, 0.2) }));
  s += M.part("terminal", { at: tin + 0.3, "in": "fade", dur: 0.4, out: "none", vary: false, box: { x: ex, y: ty, w: ew, h: term } }, $.clip(ex, ty, ew, term, 0, tm));
  $.typed(t, tin + 0.8, lines.join(" "), p.speed * 0.5);
  if (t >= tC) $.typed(t, tC, cmd, 22);
  if (t >= tO) $.pop(t, tO);
  return s;
}
