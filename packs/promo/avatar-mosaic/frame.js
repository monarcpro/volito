function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.2);
  let s = M.part("ground", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: c.bg }));
  // The wall: rows of tiles sliding opposite ways across the top of the frame.
  const names = (p.names || []).map(function (r) { return String(r.name); }), rowsN = A.tall ? 4 : 3, th = (H * (A.tall ? 0.5 : 0.56)) / rowsN, gap = 14 * k, tw = th - gap, tones = [c.accent, c.accent2, c.green, $.mix(c.accent, c.accent2, 0.5), $.mix(c.accent, "#000000", 0.25), $.mix(c.accent2, "#FFFFFF", 0.25)];
  let wall = "";
  for (let r = 0; r < rowsN; r++) {
    const dir = r % 2 ? 1 : -1, off = (((t * 34 * k * dir + r * 97) % th) + th) % th, n = Math.ceil(W / th) + 2, shift = Math.floor((t * 34 * k * dir + r * 97) / th);
    for (let i = -1; i < n; i++) {
      const idx = (((i - shift * 1 + r * 3) % 1000) + 1000) % 1000, x = i * th + off, y = r * th + gap / 2, nm = names[idx % Math.max(1, names.length)] || "", img = "image" + ((idx % 6) + 1), tone = tones[idx % tones.length];
      if (x + tw < 0 || x > W) continue;
      wall += $.media && $.media[img] ? $.image(img, x, y, tw, tw, { r: tw * 0.2, fit: "cover" }) : $.rect(x, y, tw, tw, { r: tw * 0.2, fill: tone }) + $.circle(x + tw / 2, y + tw * 0.4, tw * 0.17, { fill: $.on(tone), op: 0.85 }) + '<path d="M' + $.fx(x + tw * 0.2) + " " + $.fx(y + tw * 0.92) + "C" + $.fx(x + tw * 0.2) + " " + $.fx(y + tw * 0.58) + " " + $.fx(x + tw * 0.8) + " " + $.fx(y + tw * 0.58) + " " + $.fx(x + tw * 0.8) + " " + $.fx(y + tw * 0.92) + 'Z" fill="' + $.on(tone) + '" opacity="0.85"/>';
    }
  }
  s += M.part("mosaic", { at: tin - 0.1, in: "fade", dur: 0.7, out: "none", vary: false }, wall, $.rect(0, 0, W, H * 0.7, { fill: $.gradient([[0, c.bg, 0.1], [0.55, c.bg, 0.55], [0.92, c.bg, 1]], { angle: 180 }) }));
  // The offer.
  const head = $.case(String(p.headline || "")), fit = fitLines($, head, Object.assign({}, $.font("display"), { ls: -0.03 }), A.w * 0.94, (A.tall ? 150 : 130) * k, 56 * k, A.tall ? 4 : 2), f = fit.font, lh = 1.02, bh = fit.lines.length * f.size * lh;
  const bf = Object.assign({}, $.font("text"), { size: 34 * k, weight: 700 }), btn = String(p.button || ""), bwid = btn ? $.measure(btn, bf) + 90 * k : 0, call = String(p.callout || ""), cs = 30 * k, sz = call ? $.chip.size(call, { size: cs }) : { w: 0, h: 0 };
  const total = 50 * k + bh + (call ? sz.h + 34 * k : 0) + (btn ? 84 * k + 30 * k : 0), y0 = Math.max(H * (A.tall ? 0.44 : 0.4), A.y + A.h - total);
  if (p.kicker) { const kf = Object.assign({}, $.font("mono"), { size: 26 * k, ls: 0.14 }); s += M.part("kicker", { at: tin + 0.1, in: "fade", dur: 0.4, out: "fade" }, $.rect(A.x, y0 + 5 * k, 14 * k, 14 * k, { r: 3 * k, fill: c.accent }), $.text(String(p.kicker).toUpperCase(), Object.assign({}, kf, { x: A.x + 28 * k, y: y0 - 2 * k, fill: c.mute }))); }
  s += M.text("headline", Object.assign({ at: tin + 0.25, in: "rise", split: "words", stagger: 0.06, distance: 30, dur: 0.6, out: "fade" }, f, { x: A.x, y: y0 + 50 * k, lh: lh, fill: c.fg }), fit.lines.join("\n"));
  let y = y0 + 50 * k + bh + 26 * k;
  if (call) { s += M.part("callout", { at: tin + 0.8, in: "pop", origin: "left", out: "fade", box: { x: A.x, y: y, w: sz.w, h: sz.h } }, $.chip(call, A.x, y, { size: cs, fill: c.accent2, color: $.on(c.accent2) })); y += sz.h + 30 * k; }
  if (btn) s += M.part("button", { at: tin + 1.05, in: "rise", distance: 20, out: "fade", box: { x: A.x, y: y, w: bwid, h: 84 * k } }, $.rect(A.x, y, bwid, 84 * k, { r: 42 * k, fill: c.accent }), $.text(btn, Object.assign({}, bf, { x: A.x + bwid / 2, y: midY($, bf, y + 42 * k), anchor: "middle", fill: $.on(c.accent) })));
  return s;
}
