function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t);
  const ph = phases($, t), col = paints($, p.colors), n = Math.round(p.scraps), cols = Math.max(2, Math.round(Math.sqrt((n * W) / H))), rows = Math.ceil(n / cols), cw = W / cols, ch = H / rows;
  const tones = [col.cover, $.mix(col.cover, col.lead, 0.5), $.mix(col.cover, "#FFFFFF", 0.25), $.mix(col.cover, col.lead2, 0.4), $.mix(col.cover, "#000000", 0.16)];
  let s = "";
  for (let i = 0; i < cols * rows; i++) {
    // Each scrap overlaps its neighbours, so a tilted grid of them leaves no gaps.
    const cx = (i % cols + 0.5) * cw, cy = (Math.floor(i / cols) + 0.5) * ch, h1 = $.hash(i * 3.1 + 1), h2 = $.hash(i * 7.7 + 2), rot = (h1 - 0.5) * 22, w = cw * 1.5, h = ch * 1.5;
    const lag = h2 * 0.5, a = $.E.out3($.clamp((ph.cover - lag) / 0.5)), b = $.E.in3($.clamp((ph.uncover - (1 - h2) * 0.45) / 0.55));
    if (ph.before ? a <= 0 : b >= 1) continue;
    // In: dropped from above, turning into place. Out: off toward the nearest edge, turning on.
    const ang = Math.atan2(cy - H / 2, cx - W / 2) + (h1 - 0.5), dx = ph.before ? 0 : Math.cos(ang) * Math.max(W, H) * 0.9 * b, dy = ph.before ? -(1 - a) * H * 0.5 : Math.sin(ang) * Math.max(W, H) * 0.9 * b + b * b * H * 0.2;
    const r2 = rot + (ph.before ? (1 - a) * 40 * (h1 - 0.5) : b * 120 * (h2 - 0.5));
    let d = ""; const m = 18;
    for (let j = 0; j < m; j++) { const u = j / m, sidex = u < 0.25 ? -w / 2 + (u / 0.25) * w : u < 0.5 ? w / 2 : u < 0.75 ? w / 2 - ((u - 0.5) / 0.25) * w : -w / 2, sidey = u < 0.25 ? -h / 2 : u < 0.5 ? -h / 2 + ((u - 0.25) / 0.25) * h : u < 0.75 ? h / 2 : h / 2 - ((u - 0.75) / 0.25) * h, jit = ($.hash(i * 13 + j * 5.3) - 0.5) * 22 * k; d += (j ? "L" : "M") + $.fx(sidex + jit) + " " + $.fx(sidey + jit * 0.7); }
    s += '<g opacity="' + $.fx(ph.before ? Math.min(1, a * 3) : 1) + '" transform="translate(' + $.fx(cx + dx) + " " + $.fx(cy + dy) + ") rotate(" + $.fx(r2) + ')"><path d="' + d + 'Z" fill="#000000" opacity="0.18" transform="translate(' + $.fx(5 * k) + " " + $.fx(8 * k) + ')"/><path d="' + d + 'Z" fill="' + tones[i % tones.length] + '"/></g>';
  }
  if (ph.before && ph.cover > 0.985) s = $.rect(0, 0, W, H, { fill: col.cover }) + s;
  return M.part("cover", { in: "none", out: "none", vary: false }, s) + cutWord(M, $, t, p.label, col.cover);
}
