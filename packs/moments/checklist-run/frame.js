// A task card: each step ticks itself in turn while the bar fills; a Done chip lands with the last tick.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tStart = $.beat("start", 0.8);
  const steps = rowsText(p.steps, 5), n = steps.length;
  if (!n) return "";
  const per = Math.max(0.35, Math.min(0.75, ($.dur - tStart - 1.6) / n)), tEnd = tStart + n * per;
  const cw = Math.min(A.w, (A.wide ? 1240 : 980) * k), pad = (A.wide ? 56 : 48) * k;
  const tf = Object.assign({}, $.font("display"), { size: (A.tall ? 56 : A.wide ? 58 : 50) * k, ls: -0.02 }), sf = Object.assign({}, $.font("text"), { size: (A.tall ? 46 : A.wide ? 46 : 40) * k, weight: 500 }), nf = Object.assign({}, $.font("mono"), { size: tf.size * 0.72, weight: 700 });
  const hh = tf.size * 1.9, rh = sf.size * 2.2, ch = pad + hh + 34 * k + n * rh + pad * 0.7;
  const x = W / 2 - cw / 2, y = H / 2 - ch / 2;
  const prog = $.clamp((t - tStart) / (tEnd - tStart)), pct = Math.round($.E.inOut2(prog) * 100);
  let m = $.rect(x, y, cw, ch, { r: Math.min(34 * k, $.style.radius), fill: c.surface, stroke: $.rgba(c.fg, 0.12), sw: 1.5 * k, shadow: "lg" });
  // The header: a live dot, the title, the percentage, and the bar under them.
  const hy = y + pad + hh * 0.34, done = t >= tEnd;
  m += $.circle(x + pad + 12 * k, hy, 12 * k, { fill: done ? c.green : c.accent, op: done ? 1 : 0.55 + 0.45 * $.wave(t, 0.9) });
  const titleF = fitFont($, String(p.title || ""), "display", tf.size, cw - pad * 2 - 250 * k, { ls: -0.02 });
  m += textMid($, String(p.title || ""), Object.assign({}, titleF, { x: x + pad + 44 * k, cy: hy, fill: c.fg }));
  m += textMid($, pct + "%", Object.assign({}, nf, { x: x + cw - pad, cy: hy, anchor: "end", fill: done ? c.green : c.accent }));
  m += $.meter(x + pad, y + pad + hh * 0.86, cw - pad * 2, 12 * k, $.E.inOut2(prog), { fill: done ? c.green : c.accent });
  steps.forEach(function (text, i) {
    const at = tStart + (i + 1) * per - 0.12, cy = y + pad + hh + 34 * k + i * rh + rh / 2, r = sf.size * 0.42;
    const active = t >= tStart + i * per && t < at, past = t >= at;
    if (active) m += $.rect(x + pad * 0.5, cy - rh * 0.42, cw - pad, rh * 0.84, { r: rh * 0.24, fill: $.rgba(c.accent, 0.1) });
    m += tickBadge($, t, at, x + pad + r, cy, r, c.accent);
    // The step in hand turns a small arc until it is ticked.
    if (active) m += '<g transform="rotate(' + $.fx(((t * 300) % 360)) + " " + $.fx(x + pad + r) + " " + $.fx(cy) + ')">' + $.path("M" + $.fx(x + pad + r) + " " + $.fx(cy - r) + "A" + $.fx(r) + " " + $.fx(r) + " 0 0 1 " + $.fx(x + pad + 2 * r) + " " + $.fx(cy), { stroke: c.accent, sw: Math.max(3, r * 0.16) }) + "</g>";
    const f = fitFont($, text, "text", sf.size, cw - pad * 2 - r * 3.4, { weight: 500 });
    m += textMid($, text, Object.assign({}, f, { x: x + pad + r * 3.2, cy: cy, fill: past || active ? c.fg : c.mute }));
  });
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.4], depth: "rings", strength: 0.9 + 0.3 * $.bump(t, tEnd, 0.1, 0.9) }));
  s += M.part("card", { at: tin, in: "rise", distance: 50, dur: 0.65, ease: "expo", box: { x: x, y: y, w: cw, h: ch } }, m);
  // Done: a chip on the card's top edge.
  const label = String(p.done || "").trim();
  if (label) {
    const sz = $.chip.size(label, { size: 34 * k, icon: "check" });
    s += M.part("done", { at: tEnd + 0.1, in: "pop", box: { x: x + cw - pad - sz.w, y: y - sz.h / 2, w: sz.w, h: sz.h } }, $.chip(label, x + cw - pad - sz.w, y - sz.h / 2, { size: 34 * k, icon: "check", fill: c.green, color: $.on(c.green) }));
  }
  return s;
}
