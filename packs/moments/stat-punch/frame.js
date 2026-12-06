// One number, huge: it counts up, lands with weight, and a line under it says what it measures.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tCount = $.beat("count", 0.45), tLand = Math.max(tCount + 0.3, $.beat("land", 1.6));
  const dec = Math.max(0, Math.min(2, Math.round(Number(p.decimals) || 0))), value = Number(p.value) || 0;
  const group = function (v) { const parts = v.toFixed(dec).split("."); parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ","); return parts.join("."); };
  const pre = String(p.prefix || ""), suf = String(p.suffix || "");
  // Sized from the final figure, so nothing shifts while it counts: the digits end where the unit starts.
  const disp = Object.assign({}, $.font("display"), { ls: -0.045 });
  const final = pre + group(value);
  const unitScale = suf.trim().length > 1 ? 0.42 : 0.62;
  const wAt = function (size) { return $.measure(final, Object.assign({}, disp, { size: size })) + (suf ? $.measure(suf, Object.assign({}, disp, { size: size * unitScale, ls: -0.02 })) : 0); };
  let size = Math.min(A.h * (A.tall ? 0.3 : 0.44), (A.tall ? 560 : 430) * k);
  const maxW = A.w * 0.94;
  if (wAt(size) > maxW) size *= maxW / wAt(size);
  const nf = Object.assign({}, disp, { size: size }), uf = Object.assign({}, disp, { size: size * unitScale, ls: -0.02 });
  const nw = $.measure(final, nf), uw = suf ? $.measure(suf, uf) : 0;
  const kicker = String(p.kicker || "").trim(), label = String(p.label || "").trim(), source = String(p.source || "").trim();
  const kf = Object.assign({}, $.font("text"), { size: (A.tall ? 46 : 54) * k, weight: 500 });
  const kl = kicker ? $.wrap(kicker, A.w * 0.9, kf).slice(0, 2) : [];
  const lay = label ? setHeadline($, label, { x: W / 2, size: (A.tall ? 72 : 84) * k, maxW: A.w * 0.94, lines: 2, ls: -0.025 }) : null;
  const kh = kl.length ? kl.length * kf.size * 1.25 + 26 * k : 0, lhgt = lay ? lay.h + 44 * k : 0;
  const total = kh + size * 0.86 + lhgt;
  let y = H / 2 - total / 2 - (source ? 20 * k : 0);
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.46], depth: "rings", strength: 0.85 + 0.4 * $.bump(t, tLand, 0.1, 0.9) }));
  if (kl.length) s += M.text("kicker", Object.assign({ at: tin, in: "rise", split: "lines", distance: 18, dur: 0.5 }, kf, { x: W / 2, y: y, anchor: "middle", fill: c.mute, lh: 1.25 }), kl.join("\n"));
  y += kh;
  // The number: right edge fixed where the unit begins, so growing digits never push the unit about.
  const left = W / 2 - (nw + uw) / 2, split = left + nw, ny = y - size * 0.1;
  const shown = pre + group($.lerp(0, value, $.E.out3($.seg(t, tCount, tLand))));
  const pulse = 1 + 0.045 * $.bump(t, tLand, 0.07, 0.34);
  $.counter(t, tCount, tLand, value, {});
  let num = $.text(shown, Object.assign({}, nf, { x: split, y: ny, anchor: "end", fill: c.fg }));
  if (suf) num += $.text(suf, Object.assign({}, uf, { x: split + size * 0.02, y: ny + size * (0.8 - 0.8 * unitScale), fill: c.accent }));
  s += M.part("number", { at: tCount - 0.15, in: "fade", dur: 0.25, box: { x: left, y: ny, w: nw + uw, h: size } }, '<g transform="' + $.tf({ s: pulse, ox: W / 2, oy: ny + size * 0.5 }) + '">' + num + "</g>");
  // Landing: a ring opens from the figure and a marker draws under it.
  const rp = $.seg(t, tLand, tLand + 0.7);
  if (rp > 0 && rp < 1) s += $.circle(W / 2, ny + size * 0.5, size * (0.5 + 1.1 * $.E.out3(rp)), { stroke: c.accent, sw: 3 * k * (1 - rp), op: 0.55 * (1 - rp), fill: "none" });
  s += $.underline(t, tLand + 0.08, left + nw * 0.04, ny + size * 0.93, nw * 0.92, { color: c.accent2, sw: Math.max(8 * k, size * 0.045), dur: 0.45 });
  y += size * 0.86 + 44 * k;
  if (lay) {
    lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += y; }); });
    s += drawHeadline($, M, "label", lay, tLand + 0.12, { stagger: 0.06 });
    y += lay.h;
  }
  if (source) {
    const sf = Object.assign({}, $.font("mono"), { size: 26 * k });
    s += M.text("source", Object.assign({ at: tLand + 0.9, in: "fade", dur: 0.4 }, sf, { x: W / 2, y: Math.min(A.y + A.h - sf.size, y + 40 * k), anchor: "middle", fill: c.mute }), source);
  }
  return s;
}
