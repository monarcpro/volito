function frame(t, $) {
  var p = $.data, k = $.k, M = motion($, t), T = codeTheme($, p.theme), tin = $.beat("in", 0.2);
  var lines = codeLines(p.code, 22), b = codeBox($, 0, lines), win = codeWindow($, b.x, b.y, b.w, b.h, T, { file: p.file }), G = codeGrid($, lines, win.body, {});
  var s = codeGround($, M) + M.part("window", { at: tin, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: b }, win.m);
  // One budget of characters, spent line by line; an empty line costs a beat.
  var budget = Math.max(0, t - tin - 0.7) * p.speed, m = "", caret = [0, 0], done = true;
  for (var i = 0; i < lines.length; i++) {
    var len = Array.from(lines[i]).length, y = G.y + i * G.lh, shown = Math.max(0, Math.min(len, Math.floor(budget)));
    if (budget > 0 || i === 0) { m += codeNumber($, T, G, i + 1, y) + codeLine($, T, G, lines[i], y, { shown: shown }); caret = [shown, y]; }
    budget -= len + 3;
    if (budget <= 0) { done = false; break; }
  }
  m += codeCaret($, T, G, caret[0], caret[1], t, { blink: done });
  $.typed(t, tin + 0.7, lines.join(" "), p.speed * 0.5);
  return s + M.part("code", { at: tin + 0.5, "in": "fade", dur: 0.3, out: "none", vary: false, box: win.body }, $.clip(win.body.x, win.body.y, win.body.w, win.body.h, 0, m));
}
