function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3), sw = Math.min($.dur - 1, Math.max(tin + 0.5, $.beat("swap", p.swapAt)));
  let s = litGround(M, $, t);
  const a = $.case(p.from), b = $.case(p.to), maxW = A.w * (A.wide ? 0.84 : 0.94);
  const disp = Object.assign({}, $.font("display"), { ls: -0.03 });
  const fa = fitLines($, a, disp, maxW, Math.min(A.h * 0.24, 170 * k), 38 * k, 3), fb = fitLines($, b, disp, maxW, Math.min(A.h * 0.24, 170 * k), 38 * k, 3);
  const size = Math.min(fa.size, fb.size), f = Object.assign({}, disp, { size: size }), lh = 1.08;
  const la = $.wrap(a, maxW, f), lb = $.wrap(b, maxW, f);
  const top = function (lines) { return H / 2 - (size * (1 + (lines.length - 1) * lh)) / 2; };
  const kick = String(p.kicker || "").trim();
  if (kick) { const ky = Math.min(top(la), top(lb)) - 30 * k * 2.2, kl = kickerLabel($, kick, W / 2, ky); s += M.part("kicker", { at: tin - 0.15, in: "fade", dur: 0.5, out: "fade", box: { x: kl.x, y: ky, w: kl.w, h: kl.h } }, kl.m); }
  const A0 = Object.assign({}, f, { x: W / 2, y: top(la), lh: lh, anchor: "middle", fill: c.fg }), B0 = Object.assign({}, f, { x: W / 2, y: top(lb), lh: lh, anchor: "middle", fill: c.fg });
  const ta = la.join("\n"), tb = lb.join("\n"), mv = p.move;
  if (mv.indexOf("match-") === 0) {
    // Both lines ride one curve and change places at its fastest moment: a hard cut the eye reads as one move.
    const half = 0.42, u = $.seg(t, sw - half, sw + half), first = t < sw, q = first ? $.E.in3(u * 2) : 1 - $.E.out3((u - 0.5) * 2);
    const op = $.fadeIn(t, tin, 0.4) * (1 - $.seg(t, $.beat("out", -0.5), $.beat("out", -0.5) + 0.3));
    const txt = first ? ta : tb, base = first ? A0 : B0;
    let m;
    if (mv === "match-tracking") m = $.text(txt, Object.assign({}, base, { ls: (f.ls || 0) + 0.9 * q, op: 1 - 0.55 * q }));
    else if (mv === "match-slide") m = '<g transform="translate(' + $.fx((first ? -1 : 1) * W * 0.9 * q) + ' 0)">' + $.text(txt, base) + "</g>";
    else m = '<g transform="' + $.tf({ s: first ? 1 + 5 * q : 1 - 0.82 * q, ox: W / 2, oy: H / 2 }) + '">' + $.text(txt, Object.assign({}, base, { op: 1 - 0.5 * q })) + "</g>";
    const blur = mv === "match-slide" && q > 0.04 ? ' filter="url(#' + (function () { const id = $.uid("ms"); $.def('<filter id="' + id + '" filterUnits="userSpaceOnUse" x="' + $.fx(-W) + '" y="0" width="' + $.fx(W * 3) + '" height="' + H + '"><feGaussianBlur stdDeviation="' + $.fx(46 * k * q) + ' 0"/></filter>'); return id; })() + ')"' : "";
    return s + '<g opacity="' + $.fx(op) + '"' + blur + ">" + m + "</g>";
  }
  const size1 = size * 1.02;
  const OUT = { "axis-y": { split: "words", out: "drop", outDur: 0.34, outStagger: 0.04, distance: size1 * 0.7 }, "axis-z": { out: "push", outDur: 0.4 }, "blur-lift": { out: "blur", outDur: 0.4 }, "line-mask": { split: "lines", out: "drop", outDur: 0.5, distance: size1 * 1.1, oease: "expo" } }[mv];
  const IN = { "axis-y": { split: "words", "in": "rise", dur: 0.42, stagger: 0.05, distance: size1 * 0.7, ease: "expo" }, "axis-z": { "in": "zoom", dur: 0.5, ease: "expo" }, "blur-lift": { "in": "rise", blur: true, dur: 0.6, distance: 44, ease: "out" }, "line-mask": { split: "lines", "in": "rise", dur: 0.55, distance: size1 * 1.1, ease: "expo" } }[mv];
  const lead = mv === "line-mask" ? 0 : mv === "axis-z" ? 0.18 : 0.14;
  let ma = M.text("from", Object.assign({ at: tin, "in": "rise", dur: 0.6, distance: 30, outAt: sw }, OUT, A0), ta);
  let mb = M.text("to", Object.assign({ at: sw + lead, out: "fade" }, IN, B0), tb);
  if (mv === "line-mask") {
    // One window for both: the old line leaves through its top as the new one comes up from its bottom.
    const yT = Math.min(top(la), top(lb)) - size * 0.14, hT = Math.max(la.length, lb.length) * size * lh + size * 0.2;
    ma = $.clip(0, yT, W, hT, 0, ma); mb = $.clip(0, yT, W, hT, 0, mb);
    const want = String(p.underline || "").trim().toLowerCase();
    if (want) {
      const hit = M.layout(tb, B0, "words").units.filter(function (u) { return u.text.toLowerCase() === want || u.text.toLowerCase().replace(/[.,!?;:]+$/, "") === want.replace(/[.,!?;:]+$/, ""); })[0];
      if (hit) { const uy = hit.y + size * 1.04, uh = Math.max(6 * k, size * 0.07); mb += M.part("underline", { at: sw + 0.5, "in": "grow-x", origin: "left", dur: 0.5, ease: "expo", out: "fade", box: { x: hit.x, y: uy, w: hit.w, h: uh } }, $.rect(hit.x, uy, hit.w, uh, { r: uh / 2, fill: accentInk($) })); }
    }
  }
  return s + ma + mb;
}
