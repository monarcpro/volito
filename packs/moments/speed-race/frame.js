// A race to one line: the old way crawls, yours is there in half a second; a tick, then how much faster.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tGo = $.beat("go", 1);
  const title = String(p.title || "").trim(), claim = String(p.claim || "").trim();
  const lay = title ? setHeadline($, title, { x: W / 2, size: (A.tall ? 84 : 80) * k, maxW: A.w * 0.96, lines: 2 }) : null;
  const headH = lay ? lay.h + 76 * k : 0;
  const gw = Math.min(A.w, 1500 * k), x = W / 2 - gw / 2;
  const lf = Object.assign({}, $.font("text"), { size: (A.tall ? 46 : 44) * k, weight: 600 }), vf = Object.assign({}, $.font("display"), { size: (A.tall ? 60 : 58) * k, ls: -0.02 });
  const bh = (A.tall ? 76 : 70) * k, lab = lf.size + 26 * k, rowH = lab + bh, gap = 60 * k;
  const cs = (A.tall ? 46 : 44) * k, claimH = claim ? 70 * k + cs * 1.9 : 0;
  const top = H / 2 - (headH + rowH * 2 + gap + claimH) / 2;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.36], depth: "grid" }));
  if (lay) { lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += top; }); }); s += drawHeadline($, M, "title", lay, tin, { stagger: 0.06 }); }
  // One lane: its name, its time, a track and the bar on it.
  const lane = function (i, name, value, prog, mine, doneAt) {
    const y = top + headH + i * (rowH + gap), by = y + lab, done = doneAt != null && t >= doneAt;
    let m = $.text(name, Object.assign({}, lf, { x: x, y: y, fill: mine ? c.fg : c.mute }));
    m += $.text(value, Object.assign({}, vf, { x: x + gw, y: y + lf.size - vf.size, anchor: "end", fill: mine ? c.accent : c.mute, op: mine ? $.seg(t, doneAt - 0.05, doneAt + 0.2) : $.seg(t, tGo + 0.4, tGo + 0.8) }));
    m += $.rect(x, by, gw, bh, { r: bh / 2, fill: $.rgba(c.fg, 0.08) });
    const w = Math.max(bh, gw * prog);
    if (prog > 0) m += $.rect(x, by, w, bh, { r: bh / 2, fill: mine ? c.accent : $.rgba(c.fg, 0.3) });
    if (mine && done) m += tickBadge($, t, doneAt, x + gw - bh / 2, by + bh / 2, bh * 0.3, $.on(c.accent));
    // The finish line both are racing to.
    m += $.line(x + gw, by - 10 * k, x + gw, by + bh + 10 * k, { stroke: $.rgba(c.fg, 0.35), sw: 3 * k, dash: 6 * k + " " + 8 * k });
    return m;
  };
  const usDone = tGo + 0.55;
  $.enter(t, tGo, { dx: 600 });
  $.pop(t, usDone);
  s += M.part("us", { at: tin + 0.35, in: "rise", distance: 26, dur: 0.5 }, lane(0, String(p.us || ""), String(p.usValue || ""), ease01($, t, tGo, usDone, "expo"), true, usDone));
  // The old way: still crawling when the film cuts away.
  s += M.part("them", { at: tin + 0.47, in: "rise", distance: 26, dur: 0.5 }, lane(1, String(p.them || ""), String(p.themValue || ""), 0.34 * $.seg(t, tGo, $.dur + 1.5), false, null));
  if (claim) {
    const sz = $.chip.size(claim, { size: cs, icon: "bolt" }), cy = top + headH + rowH * 2 + gap + 70 * k;
    s += M.part("claim", { at: usDone + 0.45, in: "pop", box: { x: W / 2 - sz.w / 2, y: cy, w: sz.w, h: sz.h } }, $.chip(claim, W / 2, cy, { size: cs, icon: "bolt", anchor: "middle", fill: c.accent2, color: $.on(c.accent2) }));
  }
  return s;
}
