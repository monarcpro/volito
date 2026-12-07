function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15);
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  // Words between stars take the highlighter; when none are marked, every word does in turn.
  let on = false;
  const words = String(p.text || "").split(/\s+/).filter(Boolean).map(function (w) {
    let tx = w, hl = on;
    if (tx.charAt(0) === "*") { on = true; hl = true; tx = tx.slice(1); }
    const m = /\*([.,!?;:]?)$/.exec(tx);
    if (m) { tx = tx.slice(0, m.index) + m[1]; on = false; hl = true; }
    return { text: tx, hl: hl };
  });
  if (!words.length) return s;
  const any = words.some(function (w) { return w.hl; }), plain = words.map(function (w) { return w.text; }).join(" ");
  const fit = fitLines($, plain, penFace(100), A.w * 0.92, (A.tall ? 200 : 220) * k, 64 * k, A.wide ? 2 : 4), f = fit.font, lh = f.size * 0.98, sp = $.measure(" ", f);
  const nf = p.note ? fitFace($, String(p.note), noteFace(44 * k), A.w * 0.9) : null, blockH = fit.lines.length * lh + (p.underline ? 46 * k : 0) + (nf ? nf.size * 1.9 : 0);
  const y0 = A.y + (A.h - blockH) / 2, t1 = tin + 0.25, sweepAt = t1 + words.length * 0.09 + 0.4, per = 0.24;
  let wi = 0, hi = 0, ink = "", marks = "", last = null;
  fit.lines.forEach(function (line, li) {
    const lw = $.measure(line, f), y = y0 + li * lh;
    let x = W / 2 - lw / 2;
    line.split(" ").forEach(function (str) {
      const w = words[wi] || { hl: false }, ww = $.measure(str, f);
      if (p.highlight && (any ? w.hl : true)) { marks += swipe($, x, y + f.size * 0.3, ww, f.size * 0.7, $.E.inOut2($.seg(t, sweepAt + hi * per, sweepAt + hi * per + per * 1.3)), c.accent2, wi + 3); hi++; }
      ink += M.text("words", Object.assign({ at: t1 + wi * 0.09, in: "pop", dur: 0.45, origin: "bottom", vary: false }, f, { x: x, y: y, fill: c.fg }), str);
      x += ww + sp;
      wi++;
    });
    last = { x: W / 2 - lw / 2, w: lw, y: y + lh };
  });
  s += M.part("marks", { at: sweepAt, in: "none", out: "fade" }, marks) + $.boil(t, { amp: 2.2 * k }, ink);
  const uAt = sweepAt + hi * per + 0.1;
  if (p.underline) s += M.part("underline", { at: uAt, in: "none", out: "fade" }, $.ink(t, uAt, squiggle($, last.x + last.w * 0.03, last.y + 16 * k, last.w * 0.94, { seed: 5, boil: t }), { color: c.accent, sw: 7 * k, speed: 2600 * k }));
  if (nf) s += M.text("note", Object.assign({ at: uAt + 0.3, in: "rise", distance: 16, dur: 0.5 }, nf, { x: W / 2, y: last.y + (p.underline ? 56 * k : 14 * k), anchor: "middle", fill: c.mute }), String(p.note));
  return s;
}
