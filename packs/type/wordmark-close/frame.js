function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3);
  let s = litGround(M, $, t);
  const name = $.case(p.wordmark), tag = String(p.tagline || ""), url = String(p.url || "").toUpperCase();
  const maxW = A.w * (A.wide ? 0.78 : 0.92);
  const dot = p.period ? "." : "";
  const f = fitFont($, name + dot, "display", Math.min(A.h * 0.26, 230 * k), maxW, { ls: -0.045 });
  const tf = fitFont($, tag, "text", 40 * k, maxW, { weight: 500 });
  const uf = fitFont($, url, "mono", 26 * k, maxW / 1.3, { ls: 0.2 });
  const g1 = f.size * 0.3, g2 = 34 * k;
  const total = capSize($, f) + (tag ? g1 + capSize($, tf) : 0) + (url ? g2 + capSize($, uf) : 0);
  let y = H / 2 - total / 2;
  const nw = $.measure(name, f), dw = dot ? $.measure(dot, f) : 0, x0 = W / 2 - (nw + dw) / 2, n = Array.from(name).length || 1;
  const st = Math.min(0.07, 0.6 / n), tDot = tin + n * st + 0.35;
  s += M.text("wordmark", Object.assign({ at: tin, "in": "rise", split: "letters", stagger: st, dur: 0.6, distance: f.size * 0.5, ease: "expo", out: "none" }, f, { x: x0, y: capTopY($, f, y), fill: c.fg }), name);
  if (dot) s += M.part("period", { at: tDot, "in": "drop", distance: f.size * 0.7, dur: 0.5, ease: "bounce", out: "none", box: { x: x0 + nw, y: capTopY($, f, y), w: dw, h: f.size } }, $.text(dot, Object.assign({}, f, { x: x0 + nw, y: capTopY($, f, y), fill: accentInk($) })));
  y += capSize($, f);
  if (tag) { y += g1; s += M.text("tagline", Object.assign({ at: tDot + 0.3, "in": "rise", distance: 18, dur: 0.7, ease: "out", out: "none" }, tf, { x: W / 2, y: capTopY($, tf, y), anchor: "middle", fill: c.fg }), tag); y += capSize($, tf); }
  if (url) { y += g2; s += M.text("url", Object.assign({ at: tDot + 0.6, "in": "fade", dur: 0.8, out: "none" }, uf, { x: W / 2, y: capTopY($, uf, y), anchor: "middle", fill: c.mute }), url); }
  return s;
}
function sound($) {
  const tin = $.beat("in", 0.3), n = Array.from(String($.data.wordmark || "")).length || 1, tDot = tin + n * Math.min(0.07, 0.6 / n) + 0.35;
  return { cues: [{ at: tin - 0.1, kind: "riser", dur: tDot - tin + 0.1, level: 0.6 }, { at: tDot + 0.28, kind: "hit", level: 0.9 }, { at: tDot + 0.3, kind: "shimmer", dur: 1.4, level: 0.5 }], bed: true };
}
