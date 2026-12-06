// The sign-off: the mark pops, the name slides out from behind it into a lockup, tagline and address follow.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.15);
  const name = $.case(String(p.name || "")), tag = String(p.tagline || "").trim(), url = String(p.url || "").trim();
  // The lockup: mark and name on one line, sized so the pair fits the safe width.
  let ms = (A.tall ? 150 : 170) * k;
  const gapOf = function (m) { return m * 0.3; };
  let nf = Object.assign({}, $.font("display"), { size: ms * 0.92, ls: -0.045 });
  const pairW = function () { return ms + gapOf(ms) + $.measure(name, nf); };
  if (pairW() > A.w * 0.94) { const f = (A.w * 0.94) / pairW(); ms *= f; nf = Object.assign({}, nf, { size: nf.size * f }); }
  const nw = $.measure(name, nf), lw = ms + gapOf(ms) + nw, lx = W / 2 - lw / 2;
  const lay = tag ? setHeadline($, tag, { x: W / 2, size: (A.tall ? 62 : 64) * k, maxW: A.w * 0.92, lines: 2, ls: -0.02 }) : null;
  const uf = Object.assign({}, $.font("mono"), { size: (A.tall ? 44 : 42) * k });
  const total = ms + (lay ? 60 * k + lay.h : 0) + (url ? 54 * k + uf.size : 0), top = H / 2 - total / 2, mcy = top + ms / 2;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, mcy / H], depth: "rings", strength: 0.6 + 0.5 * ease01($, t, tin, tin + 0.8) }));
  // The name comes out from behind the mark: the mark starts in the middle and makes room as the name appears.
  const q = ease01($, t, tin + 0.35, tin + 1.05, "expo"), mx = $.lerp(W / 2 - ms / 2, lx, q);
  const nx = mx + ms + gapOf(ms);
  $.enter(t, tin + 0.35, { dx: 200 });
  if (q > 0) s += M.part("name", { in: "none", out: "none" }, $.clip(nx - ms * 0.05, top - ms * 0.2, nw * q + ms * 0.1, ms * 1.4, 0, textMid($, name, Object.assign({}, nf, { x: nx, cy: mcy, fill: c.fg }))));
  let mark = logoMark($, "logo", name, mx + ms / 2, mcy, ms);
  if (!($.media && $.media.logo)) {
    const sw = $.seg(t, tin + 1.2, tin + 1.8);
    if (sw > 0 && sw < 1) mark += $.clip(mx, mcy - ms / 2, ms, ms, ms * 0.26, $.rect(mx - ms * 0.4 + sw * ms * 1.8 - ms * 0.14, mcy - ms, ms * 0.28, ms * 2, { fill: "#FFFFFF", op: 0.32, transform: "rotate(20 " + $.fx(mx + ms / 2) + " " + $.fx(mcy) + ")" }));
  }
  s += M.part("mark", { at: tin, in: "pop", dur: 0.55, ease: "spring(2.2, 6.5)", box: { x: mx, y: top, w: ms, h: ms } }, mark);
  let y = top + ms;
  if (lay) {
    y += 60 * k;
    lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += y; }); });
    s += drawHeadline($, M, "tagline", lay, tin + 1.0, { stagger: 0.07 });
    y += lay.h;
  }
  if (url) s += M.text("url", Object.assign({ at: tin + 1.6, in: "fade", dur: 0.45 }, uf, { x: W / 2, y: y + 54 * k, anchor: "middle", fill: c.mute }), url);
  return s;
}

function sound($) {
  const tin = $.beat("in", 0.15);
  return { cues: [{ at: tin, kind: "hit", level: 0.9 }, { at: tin + 0.35, kind: "whoosh", dur: 0.6, level: 0.8 }, { at: tin + 1.0, kind: "shimmer", dur: 1.4, level: 0.6 }, { at: tin + 1.6, kind: "ding", note: "D5", level: 0.4 }], auto: false };
}
