function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15), wide = A.wide, fx = $.fx;
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const pick = p.pick === "right" ? 1 : 0, leaves = (p.leaves || []).map(function (r) { return String(r.label); }).filter(Boolean).slice(0, 3), ln = leaves.length, gap = 28 * k;
  const rw = Math.min(A.w * (wide ? 0.38 : 0.78), 720 * k), rh = Math.min(A.h * 0.2, 220 * k), bw = Math.min(A.w * (wide ? 0.25 : 0.42), 470 * k), bh = Math.min(A.h * 0.19, 210 * k);
  const lw = Math.min((A.w - gap * 2) / 3, 380 * k), lh = Math.min(A.h * 0.17, 190 * k);
  const cx = W / 2, y1 = A.y + rh / 2, y3 = A.y + A.h - lh / 2, y2 = ln ? (y1 + y3) / 2 : A.y + A.h - bh / 2, bx = [cx - A.w * (wide ? 0.2 : 0.25), cx + A.w * (wide ? 0.2 : 0.25)];
  const cols = [$.mix(c.paper, c.accent2, 0.62), $.mix(c.paper, c.accent, 0.3), $.mix(c.paper, c.green, 0.34)], ink = c.ink;
  // The question: typed, with one slip put right.
  const q = String(p.question || ""), slip = String(p.mistype || ""), cps = 20, t0 = tin + 0.6;
  let pre = 0;
  while (pre < slip.length && pre < q.length && slip.charAt(pre) === q.charAt(pre)) pre++;
  const has = slip && slip !== q, d1 = has ? slip.length / cps : 0, d2 = has ? 0.35 : 0, d3 = has ? (slip.length - pre) / 34 : 0, rest = t0 + d1 + d2 + d3, typedEnd = rest + (q.length - (has ? pre : 0)) / cps;
  let shown;
  if (!has) shown = q.slice(0, Math.max(0, Math.floor((t - t0) * cps)));
  else if (t < t0 + d1) shown = slip.slice(0, Math.max(0, Math.floor((t - t0) * cps)));
  else if (t < t0 + d1 + d2) shown = slip;
  else if (t < rest) shown = slip.slice(0, Math.max(pre, slip.length - Math.floor((t - t0 - d1 - d2) * 34)));
  else shown = q.slice(0, Math.min(q.length, pre + Math.floor((t - rest) * cps)));
  const note = function (str, x, y, w, h, col, rot, live) {
    // Text on a note: as large as fits in three lines, set from the top left so typing never reflows what is there.
    const fit = fitLines($, str, noteFace(100), w - 56 * k, Math.min(60 * k, h * 0.3), 24 * k, 3), f = fit.font, lines = live == null ? fit.lines : $.wrap(live, w - 56 * k, f), th = fit.lines.length * f.size * 1.12;
    let inner = "";
    lines.forEach(function (ln2, i) { inner += $.text(ln2, Object.assign({}, f, { x: live == null ? x + w / 2 : x + 28 * k, y: y + (h - th) / 2 + i * f.size * 1.12, anchor: live == null ? "middle" : "start", fill: ink })); });
    if (live != null && t < typedEnd + 0.6 && Math.floor(t * 2.4) % 2 === 0) { const last = lines.length ? lines[lines.length - 1] : "", li = Math.max(0, lines.length - 1); inner += $.rect(x + 28 * k + $.measure(last, f) + 4 * k, y + (h - th) / 2 + li * f.size * 1.12 + f.size * 0.12, 3 * k, f.size * 0.95, { fill: ink }); }
    return sticky($, x, y, w, h, col, rot, inner);
  };
  s += M.part("root", { at: tin + 0.1, in: "pop", dur: 0.5, out: "fade", box: { x: cx - rw / 2, y: y1 - rh / 2, w: rw, h: rh } }, note(q, cx - rw / 2, y1 - rh / 2, rw, rh, cols[0], -1.5, shown));
  // Two branches down to the answers, each named on the way.
  const tb = typedEnd + 0.3, lf = noteFace(32 * k);
  let br = "";
  const link = function (x1, yA, x2, yB, at, label) {
    const g = $.E.inOut2($.seg(t, at, at + 0.5)), my = (yA + yB) / 2;
    if (g <= 0) return "";
    let out = $.path("M" + fx(x1) + " " + fx(yA) + "C" + fx(x1) + " " + fx(my) + " " + fx(x2) + " " + fx(my) + " " + fx(x2) + " " + fx(yB), { stroke: $.rgba(c.fg, 0.7), sw: 4 * k, draw: g });
    if (g >= 1) out += $.path("M" + fx(x2 - 10 * k) + " " + fx(yB - 14 * k) + "L" + fx(x2) + " " + fx(yB) + "L" + fx(x2 + 10 * k) + " " + fx(yB - 14 * k), { stroke: $.rgba(c.fg, 0.7), sw: 4 * k });
    if (label && g > 0.5) { const w = $.measure(label, lf) + 30 * k, h = lf.size * 1.5, lx = (x1 + x2) / 2, ly = my; out += $.g({ op: $.fadeIn(t, at + 0.25, 0.25) }, $.rect(lx - w / 2, ly - h / 2, w, h, { r: h / 2, fill: c.surface, stroke: $.rgba(c.fg, 0.5), sw: 2 * k }), $.text(label, Object.assign({}, lf, { x: lx, y: midY($, lf, ly), anchor: "middle", fill: c.fg }))); }
    return out;
  };
  br += link(cx - rw * 0.2, y1 + rh / 2 + 6 * k, bx[0], y2 - bh / 2 - 10 * k, tb, String(p.leftLabel || "")) + link(cx + rw * 0.2, y1 + rh / 2 + 6 * k, bx[1], y2 - bh / 2 - 10 * k, tb + 0.12, String(p.rightLabel || ""));
  // The cursor comes in and picks one; the other steps back.
  const tc = tb + 1.25, press = tc + 0.8, pp = $.E.inOut2($.seg(t, tc, press)), chosen = $.E.out3($.seg(t, press + 0.1, press + 0.4));
  const answers = [String(p.left || ""), String(p.right || "")];
  let ans = "";
  [0, 1].forEach(function (i) {
    const at = tb + 0.4 + i * 0.12, x = bx[i] - bw / 2, y = y2 - bh / 2, mine = i === pick, sc = mine ? 1 + 0.05 * chosen : 1;
    ans += M.part("answers", { at: at, in: "pop", dur: 0.45, out: "fade", box: { x: x, y: y, w: bw, h: bh } }, $.g({ op: mine ? 1 : 1 - 0.5 * chosen, transform: $.tf({ s: sc, ox: bx[i], oy: y2 }) }, note(answers[i], x, y, bw, bh, cols[i + 1], i ? 2 : -2.5, null), mine && chosen > 0 ? $.rect(x - 8 * k, y - 8 * k, bw + 16 * k, bh + 16 * k, { r: 10 * k, stroke: c.accent, sw: 5 * k, op: chosen, transform: "rotate(" + (i ? 2 : -2.5) + " " + fx(bx[i]) + " " + fx(y2) + ")" }) : ""));
  });
  s += M.part("branches", { at: tb, in: "none", out: "fade" }, br) + ans;
  // What follows from the choice.
  const tl = press + 0.5, total = ln * lw + (ln - 1) * gap, lx0 = Math.max(A.x, Math.min(A.x + A.w - total, bx[pick] - total / 2));
  let low = "", lks = "";
  leaves.forEach(function (str, i) {
    const x = lx0 + i * (lw + gap), at = tl + i * 0.16;
    lks += link(bx[pick] + (i - (ln - 1) / 2) * bw * 0.22, y2 + bh / 2 + 8 * k, x + lw / 2, y3 - lh / 2 - 10 * k, at, "");
    low += M.part("leaves", { at: at + 0.3, in: "pop", dur: 0.45, out: "fade", box: { x: x, y: y3 - lh / 2, w: lw, h: lh } }, note(str, x, y3 - lh / 2, lw, lh, cols[(i + 2) % 3], [-2, 1.5, -1][i], null));
  });
  s += M.part("branches", { at: tl, in: "none", out: "fade" }, lks) + low;
  if (t > tc - 0.3 && t < tl + 1.2) {
    const sx = cx + rw * 0.34, sy = y1 + rh * 0.9, ex = bx[pick] + bw * 0.16, ey = y2 + bh * 0.12, pr = $.seg(t, press, press + 0.14) * (1 - $.seg(t, press + 0.14, press + 0.3));
    s += M.part("cursor", { at: tc - 0.3, in: "fade", dur: 0.3, out: "none" }, $.g({ op: 1 - $.seg(t, tl + 0.8, tl + 1.2) }, $.cursor(sx + (ex - sx) * pp, sy + (ey - sy) * pp, { press: pr, ripple: t >= press ? $.seg(t, press, press + 0.6) : -1, scale: 2.4 * k })));
  }
  return s;
}
