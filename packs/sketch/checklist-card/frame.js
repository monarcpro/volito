function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, M = motion($, t), tin = $.beat("in", 0.1);
  const rows = (p.rows || []).slice(0, 5), n = rows.length, paper = c.paper, ink = c.ink, pad = 58 * k;
  const cw = Math.min(W * 0.9, Math.max((W * Number(p.width)) / 100, 640 * k)), iw = cw - pad * 2;
  // The headline: words between stars are ringed.
  let on = false;
  const words = String(p.headline || "").split(/\s+/).filter(Boolean).map(function (w) {
    let tx = w, hl = on;
    if (tx.charAt(0) === "*") { on = true; hl = true; tx = tx.slice(1); }
    const m = /\*([.,!?;:]?)$/.exec(tx);
    if (m) { tx = tx.slice(0, m.index) + m[1]; on = false; hl = true; }
    return { text: tx, hl: hl };
  });
  const head = words.map(function (w) { return w.text; }).join(" "), hf = fitFace($, head, markerFace(74 * k), iw), rh = 96 * k;
  const ch = pad + hf.size * 1.25 + 46 * k + n * rh + pad * 0.6, x = Math.max(16 * k, Math.min(W - cw - 16 * k, (W * Number(p.x)) / 100 - cw / 2)), y = Math.max(40 * k, Math.min(H - ch - 16 * k, (H * Number(p.y)) / 100 - ch / 2));
  const hx = x + pad, hy = y + pad, at = tin + 0.45, hd = head.length / 20;
  let body = $.write(t, at, head, Object.assign({}, hf, { x: hx, y: hy, fill: ink, cps: 20, pen: "marker" }));
  body += $.ink(t, at + hd + 0.1, $.hand.line(hx, hy + hf.size * 1.22, hx + $.measure(head, hf), hy + hf.size * 1.26, { rough: 3 * k }), { color: ink, sw: 6 * k, dur: 0.3 });
  // The ring round the marked word.
  let wx = hx, rx0 = null, rx1 = null;
  const sp = $.measure(" ", hf);
  words.forEach(function (w) { const ww = $.measure(w.text, hf); if (w.hl) { if (rx0 == null) rx0 = wx; rx1 = wx + ww; } wx += ww + sp; });
  if (rx0 != null) body += $.ink(t, at + hd + 0.45, $.hand.circle((rx0 + rx1) / 2, hy + hf.size * 0.58, (rx1 - rx0) / 2 + 26 * k, hf.size * 0.62, { turns: 1.12, rough: 3 * k }), { color: c.accent, sw: 6 * k, dur: 0.5, pen: "marker" });
  // The rows: a box, the label typed, the tick, the value.
  const lf = Object.assign({}, $.font("mono"), { size: 30 * k }), bs = 42 * k, y0 = hy + hf.size * 1.25 + 46 * k;
  let ra = at + hd + 1.0;
  // More rows are filled in faster, so the last tick is always down before the clip ends.
  const r0 = ra, tr = r0 + (t - r0) / Math.min(1, Math.max(0.2, ($.dur - r0 - 0.9) / rows.reduce(function (a, r) { return a + 0.7 + String(r.label).length / 26; }, 0.01)));
  rows.forEach(function (r, i) {
    const cy = y0 + rh * (i + 0.5), label = String(r.label), val = String(r.value == null ? "" : r.value), vf = fitFace($, val, markerFace(42 * k), iw * 0.36), vw = val ? $.measure(val, vf) : 0;
    const qf = fitFace($, label, lf, iw - bs - 26 * k - vw - 24 * k), typed = label.length / 26;
    body += $.ink(tr, ra, $.hand.rect(hx, cy - bs / 2, bs, bs, { rough: 2.2 * k, seed: i + 1 }), { color: ink, sw: 4.5 * k, dur: 0.25 });
    body += $.text($.typed(tr, ra + 0.2, label, 26), Object.assign({}, qf, { x: hx + bs + 26 * k, y: midY($, qf, cy), fill: ink }));
    body += $.ink(tr, ra + 0.25 + typed, $.hand.check(hx + 2 * k, cy - bs * 0.7, bs * 1.15, { seed: i + 4 }), { color: c.accent, sw: 8 * k, dur: 0.28, pen: "marker" });
    if (val) body += $.text(val, Object.assign({}, vf, { x: x + cw - pad, y: midY($, vf, cy), anchor: "end", fill: ink, op: $.fadeIn(tr, ra + 0.5 + typed, 0.25) }));
    if (i < n - 1) body += $.line(hx, y0 + rh * (i + 1), x + cw - pad, y0 + rh * (i + 1), { stroke: $.rgba(ink, 0.14), sw: 2 * k, dash: $.fx(2 * k) + " " + $.fx(10 * k) });
    ra += 0.7 + typed;
  });
  return M.part("card", { at: tin, in: "rise", distance: 40, dur: 0.5, out: "fade", box: { x: x, y: y, w: cw, h: ch } }, $.cutout(x, y, cw, ch, { fill: paper, edge: "cut", rot: Number(p.tilt), tape: true, seed: 7 }, body));
}
