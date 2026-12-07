function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3), left = p.align === "left";
  let s = litGround(M, $, t, left ? { x: 0.3 } : {});
  const mul = p.size === "small" ? 0.72 : p.size === "large" ? 1.25 : 1;
  const maxW = A.w * (A.wide ? 0.8 : 0.94), x = left ? W / 2 - maxW / 2 : W / 2;
  const fit = fitLines($, $.case(p.text), Object.assign({}, $.font("display"), { ls: -0.03 }), maxW, Math.min(A.h * 0.24, 176 * k) * mul, 40 * k, 4);
  const lh = 1.08, f = fit.font, bh = fit.size * (1 + (fit.lines.length - 1) * lh);
  const kick = String(p.kicker || "").trim(), ks = 30 * k, kgap = kick ? ks * 2.1 : 0;
  const y0 = H / 2 - (bh + kgap) / 2 + kgap;
  if (kick) { const kl = kickerLabel($, kick, x, y0 - kgap, { anchor: left ? "start" : "middle", size: ks }); s += M.part("kicker", { at: tin - 0.15, in: "fade", dur: 0.5, out: "fade", box: { x: kl.x, y: y0 - kgap, w: kl.w, h: kl.h } }, kl.m); }
  const base = Object.assign({}, f, { x: x, y: y0, lh: lh, anchor: left ? "start" : "middle", fill: c.fg });
  const body = fit.lines.join("\n"), n = body.replace(/\s/g, "").length || 1;
  const mv = p.move;
  if (mv === "tracking") {
    // The letters start spread wide and close in to the brand's own spacing.
    const e = $.E.out3($.seg(t, tin, tin + 1.1)), lay = M.layout(body, base, "lines");
    const m = $.text(body, Object.assign({}, base, { ls: $.lerp(0.34, f.ls || 0, e), op: $.seg(t, tin, tin + 0.5) }));
    return s + M.part("text", { in: "none", out: "fade", box: lay.box }, '<g transform="translate(0 ' + $.fx(18 * k * (1 - e)) + ')">' + m + "</g>");
  }
  const MV = {
    "blur": { split: "words", "in": "blur", stagger: 0.09, dur: 0.75 },
    "soft-blur": { split: "words", "in": "rise", blur: true, distance: 26, stagger: 0.08, dur: 0.7, ease: "out" },
    "focus": { "in": "blur", intensity: 2, dur: 1.25, ease: "out", out: "blur", outDur: 0.45 },
    "blur-out-up": { split: "words", "in": "fade", stagger: 0.06, dur: 0.4, out: "drop", outDur: 0.5, blur: true, distance: 60 },
    "letters-up": { split: "letters", "in": "rise", distance: fit.size * 0.95, stagger: Math.min(0.035, 0.7 / n), dur: 0.6, ease: "expo", out: "fade" },
    "letters-down": { split: "letters", "in": "drop", distance: fit.size * 0.8, stagger: Math.min(0.05, 0.9 / n), dur: 0.5, ease: "out", out: "fade" },
    "lines-slide": { split: "lines", "in": "slide", from: "left", distance: 140, stagger: 0.16, dur: 0.6, ease: "expo", out: "slide", outFrom: "right" },
    "crossfade": { split: "words", "in": "float", distance: 12, stagger: 0.14, dur: 0.9, ease: "calm" },
    "fade-up": { split: "words", "in": "rise", distance: 34, stagger: 0.1, dur: 0.6, ease: "out" },
    "stagger": { split: "words", "in": "tilt", stagger: 0.08, dur: 0.6, ease: "back" },
    "rise": { split: "words", "in": "rise", blur: true, distance: 46, stagger: 0.08, dur: 0.65, ease: "out" },
  };
  const m = M.text("text", Object.assign({ at: tin, out: "fade" }, MV[mv] || MV.blur, base), body);
  // Letters that rise come up from behind their own line.
  if (mv === "letters-up") {
    const lay = M.layout(body, base, "lines");
    lay.units.forEach(function (u) { s += $.clip(0, u.y - fit.size * 0.12, W, fit.size * 1.16, 0, M.text("text", Object.assign({ at: tin + u.line * 0.12, out: "fade" }, MV[mv], f, { x: u.x, y: u.y, fill: c.fg }), u.text)); });
    return s;
  }
  return s + m;
}
