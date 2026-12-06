// A customer's words: a quotation mark, the quote line by line, then the person and five stars drawing in.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1);
  const cw = Math.min(A.w, 1380 * k), x = W / 2 - cw / 2;
  const lay = setHeadline($, String(p.quote || "").replace(/\s*\n\s*/g, " "), { x: x, anchor: "start", size: (A.tall ? 78 : A.square ? 70 : 84) * k, maxW: cw, lines: A.wide ? 3 : 6, lh: 1.14, ls: -0.03, min: 40 * k });
  const qs = (A.tall ? 190 : 170) * k, ar = (A.tall ? 62 : 56) * k;
  const nf = Object.assign({}, $.font("text"), { size: (A.tall ? 44 : 42) * k, weight: 700 }), rf = Object.assign({}, $.font("text"), { size: (A.tall ? 36 : 34) * k, weight: 500 });
  const stars = Math.max(0, Math.min(5, Math.round(Number(p.stars) || 0)));
  const total = qs * 0.62 + lay.h + 70 * k + ar * 2, top = H / 2 - total / 2;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.32, 0.36], depth: "arcs" }));
  // The mark: large, in the accent, in the brand's serif when it has one.
  const qf = Object.assign({}, $.font("accent"), { size: qs * 1.6 });
  s += M.part("mark", { at: tin, in: "pop", dur: 0.5, box: { x: x, y: top, w: qs, h: qs * 0.6 } }, $.text("“", Object.assign({}, qf, { x: x - qs * 0.06, y: top - qs * 0.36, fill: c.accent, italic: false })));
  const qy = top + qs * 0.62;
  lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += qy; }); });
  s += drawHeadline($, M, "quote", lay, tin + 0.3, { stagger: 0.045, distance: 20 });
  const tEnd = headlineEnd(lay, tin + 0.3, 0.045);
  // The person: a picture (or initials), the name over the role, level with it.
  const py = qy + lay.h + 70 * k, cy = py + ar;
  const ys = stackY($, [nf, rf], 16 * k, cy);
  let person = avatar($, "avatar", x + ar, cy, ar, { name: p.person, fill: c.accent, ring: $.rgba(c.fg, 0.2) });
  person += $.text(String(p.person || ""), Object.assign({}, nf, { x: x + ar * 2 + 28 * k, y: ys[0], fill: c.fg })) + $.text(String(p.role || ""), Object.assign({}, rf, { x: x + ar * 2 + 28 * k, y: ys[1], fill: c.mute }));
  s += M.part("person", { at: tEnd - 0.1, in: "rise", distance: 22, dur: 0.5, box: { x: x, y: py, w: cw, h: ar * 2 } }, person);
  // Stars, on the right of the same row (under the person where the frame is narrow), each drawing itself.
  if (stars) {
    const ss = (A.tall ? 46 : 44) * k, sg = ss * 0.3, sw = stars * ss + (stars - 1) * sg, narrow = !A.wide;
    const sx = narrow ? x + ar * 2 + 28 * k : x + cw - sw, sy = narrow ? py + ar * 2 + 26 * k : cy - ss / 2;
    for (let i = 0; i < stars; i++) {
      const q = $.E.out3($.seg(t, tEnd + 0.25 + i * 0.09, tEnd + 0.55 + i * 0.09));
      $.bump(t, tEnd + 0.25 + i * 0.09);
      if (q > 0) s += $.g({ op: q, transform: $.tf({ s: 0.5 + 0.5 * q, ox: sx + i * (ss + sg) + ss / 2, oy: sy + ss / 2 }) }, $.icon("star", sx + i * (ss + sg), sy, ss, { color: c.accent2, fill: true }));
    }
  }
  return s;
}
