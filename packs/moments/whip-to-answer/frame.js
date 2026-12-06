// A whip pan: the problem dim on one page, the answer lit on the next, the camera thrown from one to the other.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tWhip = $.beat("whip", 1.6), wd = 0.42;
  const q = ease01($, t, tWhip, tWhip + wd, "inOut"), v = 4 * q * (1 - q), dx = -W * q;
  const size = (A.tall ? 132 : 150) * k, es = 32 * k;
  // A page: its own ground, a small label and one big line.
  const page = function (isTo) {
    const label = String((isTo ? p.toLabel : p.fromLabel) || "").trim();
    const lay = setHeadline($, isTo ? p.to : p.from, { x: W / 2, size: size, maxW: A.w * 0.96, lines: A.wide ? 2 : 3, fill: isTo ? c.fg : c.mute, accent: isTo ? c.accent : c.mute });
    const eh = label ? es + 54 * k : 0, top = H / 2 - (eh + lay.h) / 2;
    lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += top + eh; }); });
    let text = "";
    if (label) { const e = eyebrow($, label, W / 2, top, { size: es, color: isTo ? c.accent : c.mute }); text += isTo ? M.part("to", { at: tWhip + wd * 0.45, in: "fade", dur: 0.3, box: { x: e.x, y: top, w: e.w, h: e.h } }, e.m) : M.part("from", { at: tin, in: "fade", dur: 0.4, box: { x: e.x, y: top, w: e.w, h: e.h } }, e.m); }
    text += drawHeadline($, M, isTo ? "to" : "from", lay, isTo ? tWhip + wd * 0.5 : tin + 0.1, { stagger: isTo ? 0.09 : 0.06 });
    return { ground: isTo ? stage($, { light: [0.5, 0.5], depth: "rings", strength: 1.1 }) : stage($, { light: [0.5, 0.5], depth: "grid", strength: 0.4, rim: false }), text: text };
  };
  let s = "";
  const a = q < 1 ? page(false) : null, b = q > 0 ? page(true) : null;
  if (a) s += '<g transform="translate(' + n5(dx) + ' 0)">' + a.ground + a.text + "</g>";
  if (b) s += '<g transform="translate(' + n5(dx + W) + ' 0)">' + b.ground + b.text + "</g>";
  // The streak: while the camera is moving, the words trail behind themselves and lines of speed cross the frame.
  if (v > 0.03) {
    for (let g = 1; g <= 2; g++) {
      const off = g * v * 130 * k;
      if (a) s += '<g opacity="' + $.fx(0.22 * v) + '" transform="translate(' + n5(dx + off) + ' 0)">' + a.text + "</g>";
      if (b) s += '<g opacity="' + $.fx(0.22 * v) + '" transform="translate(' + n5(dx + W + off) + ' 0)">' + b.text + "</g>";
    }
    for (let i = 0; i < 12; i++) {
      const y = H * $.hash(i * 3.7 + 1), len = W * (0.25 + 0.5 * $.hash(i * 1.9 + 4)) * v, x = W * $.hash(i * 5.3 + 2) - len / 2;
      s += $.rect(x, y, len, Math.max(2, 3 * k), { r: 2 * k, fill: c.fg, op: 0.16 * v });
    }
  }
  $.enter(t, tWhip, { dx: W });
  return s;
}

function sound($) {
  const tWhip = $.beat("whip", 1.6);
  return { cues: [{ at: Math.max(0, tWhip - 0.05), kind: "whoosh", dur: 0.5, level: 1.3 }, { at: tWhip + 0.4, kind: "hit", level: 0.9 }, { at: tWhip + 0.45, kind: "ding", note: "E5", level: 0.4 }], auto: false };
}
