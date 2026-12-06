// A headline that rises line by line from behind its own edge; a marker draws under the accent words.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.15);
  const eb = String(p.eyebrow || "").trim(), sub = String(p.sub || "").trim();
  const lay = setHeadline($, p.headline, { x: W / 2, size: (A.tall ? 132 : A.square ? 124 : 156) * k, maxW: A.w * 0.98, lines: A.wide ? 2 : 4, lh: 1.02 });
  const sf = Object.assign({}, $.font("text"), { size: (A.tall ? 46 : 50) * k, weight: 500 });
  const sl = sub ? $.wrap(sub, A.w * 0.86, sf).slice(0, 2) : [];
  const ebS = (A.tall ? 34 : 32) * k, lineH = lay.size * 1.02, ebH = eb ? ebS + 58 * k : 0, subH = sl.length ? 56 * k + sl.length * sf.size * 1.3 : 0;
  const top = H / 2 - (ebH + lay.h + subH) / 2 + ebH;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.4], depth: "beams" }));
  if (eb) { const e = eyebrow($, eb, W / 2, top - ebH, { size: ebS }); s += M.part("eyebrow", { at: tin, in: "fade", dur: 0.4, box: { x: e.x, y: top - ebH, w: e.w, h: e.h } }, e.m); }
  // Each line sits in its own window and comes up from below its edge.
  let landed = tin;
  lay.lines.forEach(function (ln, i) {
    const at = tin + 0.1 + i * 0.13, q = ease01($, t, at, at + 0.75, "expo");
    landed = at + 0.75;
    $.enter(t, at, { dy: 60 });
    let words = "";
    ln.words.forEach(function (w) { words += $.text(w.text, Object.assign({}, w.font, { x: w.x, y: top + w.y, fill: w.fill })); });
    const x0 = ln.words[0].x, y0 = top + ln.y;
    s += M.part("headline", { in: "none", out: "none" }, $.clip(x0 - lay.size * 0.1, y0 - lay.size * 0.08, ln.w + lay.size * 0.2, lineH * 1.14, 0, '<g transform="translate(0 ' + n5((1 - q) * lineH * 1.15) + ')">' + words + "</g>"));
    // The marker: under each run of accent words, once the line has landed.
    let run = null;
    ln.words.concat([{ accent: false }]).forEach(function (w) {
      if (w.accent) { run = run || { x0: w.x, x1: w.x + w.w }; run.x1 = w.x + w.w; return; }
      if (run) s += $.underline(t, landed + 0.05, run.x0, y0 + lay.size * 0.97, run.x1 - run.x0, { color: c.accent2, sw: Math.max(7 * k, lay.size * 0.05), dur: 0.45 });
      run = null;
    });
  });
  if (sl.length) s += M.text("sub", Object.assign({ at: landed - 0.1, in: "rise", split: "lines", distance: 16, dur: 0.5 }, sf, { x: W / 2, y: top + lay.h + 56 * k, anchor: "middle", fill: c.mute, lh: 1.3 }), sl.join("\n"));
  return s;
}
