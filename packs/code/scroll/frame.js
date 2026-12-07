function frame(t, $) {
  var p = $.data, k = $.k, M = motion($, t), T = codeTheme($, p.theme), tin = $.beat("in", 0.2), A = safeArea($);
  var lines = codeLines(p.code, 60), b = codeBox($), win = codeWindow($, b.x, b.y, b.w, b.h, T, { file: p.file });
  var vis = A.tall ? 17 : 13, G = codeGrid($, lines, win.body, { rows: vis, top: true, pad: win.body.h * 0.05 });
  var s = codeGround($, M) + M.part("window", { at: tin, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: b }, win.m);
  var target = Math.max(0, Math.min(lines.length - 1, Math.round(p.line) - 1)), t0 = tin + 0.8, dur = 1.9;
  // Scroll so the line sits in the middle of the window (or as near as the file's ends allow).
  var want = Math.max(0, Math.min(lines.length - vis, target - Math.floor(vis / 2))), e = $.E.inOut3($.seg(t, t0, t0 + dur)), top = want * e, lit = $.seg(t, t0 + dur - 0.15, t0 + dur + 0.3), m = "";
  var ly = G.y + (target - top) * G.lh;
  m += $.rect(win.body.x, ly, win.body.w, G.lh, { fill: $.rgba(T.kw, 0.18 * lit) }) + $.rect(win.body.x, ly, 6 * k, G.lh, { fill: T.kw, op: lit });
  for (var i = Math.max(0, Math.floor(top) - 1); i < Math.min(lines.length, Math.ceil(top) + vis + 1); i++) { var y = G.y + (i - top) * G.lh; m += codeNumber($, T, G, i + 1, y, { color: i === target && lit > 0.5 ? T.fg : T.mute }) + codeLine($, T, G, lines[i], y, { dim: i === target ? 0 : 0.5 * lit }); }
  // A scroll bar on the right keeps the file's length in view.
  var sbh = win.body.h * Math.min(1, vis / lines.length), sby = win.body.y + (win.body.h - sbh) * (lines.length > vis ? top / (lines.length - vis) : 0);
  m += $.rect(win.body.x + win.body.w - 12 * k, sby + 6 * k, 6 * k, sbh - 12 * k, { r: 3 * k, fill: "rgba(255,255,255,0.22)" });
  s += M.part("code", { at: tin + 0.4, "in": "fade", dur: 0.4, out: "none", vary: false, box: win.body }, $.clip(win.body.x, win.body.y, win.body.w, win.body.h, 0, m));
  var note = String(p.note || "");
  if (note) { var fit = fitFont($, note, "text", 30 * k, b.w * 0.7, { weight: 700 }), tw = $.measure(note, fit) + 52 * k, th = fit.size * 2.1, ny = G.y + (target - want + 1) * G.lh + 14 * k, nx = b.x + b.w - tw - 40 * k; s += M.part("note", { at: t0 + dur + 0.2, "in": "pop", dur: 0.45, out: "none", box: { x: nx, y: ny, w: tw, h: th } }, $.rect(nx, ny, tw, th, { r: th / 2, fill: T.kw, shadow: "md" }) + textMid($, note, Object.assign({}, fit, { x: nx + tw / 2, cy: ny + th / 2, anchor: "middle", fill: $.on(T.kw) }))); }
  if (t >= t0) $.enter(t, t0, { dy: 300 });
  return s;
}
