// Type the address: a big address bar, the address typing itself, Enter pressed, a note for the last doubt.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tType = $.beat("type", 0.7);
  const url = String(p.url || ""), line = String(p.line || "").trim(), note = String(p.note || "").trim();
  const cps = 15, tEnter = tType + url.length / cps + 0.3;
  const lf = Object.assign({}, $.font("text"), { size: (A.tall ? 50 : 54) * k, weight: 500 });
  // The bar: as wide as the safe area allows, the address as large as fits beside the lock and the key.
  const bw = Math.min(A.w, 1500 * k), bh = (A.tall ? 150 : 164) * k, key = bh * 0.56, pad = bh * 0.34, lock = bh * 0.3;
  const uf = fitFont($, url, "mono", bh * 0.42, bw - pad * 2 - lock - bh * 0.22 - key - bh * 0.2, { weight: 700 });
  const nf = Object.assign({}, $.font("text"), { size: (A.tall ? 40 : 38) * k, weight: 500 });
  const total = (line ? lf.size + 50 * k : 0) + bh + (note ? 50 * k + nf.size : 0), top = H / 2 - total / 2;
  const by = top + (line ? lf.size + 50 * k : 0), bx = W / 2 - bw / 2, cy = by + bh / 2;
  const lit = ease01($, t, tEnter, tEnter + 0.35);
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, cy / H], depth: "beams", strength: 0.9 + 0.3 * lit }));
  if (line) s += M.text("line", Object.assign({ at: tin, in: "rise", distance: 18, dur: 0.5 }, lf, { x: W / 2, y: top, anchor: "middle", fill: c.mute }), line);
  let bar = $.rect(bx, by, bw, bh, { r: bh / 2, fill: c.surface, stroke: $.mix($.c.surface, c.accent, 0.3 + 0.7 * lit), sw: (2 + 2 * lit) * k, shadow: "lg" });
  bar += $.icon("lock", bx + pad, cy - lock / 2, lock, { color: lit > 0.5 ? c.green : c.mute, sw: 2.2 });
  const tx = bx + pad + lock + bh * 0.22, shown = $.typed(t, tType, url, cps);
  if (shown) bar += textMid($, shown, Object.assign({}, uf, { x: tx, cy: cy, fill: c.fg }));
  if (t >= tType - 0.2 && t < tEnter && (shown.length < url.length || Math.floor(t * 2.2) % 2 === 0)) bar += $.rect(tx + $.measure(shown, uf) + uf.size * 0.08, cy - uf.size * 0.5, Math.max(2, uf.size * 0.08), uf.size, { fill: c.accent });
  // The Enter key at the bar's end: it gives when pressed and takes the accent.
  const kx = bx + bw - (bh - key) / 2 - key, ky = cy - key / 2, press = $.bump(t, tEnter, 0.06, 0.22);
  $.pop(t, tEnter);
  bar += '<g transform="' + $.tf({ s: 1 - 0.1 * press, ox: kx + key / 2, oy: cy }) + '">' + $.rect(kx, ky, key, key, { r: key * 0.28, fill: $.mix(c.surface, c.accent, 0.18 + 0.82 * lit), stroke: $.rgba(c.fg, 0.16), sw: 1.5 * k }) + $.path("M" + $.fx(kx + key * 0.68) + " " + $.fx(ky + key * 0.34) + "V" + $.fx(ky + key * 0.58) + "H" + $.fx(kx + key * 0.32) + "M" + $.fx(kx + key * 0.43) + " " + $.fx(ky + key * 0.47) + "L" + $.fx(kx + key * 0.32) + " " + $.fx(ky + key * 0.58) + "L" + $.fx(kx + key * 0.43) + " " + $.fx(ky + key * 0.69), { stroke: lit > 0.5 ? $.on(c.accent) : c.mute, sw: Math.max(3, key * 0.07) }) + "</g>";
  s += M.part("bar", { at: tin + 0.15, in: "rise", distance: 40, dur: 0.6, ease: "expo", box: { x: bx, y: by, w: bw, h: bh } }, bar);
  if (note) s += M.text("note", Object.assign({ at: tEnter + 0.3, in: "rise", distance: 14, dur: 0.45 }, nf, { x: W / 2, y: by + bh + 50 * k, anchor: "middle", fill: c.mute }), note);
  return s;
}
