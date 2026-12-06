// The product arrives: the light comes up, its mark pops in with a ring, the name rises and the tagline follows.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tPop = $.beat("pop", 0.65);
  const name = $.case(String(p.name || "")), tag = String(p.tagline || "").trim(), kick = String(p.kicker || "").trim();
  const ms = (A.tall ? 200 : 184) * k, ks = 32 * k;
  const nf = fitFont($, name, "display", (A.tall ? 160 : 180) * k, A.w * 0.94, { ls: -0.045 });
  const lay = tag ? setHeadline($, tag, { x: W / 2, size: (A.tall ? 60 : 62) * k, maxW: A.w * 0.92, lines: 2, ls: -0.02 }) : null;
  const kH = kick ? ks + 50 * k : 0, cap = capSize($, nf);
  const total = kH + ms + 60 * k + cap + (lay ? 52 * k + lay.h : 0);
  let y = H / 2 - total / 2;
  const mcy = y + kH + ms / 2;
  // The light comes up with the mark.
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, mcy / H], depth: "rings", strength: 0.5 + 0.65 * ease01($, t, tPop - 0.1, tPop + 0.7) }));
  if (kick) { const e = eyebrow($, kick, W / 2, y, { size: ks }); s += M.part("kicker", { at: tin, in: "fade", dur: 0.4, box: { x: e.x, y: y, w: e.w, h: e.h } }, e.m); }
  // Rings open from the mark as it lands.
  for (let i = 0; i < 2; i++) {
    const rp = $.seg(t, tPop + i * 0.14, tPop + 0.8 + i * 0.14);
    if (rp > 0 && rp < 1) s += $.circle(W / 2, mcy, ms * (0.55 + 1.5 * $.E.out3(rp)), { stroke: c.accent, sw: 3 * k * (1 - rp), op: 0.6 * (1 - rp), fill: "none" });
  }
  let mark = logoMark($, "logo", name, W / 2, mcy, ms);
  // A light crosses the monogram once it has settled (a picture of a logo keeps its own surface).
  if (!($.media && $.media.logo)) {
    const sw = $.seg(t, tPop + 0.75, tPop + 1.35);
    if (sw > 0 && sw < 1) mark += $.clip(W / 2 - ms / 2, mcy - ms / 2, ms, ms, ms * 0.26, $.rect(W / 2 - ms * 0.9 + sw * ms * 1.8 - ms * 0.14, mcy - ms, ms * 0.28, ms * 2, { fill: "#FFFFFF", op: 0.32, transform: "rotate(20 " + $.fx(W / 2) + " " + $.fx(mcy) + ")" }));
  }
  s += M.part("mark", { at: tPop, in: "pop", dur: 0.6, ease: "spring(2.2, 6.5)", box: { x: W / 2 - ms / 2, y: mcy - ms / 2, w: ms, h: ms } }, mark);
  y += kH + ms + 60 * k;
  const letters = Array.from(name).length, tName = tPop + 0.2;
  s += M.text("name", Object.assign({ at: tName, in: "rise", split: "letters", stagger: 0.035, distance: 34, dur: 0.5 }, nf, { x: W / 2, y: capTopY($, nf, y), anchor: "middle", fill: c.fg }), name);
  if (lay) {
    const ly = y + cap + 52 * k;
    lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += ly; }); });
    s += drawHeadline($, M, "tagline", lay, tName + letters * 0.035 + 0.25, { stagger: 0.07 });
  }
  return s;
}

function sound($) {
  const tPop = $.beat("pop", 0.65);
  return { cues: [{ at: Math.max(0, tPop - 0.6), kind: "riser", dur: 0.6, level: 0.8 }, { at: tPop, kind: "hit", level: 1.1 }, { at: tPop + 0.05, kind: "shimmer", dur: 1.4, level: 0.7 }, { at: tPop + 0.22, kind: "type", dur: 0.4, level: 0.4 }], auto: false };
}
