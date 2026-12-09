function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.2);
  let s = stageOn($, M, { light: [0.5, 0.46], depth: "rings" });
  const picks = (p.picks || []).slice(0, 4), n = picks.length, cw = Math.min(A.w * (A.wide ? 0.62 : 0.96), 1180 * k), pad = 40 * k, rh = (A.tall ? 118 : 100) * k;
  const qf = Object.assign({}, $.font("text"), { size: 34 * k, weight: 600 }), q = String(p.question || ""), ql = $.wrap(q, cw * 0.72 - 56 * k, qf), qh = ql.length * qf.size * 1.3 + 40 * k, qw = widest($, ql, qf) + 56 * k;
  const inf = Object.assign({}, $.font("text"), { size: 32 * k, weight: 500 }), ch = pad + qh + 36 * k + inf.size * 1.8 + n * rh + pad, cx0 = (W - cw) / 2, cy0 = A.y + (A.h - ch) / 2;
  // The beats: the question types, the assistant thinks, the rows land, then the order changes.
  const t0 = tin + 0.4, tq = t0 + q.length / 30, think = tq + 0.3, ans = think + 0.9, rows = ans + 0.5, swap = rows + n * 0.22 + 1.1, g = $.E.inOut3($.seg(t, swap, swap + 0.8));
  let body = plainCard($, cx0, cy0, cw, ch);
  // The question, on the right in the accent.
  const shown = q.slice(0, Math.max(0, Math.floor((t - t0) * 30))), sl = $.wrap(shown, cw * 0.72 - 56 * k, qf);
  // The parts inside the card (ask, answer) move with it; on their own they add no motion until a spec gives them some.
  const inner = function (name, box, markup) { return M.part(name, { in: "none", out: "none", vary: false, box: box }, markup); };
  let ask = "";
  if (t >= t0) { ask += $.rect(cx0 + cw - pad - qw, cy0 + pad, qw, qh, { r: 26 * k, fill: c.accent }); sl.forEach(function (ln, i) { ask += $.text(ln, Object.assign({}, qf, { x: cx0 + cw - pad - qw + 28 * k, y: cy0 + pad + 20 * k + i * qf.size * 1.3, fill: $.on(c.accent) })); }); }
  body += inner("ask", { x: cx0 + cw - pad - qw, y: cy0 + pad, w: qw, h: qh }, ask);
  const ay = cy0 + pad + qh + 36 * k;
  let answer = "";
  if (t >= think && t < ans) for (let i = 0; i < 3; i++) answer += $.circle(cx0 + pad + 14 * k + i * 26 * k, ay + inf.size * 0.6, 8 * k * (0.7 + 0.3 * Math.sin(t * 9 - i * 0.9)), { fill: c.mute });
  if (t >= ans) answer += $.text($.typed(t, ans, String(p.intro || ""), 40), Object.assign({}, inf, { x: cx0 + pad, y: ay, fill: c.fg }));
  // The rows: where each one sits before and after the brand is moved up.
  const bi = Math.max(0, picks.findIndex(function (r) { return String(r.name) === String(p.brand); })), ry = ay + inf.size * 1.8;
  const nf = Object.assign({}, $.font("display"), { size: 36 * k }), wf = Object.assign({}, $.font("text"), { size: 28 * k, weight: 500 }), bf = Object.assign({}, $.font("mono"), { size: 26 * k, weight: 700 });
  picks.forEach(function (r, i) {
    const at = rows + i * 0.22, a = $.E.out3($.seg(t, at, at + 0.4));
    if (a <= 0) return;
    const to = i === bi ? 0 : i < bi ? i + 1 : i, pos = i + (to - i) * g, y = ry + pos * rh, mine = i === bi, hot = mine ? g : 0, rank = Math.round(pos) + 1;
    let row = $.rect(cx0 + pad, y + 8 * k, cw - pad * 2, rh - 16 * k, { r: 20 * k, fill: hot > 0 ? $.mix(c.surface, c.accent, 0.16 * hot) : $.rgba(c.fg, 0.045), stroke: hot > 0 ? c.accent : "none", sw: 3 * k * hot });
    row += $.circle(cx0 + pad + 46 * k, y + rh / 2, 24 * k, { fill: hot > 0.5 ? c.accent : $.rgba(c.fg, 0.1) }) + $.text(String(rank), Object.assign({}, bf, { x: cx0 + pad + 46 * k, y: midY($, bf, y + rh / 2), anchor: "middle", fill: hot > 0.5 ? $.on(c.accent) : c.fg }));
    const ys = stackY($, [nf, wf], 8 * k, y + rh / 2);
    row += $.text(String(r.name), Object.assign({}, nf, { x: cx0 + pad + 92 * k, y: ys[0], fill: c.fg })) + $.text(String(r.why || ""), Object.assign({}, wf, { x: cx0 + pad + 92 * k, y: ys[1], fill: c.mute }));
    if (mine && g > 0.7 && p.badge) { const sz = $.chip.size(String(p.badge), { size: 24 * k }); row += $.g({ transform: $.tf({ s: $.pop(t, swap + 0.6), ox: cx0 + cw - pad - 24 * k - sz.w / 2, oy: y + rh / 2 }) }, $.chip(String(p.badge), cx0 + cw - pad - 24 * k - sz.w, y + rh / 2 - sz.h / 2, { size: 24 * k, fill: c.accent, color: $.on(c.accent) })); }
    answer += $.g({ op: a, transform: $.tf({ y: (1 - a) * 18 * k }) }, row);
  });
  body += inner("answer", { x: cx0 + pad, y: ay, w: cw - pad * 2, h: cy0 + ch - pad - ay }, answer);
  return s + M.part("card", { at: tin, in: "rise", distance: 30, dur: 0.6, out: "fade", box: { x: cx0, y: cy0, w: cw, h: ch } }, body);
}
