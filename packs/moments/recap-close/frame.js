// The film's promises come back as ticked lines, and the button to act on them lands under the last.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.15);
  const points = rowsText(p.points, 4), n = points.length;
  if (!n) return "";
  const label = String(p.button || "").trim(), url = String(p.url || "").trim();
  // One size for every line (the longest sets it), the block as wide as its longest line so it sits in the middle.
  const base = Object.assign({}, $.font("display"), { ls: -0.03 });
  let size = (A.tall ? 76 : 84) * k, widest = 1;
  points.forEach(function (pt) { widest = Math.max(widest, $.measure(pt, Object.assign({}, base, { size: 100 })) / 100); });
  const r0 = 0.46, room = A.w * 0.98;
  size = Math.min(size, room / (widest + r0 * 2 + 0.5));
  const f = Object.assign({}, base, { size: size }), r = size * r0, rh = size * 1.62;
  const bw = widest * size + r * 2 + size * 0.5, x = W / 2 - bw / 2;
  const bs = (A.tall ? 58 : 60) * k, bsz = label ? $.button.size(label, { size: bs, icon: "arrowRight" }) : { w: 0, h: 0 };
  const uf = Object.assign({}, $.font("mono"), { size: (A.tall ? 44 : 42) * k });
  const total = n * rh + (label ? 56 * k + bsz.h : 0) + (url ? 40 * k + uf.size : 0), top = H / 2 - total / 2;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.42], depth: "arcs" }));
  points.forEach(function (text, i) {
    const at = tin + i * 0.42, cy = top + i * rh + rh / 2;
    const row = tickBadge($, t, at + 0.18, x + r, cy, r, c.accent) + textMid($, text, Object.assign({}, f, { x: x + r * 2 + size * 0.5, cy: cy, fill: c.fg }));
    s += M.part("points", { at: at, in: "rise", distance: 26, dur: 0.5, box: { x: x, y: cy - rh / 2, w: bw, h: rh } }, row);
  });
  const tBtn = tin + n * 0.42 + 0.25;
  let y = top + n * rh;
  if (label) {
    y += 56 * k;
    s += M.part("button", { at: tBtn, in: "pop", box: { x: W / 2 - bsz.w / 2, y: y, w: bsz.w, h: bsz.h } }, $.button(t, label, W / 2, y, { size: bs, fill: c.accent, icon: "arrowRight", anchor: "middle" }));
    y += bsz.h;
  }
  if (url) s += M.text("url", Object.assign({ at: tBtn + 0.25, in: "fade", dur: 0.4 }, uf, { x: W / 2, y: y + 40 * k, anchor: "middle", fill: c.mute }), url);
  return s;
}
