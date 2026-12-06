// Complaints drop in as cards, each landing a little crooked on the last; the pile dims and one line follows.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.15);
  const pains = rowsText(p.pains, 4);
  if (!pains.length) return "";
  const n = pains.length, gap = 0.3, tTurn = Math.max($.beat("turn", 2.6), tin + n * gap + 0.5);
  const line = String(p.line || "").trim();
  const lay = line ? setHeadline($, line, { x: W / 2, size: (A.tall ? 112 : 120) * k, maxW: A.w * 0.96, lines: 2 }) : null;
  const f = Object.assign({}, $.font("text"), { size: (A.tall ? 56 : 52) * k, weight: 600 });
  const cw = Math.min(A.w * (A.wide ? 0.62 : 1), 1180 * k), ch = (A.tall ? 164 : 138) * k, step = ch * 0.8;
  const pile = step * (n - 1) + ch, layH = lay ? lay.h + 70 * k : 0;
  const top = H / 2 - (pile + layH) / 2;
  const dim = lay ? $.E.inOut3($.seg(t, tTurn, tTurn + 0.5)) : 0;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.42], depth: "grid", tone: c.red, strength: 0.8 }));
  let cards = "";
  pains.forEach(function (text, i) {
    const at = tin + i * gap;
    if (t < at) return;
    // It falls, lands a little crooked, and gives on impact like something with weight.
    const q = $.clamp($.spring(t - at, 2.1, 7.5), 0, 1.2), rot = [-2.4, 1.7, -1.1, 2.2][i % 4], dx = [-26, 22, -14, 18][i % 4] * k;
    const squash = $.bump(t, at + 0.16, 0.05, 0.22) * 0.06;
    const x = W / 2 - cw / 2 + dx, y = top + i * step, cy = y + ch / 2;
    $.pop(t, at);
    const badge = ch * 0.3, bx = x + ch * 0.5;
    let m = $.rect(x, y, cw, ch, { r: Math.min(28 * k, $.style.radius), fill: c.surface, stroke: $.rgba(c.fg, 0.12), sw: 1.5 * k, shadow: "lg" });
    m += $.circle(bx, cy, badge, { fill: $.rgba(c.red, 0.16) }) + $.path("M" + $.fx(bx - badge * 0.36) + " " + $.fx(cy - badge * 0.36) + "L" + $.fx(bx + badge * 0.36) + " " + $.fx(cy + badge * 0.36) + "M" + $.fx(bx + badge * 0.36) + " " + $.fx(cy - badge * 0.36) + "L" + $.fx(bx - badge * 0.36) + " " + $.fx(cy + badge * 0.36), { stroke: c.red, sw: 5 * k });
    const tf = fitFont($, text, "text", f.size, cw - ch * 1.25, { weight: 600 });
    m += textMid($, text, Object.assign({}, tf, { x: x + ch, cy: cy, fill: c.fg }));
    cards += '<g opacity="' + $.fx(Math.min(1, (t - at) / 0.12) * (1 - 0.6 * dim)) + '" transform="translate(0 ' + $.fx(-(1 - Math.min(1, q)) * 260 * k) + ") " + $.tf({ r: rot * Math.min(1, q), sx: 1 + squash, sy: 1 - squash, ox: W / 2 + dx, oy: y + ch }) + '">' + m + "</g>";
  });
  s += M.part("cards", { in: "none", out: "none" }, cards);
  if (lay) {
    const ly = top + pile + 70 * k;
    lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += ly; }); });
    s += drawHeadline($, M, "line", lay, tTurn + 0.1, { stagger: 0.09 });
  }
  return s;
}
