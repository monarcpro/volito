function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.15);
  const cols = Math.round(p.columns), rows = Math.round(p.rows);
  const cw = Math.min(A.w * (A.wide ? 0.56 : 0.94), A.h * (A.tall ? 0.5 : 0.82) * (cols / rows) * 0.92), pad = cw * 0.04, head = 70 * k;
  const gap = cw * 0.022, tile = (cw - pad * 2 - gap * (cols - 1)) / cols, ch = head + pad + rows * tile + (rows - 1) * gap + pad;
  const cx = W / 2 - cw / 2, cy = H / 2 - ch / 2, gx = cx + pad, gy = cy + head + pad;
  const tf = { size: 30 * k, weight: 700 };
  let card = $.rect(cx, cy, cw, ch, { r: 22 * k, fill: c.surface, stroke: c.line, sw: 1.5 * k, shadow: "lg" });
  card += textMid($, String(p.title || ""), Object.assign({}, tf, { x: cx + pad, cy: cy + head / 2 + pad * 0.3, fill: c.fg }));
  // The drag: from above-left of the first tile to past the last but one column, eased like a hand.
  const t0 = tin + 0.9, t1 = t0 + 1.7, a = [gx - tile * 0.18, gy - tile * 0.16], b = [gx + Math.max(1, cols - 2) * (tile + gap) + tile * 0.55, gy + Math.max(1, rows - 2) * (tile + gap) + tile * 0.6];
  const u = $.E.inOut3($.seg(t, t0, t1)), pos = t < t0 ? glide($, t, tin + 0.15, t0 - 0.1, [cx + cw * 0.9, cy + ch + 80 * k], a, 0.14) : [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  const sel = { x: a[0], y: a[1], w: Math.max(0, pos[0] - a[0]), h: Math.max(0, pos[1] - a[1]) }, held = t >= t0;
  let n = 0;
  const tones = [0.34, 0.2, 0.46, 0.27, 0.4, 0.16];
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    const x = gx + i * (tile + gap), y = gy + r * (tile + gap), idx = r * cols + i;
    card += $.rect(x, y, tile, tile, { r: 12 * k, fill: $.mix(c.surface, idx % 3 === 0 ? c.accent : idx % 3 === 1 ? c.accent2 : c.fg, tones[idx % tones.length]) });
    card += $.icon(["image", "mountain", "camera", "video"][idx % 4], x + tile * 0.34, y + tile * 0.34, tile * 0.32, { color: $.rgba(c.fg, 0.35), sw: 2 });
    const touch = held && x < sel.x + sel.w && y < sel.y + sel.h;
    if (touch) {
      n++;
      // The moment the box reached this tile, worked back from the drag's curve.
      const need = Math.max((x - a[0]) / (b[0] - a[0]), (y - a[1]) / (b[1] - a[1]));
      let lo = 0, hi = 1; for (let q = 0; q < 14; q++) { const mid = (lo + hi) / 2; if ($.E.inOut3(mid) < need) lo = mid; else hi = mid; }
      const at = t0 + lo * (t1 - t0), pop = $.clamp($.spring(t - at, 2.6, 7), 0, 1.2);
      card += $.rect(x, y, tile, tile, { r: 12 * k, fill: $.rgba(c.accent, 0.18), stroke: c.accent, sw: 4 * k });
      const br = tile * 0.13, bx = x + tile - br * 1.5, by = y + br * 1.5;
      card += '<g transform="' + $.tf({ s: pop, ox: bx, oy: by }) + '">' + $.circle(bx, by, br, { fill: c.accent }) + $.path("M" + $.fx(bx - br * 0.45) + " " + $.fx(by) + "L" + $.fx(bx - br * 0.1) + " " + $.fx(by + br * 0.36) + "L" + $.fx(bx + br * 0.48) + " " + $.fx(by - br * 0.34), { stroke: $.on(c.accent), sw: br * 0.26 }) + "</g>";
      $.pop(t, at);
    }
  }
  let s = M.part("card", { at: tin, "in": "rise", distance: 40, dur: 0.6, out: "fade", box: { x: cx, y: cy, w: cw, h: ch } }, card);
  // The count, top right of the card.
  const pf = { size: 26 * k, weight: 700 }, label = n + " " + String(p.pill || ""), pw = $.measure(label, pf) + 40 * k, ph = 48 * k;
  if (n > 0) s += M.part("pill", { at: t0 + 0.2, "in": "pop", dur: 0.4, out: "fade", box: { x: cx + cw - pad - pw, y: cy + head / 2 + pad * 0.3 - ph / 2, w: pw, h: ph } }, $.rect(cx + cw - pad - pw, cy + head / 2 + pad * 0.3 - ph / 2, pw, ph, { r: ph / 2, fill: c.accent }) + textMid($, label, Object.assign({}, pf, { x: cx + cw - pad - pw / 2, cy: cy + head / 2 + pad * 0.3, anchor: "middle", fill: $.on(c.accent) })));
  let mq = "";
  if (held && t < t1 + 0.5) mq += $.rect(sel.x, sel.y, sel.w, sel.h, { r: 4 * k, fill: $.rgba(c.accent, 0.14), stroke: c.accent, sw: 2.5 * k, op: 1 - $.seg(t, t1 + 0.25, t1 + 0.5) });
  const away = t > t1 + 0.3 ? glide($, t, t1 + 0.3, t1 + 1.1, b, [cx + cw + 120 * k, cy + ch * 0.9], 0.1) : pos;
  mq += pointer($, away[0], away[1], 52 * k, { press: held && t < t1 + 0.15 ? 1 : 0 });
  return s + M.part("marquee", { at: tin + 0.1, "in": "fade", dur: 0.2, out: "fade" }, mq);
}
