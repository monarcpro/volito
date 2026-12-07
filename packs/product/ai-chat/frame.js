function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.2), D = $.dur;
  let s = stageOn($, M, { light: [0.5, 0.44], depth: "rings" });
  const close = String(p.closing || ""), tClose = close ? D - 2.2 : D + 9;
  const cw = Math.min(A.w * (A.wide ? 0.6 : 0.98), 1120 * k), ch = Math.min(A.h, A.wide ? A.h : A.h * 0.94), cx0 = (W - cw) / 2, cy0 = A.y + (A.h - ch) / 2, pad = 36 * k;
  const tf = Object.assign({}, $.font("text"), { size: 31 * k, weight: 500 }), hf = Object.assign({}, $.font("display"), { size: 30 * k }), mf = Object.assign({}, $.font("mono"), { size: 22 * k });
  let body = plainCard($, cx0, cy0, cw, ch);
  // The head: a mark, the assistant's name.
  body += $.circle(cx0 + pad + 22 * k, cy0 + pad + 22 * k, 22 * k, { fill: c.accent }) + $.icon("sparkle", cx0 + pad + 8 * k, cy0 + pad + 8 * k, 28 * k, { color: $.on(c.accent), sw: 2.2 }) + $.text(String(p.assistant || ""), Object.assign({}, hf, { x: cx0 + pad + 60 * k, y: midY($, hf, cy0 + pad + 22 * k), fill: c.fg }));
  body += $.line(cx0, cy0 + pad * 2 + 44 * k, cx0 + cw, cy0 + pad * 2 + 44 * k, { stroke: c.line, sw: 1.5 * k });
  // The prompt: typed in the box at the foot, then sent up as a bubble.
  const prompt = String(p.prompt || ""), t0 = tin + 0.5, tq = t0 + prompt.length / 26, send = tq + 0.35, sent = $.E.out3($.seg(t, send, send + 0.35));
  const boxH = 84 * k, boxY = cy0 + ch - pad - boxH, top = cy0 + pad * 2 + 44 * k + 30 * k;
  body += $.rect(cx0 + pad, boxY, cw - pad * 2, boxH, { r: boxH / 2, fill: $.rgba(c.fg, 0.05), stroke: c.line, sw: 1.5 * k });
  const typing = prompt.slice(0, Math.max(0, Math.floor((t - t0) * 26))), pf = fitFont($, prompt, "text", 30 * k, cw - pad * 2 - 150 * k, { weight: 500 });
  if (t < send) body += $.text(typing || "Ask anything", Object.assign({}, pf, { x: cx0 + pad + 34 * k, y: midY($, pf, boxY + boxH / 2), fill: typing ? c.fg : c.mute })) + (typing && Math.floor(t * 2.6) % 2 === 0 ? $.rect(cx0 + pad + 36 * k + $.measure(typing, pf), boxY + boxH * 0.28, 3 * k, boxH * 0.44, { fill: c.accent }) : "");
  else body += $.text("Ask anything", Object.assign({}, pf, { x: cx0 + pad + 34 * k, y: midY($, pf, boxY + boxH / 2), fill: c.mute }));
  const bs = 60 * k, press = $.bump(t, send, 0.06, 0.2);
  body += $.circle(cx0 + cw - pad - 12 * k - bs / 2, boxY + boxH / 2, (bs / 2) * (1 - 0.12 * press), { fill: typing || t >= send ? c.accent : $.rgba(c.fg, 0.14) }) + $.icon("arrowUp", cx0 + cw - pad - 12 * k - bs / 2 - 15 * k, boxY + boxH / 2 - 15 * k, 30 * k, { color: $.on(c.accent), sw: 2.6 });
  const ql = $.wrap(prompt, cw * 0.74 - 52 * k, tf), qh = ql.length * tf.size * 1.3 + 34 * k, qw = widest($, ql, tf) + 52 * k;
  if (sent > 0) { const y = top + (1 - sent) * (boxY - top - qh); let b = $.rect(cx0 + cw - pad - qw, y, qw, qh, { r: 24 * k, fill: c.accent }); ql.forEach(function (ln, i) { b += $.text(ln, Object.assign({}, tf, { x: cx0 + cw - pad - qw + 26 * k, y: y + 17 * k + i * tf.size * 1.3, fill: $.on(c.accent) })); }); body += $.g({ op: sent }, b); }
  // The answer: every piece of it is a run of words with a start time; words arrive in bursts.
  const think = send + 0.5, a0 = think + 0.9, wps = 9;
  let y = top + qh + 30 * k, at = a0;
  if (t >= think && t < a0) for (let i = 0; i < 3; i++) body += $.circle(cx0 + pad + 12 * k + i * 24 * k, y + 16 * k, 7 * k * (0.7 + 0.3 * Math.sin(t * 9 - i * 0.9)), { fill: c.mute });
  const stream = function (str, x, yy, font, fill, maxW) {
    // Words shown so far, in bursts of three or four; returns the height used.
    const words = String(str).split(" "), shown = Math.max(0, Math.floor((t - at) * wps / 3.5) * 3 + (Math.floor((t - at) * wps) % 3 === 2 ? 2 : 0)), lines = $.wrap(words.slice(0, Math.min(words.length, shown)).join(" "), maxW, font), all = $.wrap(String(str), maxW, font);
    if (t >= at) lines.forEach(function (ln, i) { body += $.text(ln, Object.assign({}, font, { x: x, y: yy + i * font.size * 1.34, fill: fill })); });
    at += words.length / wps + 0.12;
    return all.length * font.size * 1.34;
  };
  const kind = p.answer, pts = (p.points || []).map(function (r) { return String(r.text); }), iw = cw - pad * 2, room = boxY - 26 * k;
  if (kind === "steps") {
    String(p.steps || "").split("|").map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (st, i) {
      const sa = a0 + i * 0.7, done = t >= sa + 0.6;
      if (t >= sa) body += (done ? $.circle(cx0 + pad + 14 * k, y + 15 * k, 13 * k, { fill: c.green }) + tick($, t, sa + 0.6, cx0 + pad + 14 * k, y + 15 * k, 16 * k, $.on(c.green)) : spinDot($, t, cx0 + pad + 14 * k, y + 15 * k, 12 * k)) + $.text(st, Object.assign({}, mf, { x: cx0 + pad + 40 * k, y: midY($, mf, y + 15 * k), fill: done ? c.mute : c.fg }));
      y += 44 * k;
      at = sa + 0.9;
    });
    y += 10 * k;
  }
  if (p.intro) y += stream(String(p.intro), cx0 + pad, y, tf, c.fg, iw) + 14 * k;
  if (kind === "table") {
    const heads = String(p.columns || "").split("|").map(function (x) { return x.trim(); }), nc = Math.max(1, heads.length), colW = iw / nc, rhh = 58 * k, cf = Object.assign({}, $.font("text"), { size: 25 * k, weight: 500 });
    if (t >= at) { body += $.rect(cx0 + pad, y, iw, rhh, { r: 12 * k, fill: $.rgba(c.fg, 0.07) }); heads.forEach(function (hd, j) { body += $.text(hd, Object.assign({}, fitFont($, hd, "mono", 22 * k, colW - 24 * k, { weight: 700 }), { x: cx0 + pad + j * colW + 16 * k, y: y + rhh * 0.3, fill: c.mute })); }); }
    y += rhh; at += 0.25;
    pts.forEach(function (row) {
      if (y + rhh > room) return;
      const a = $.E.out3($.seg(t, at, at + 0.35));
      if (a > 0) { let m = $.line(cx0 + pad, y + rhh, cx0 + pad + iw, y + rhh, { stroke: c.line, sw: 1.5 * k }); (row.indexOf("|") >= 0 ? row.split("|") : row.split(":")).forEach(function (cell, j) { const str = cell.trim(), ff = fitFont($, str, "text", cf.size, colW - 24 * k, { weight: j ? 500 : 700 }); m += $.text(str, Object.assign({}, ff, { x: cx0 + pad + j * colW + 16 * k, y: midY($, ff, y + rhh / 2), fill: j ? c.fg : readable($, c.accent, c.surface) })); }); body += $.g({ op: a, transform: $.tf({ y: (1 - a) * 12 * k }) }, m); }
      y += rhh; at += 0.32;
    });
  } else pts.forEach(function (pt) {
    if (y + tf.size * 1.4 > room) return;
    if (t >= at) body += $.circle(cx0 + pad + 10 * k, y + tf.size * 0.62, 6 * k, { fill: c.accent });
    y += stream(pt, cx0 + pad + 34 * k, y, tf, c.fg, iw - 34 * k) + 10 * k;
  });
  if (kind === "steps" && t >= at && y + 50 * k < room) ["Source 1", "Source 2", "Copy"].forEach(function (lb, i) { body += $.g({ op: $.fadeIn(t, at + i * 0.1, 0.3) }, $.chip(lb, cx0 + pad + i * 170 * k, y + 8 * k, { size: 22 * k })); });
  s += M.part("card", { at: tin, in: "rise", distance: 30, dur: 0.6, out: "fade", outAt: close ? tClose - 0.05 : undefined, outDur: 0.3, box: { x: cx0, y: cy0, w: cw, h: ch } }, body);
  if (close) {
    const nf = fitFont($, $.case(close), "display", 150 * k, A.w * 0.86, { ls: -0.03 }), tg = String(p.tagline || "");
    s += M.text("closing", Object.assign({ at: tClose + 0.2, in: "pop", dur: 0.5, out: "none" }, nf, { x: W / 2, y: midY($, nf, H / 2 - (tg ? 30 * k : 0)), anchor: "middle", fill: c.fg }), $.case(close));
    if (tg) { const gf = fitFont($, tg, "text", 40 * k, A.w * 0.86, { weight: 500 }); s += M.text("closing", Object.assign({ at: tClose + 0.55, in: "fade", dur: 0.5, out: "none" }, gf, { x: W / 2, y: H / 2 + nf.size * 0.5, anchor: "middle", fill: c.mute }), tg); }
  }
  return s;
}
function spinDot($, t, cx, cy, r) { const a = t * 7; return $.circle(cx, cy, r, { stroke: $.rgba($.c.fg, 0.16), sw: 3 * $.k }) + $.path("M" + $.fx(cx + Math.cos(a) * r) + " " + $.fx(cy + Math.sin(a) * r) + "A" + $.fx(r) + " " + $.fx(r) + " 0 0 1 " + $.fx(cx + Math.cos(a + 1.6) * r) + " " + $.fx(cy + Math.sin(a + 1.6) * r), { stroke: $.c.accent, sw: 3 * $.k }); }
