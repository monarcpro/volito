function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.15);
  const cards = (p.cards || []).map(function (r) { return String(r && typeof r === "object" ? r[Object.keys(r)[0]] : r); }).filter(Boolean);
  const n = cards.length, cw = Math.min(A.w * (A.wide ? 0.3 : 0.62), 560 * k), ch = cw * 1.18, gap = cw * 0.1, cy = H / 2;
  const swipes = Math.min(n - 1, Math.round(p.swipes)), each = 1.25, t0 = tin + 0.8;
  // The rail's place, in cards: each swipe is a drag (the finger's 55%), a carry and an overshoot back onto the card.
  let at = 0, touch = null;
  for (let i = 0; i < swipes; i++) {
    const ts = t0 + i * each;
    if (t < ts) break;
    const u = (t - ts) / 0.95;
    if (u >= 1) { at = i + 1; continue; }
    const drag = Math.min(1, u / 0.3), carry = $.clamp((u - 0.3) / 0.7);
    at = i + 0.55 * (1 - Math.pow(1 - drag, 2)) + 0.45 * (1 - Math.exp(-6 * carry) * Math.cos(carry * 9)) * (u > 0.3 ? 1 : 0);
    if (u < 0.3) touch = [W / 2 + cw * 0.36 - drag * cw * 0.6, cy + ch * 0.2, 1];
    else if (u < 0.42) touch = [W / 2 + cw * 0.36 - cw * 0.6, cy + ch * 0.2, 1 - (u - 0.3) / 0.12];
    if (u < 0.05) $.enter(t, ts, { dx: cw });
  }
  let rail = "";
  const f = Object.assign({}, $.font("display"), { size: cw * 0.13 }), nf = Object.assign({}, $.font("mono"), { size: cw * 0.06, weight: 700 });
  for (let i = 0; i < n; i++) {
    const off = i - at, x = W / 2 + off * (cw + gap) - cw / 2, near = Math.max(0, 1 - Math.abs(off));
    if (x > W + 20 || x + cw < -20) continue;
    const sc = 0.9 + 0.1 * near, tint = [c.accent, c.accent2, c.fg][i % 3];
    let card = $.rect(x, cy - ch / 2, cw, ch, { r: cw * 0.08, fill: c.surface, stroke: near > 0.6 ? c.accent : c.line, sw: (1.5 + 1.5 * near) * k, shadow: "lg" });
    card += $.rect(x + cw * 0.08, cy - ch / 2 + cw * 0.08, cw * 0.84, ch * 0.5, { r: cw * 0.05, fill: $.mix(c.surface, tint, 0.26) });
    card += $.icon(["reel", "msg", "sparkle", "mic", "upload", "layers", "star", "bolt"][i % 8], x + cw / 2 - cw * 0.11, cy - ch / 2 + cw * 0.08 + ch * 0.25 - cw * 0.11, cw * 0.22, { color: $.rgba(c.fg, 0.6), sw: 2 });
    // A card the frame crops keeps its picture and drops its words: half a word reads as a mistake.
    if (x >= 0 && x + cw <= W) {
      card += $.text("0" + (i + 1), Object.assign({}, nf, { x: x + cw * 0.1, y: cy + ch * 0.16, fill: c.mute }));
      card += $.text(cards[i], Object.assign({}, fitFont($, cards[i], "display", f.size, cw * 0.8), { x: x + cw * 0.1, y: cy + ch * 0.25, fill: c.fg }));
    } else card += $.rect(x + cw * 0.1, cy + ch * 0.2, cw * 0.5, cw * 0.06, { r: cw * 0.03, fill: $.rgba(c.fg, 0.14) }) + $.rect(x + cw * 0.1, cy + ch * 0.3, cw * 0.34, cw * 0.06, { r: cw * 0.03, fill: $.rgba(c.fg, 0.09) });
    // The cards either side step back: smaller, and a veil of the ground's dark over them (never see-through).
    card += $.rect(x, cy - ch / 2, cw, ch, { r: cw * 0.08, fill: $.rgba("#000000", 0.34 * (1 - near)) });
    rail += '<g transform="' + $.tf({ s: sc, ox: x + cw / 2, oy: cy }) + '">' + card + "</g>";
  }
  let s = M.part("rail", { at: tin, "in": "rise", distance: 50, dur: 0.6, out: "fade", box: { x: W / 2 - cw / 2, y: cy - ch / 2, w: cw, h: ch } }, rail);
  if (touch) s += M.part("touch", { "in": "none", out: "fade" }, $.circle(touch[0], touch[1], 36 * k, { fill: $.rgba(c.fg, 0.24 * touch[2]), stroke: $.rgba(c.fg, 0.6 * touch[2]), sw: 3 * k }));
  // Where you are in the rail.
  let dots = "";
  for (let i = 0; i < n; i++) { const on = Math.max(0, 1 - Math.abs(i - at)); dots += $.rect(W / 2 - (n * 26 * k) / 2 + i * 26 * k + 6 * k - 8 * k * on, cy + ch / 2 + 44 * k, 14 * k + 16 * k * on, 14 * k, { r: 7 * k, fill: on > 0.5 ? c.accent : $.rgba(c.fg, 0.3) }); }
  return s + M.part("rail", { at: tin + 0.3, "in": "fade", dur: 0.4, out: "fade", box: { x: W / 2 - 80 * k, y: cy + ch / 2 + 44 * k, w: 160 * k, h: 14 * k } }, dots);
}
