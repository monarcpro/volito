function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15), fps = Number(p.fps), q = $.step(t, fps), P = Math.PI;
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(q, { box: { x: 0, y: 0, w: W, h: H } }));
  // One clock for everything: time held on whole frames.
  const n = Math.round(p.shapes), head = String(p.headline || ""), sz = Math.min(A.w / (n * 1.5), A.h * 0.3), floor = A.y + A.h * (head ? 0.58 : 0.68), gap = (A.w - sz * n) / (n + 1), fills = [c.accent, c.accent2, c.green, c.fg];
  let m = "", shade = "";
  for (let i = 0; i < n; i++) {
    const at = tin + 0.2 + i * 0.42, u = q - at, jt = $.jitter(t, 2.4 * k, fps, i + 1), x = A.x + gap + (sz + gap) * i + sz / 2;
    if (u < 0) continue;
    // Thrown from off the side on an arc; a squash when it hits, then hops that come round in turn.
    const fly = Math.min(1, u / 0.55), fromX = (i % 2 ? 1 : -1) * W * 0.5, arc = Math.sin(fly * P) * sz * 1.6, hit = Math.max(0, u - 0.55), sq = hit < 0.34 ? Math.sin((hit / 0.34) * P) * 0.32 : 0;
    const turn = p.hop ? ((q - tin - 2.6 - i * 0.5) % (n * 0.5)) : -1, hopU = turn >= 0 && turn < 0.42 ? turn / 0.42 : 0, hop = Math.sin(hopU * P) * sz * 0.5, land = hopU > 0.86 ? 0.2 : 0;
    const cx = x + fromX * (1 - fly) * (1 - fly) + jt[0], cy = floor - sz / 2 - arc - hop + jt[1], sx = 1 + sq + land, sy = 1 - sq - land, rot = (1 - fly) * (i % 2 ? -200 : 200) + jt[2] * 1.4;
    shade += '<ellipse cx="' + $.fx(cx) + '" cy="' + $.fx(floor + 6 * k) + '" rx="' + $.fx(sz * 0.46 * (1 - Math.min(0.6, (arc + hop) / (sz * 2.4)))) + '" ry="' + $.fx(sz * 0.07) + '" fill="#000000" opacity="0.2"/>';
    let d;
    if (i % 4 === 0) d = "M" + $.fx(-sz / 2) + " 0a" + $.fx(sz / 2) + " " + $.fx(sz / 2) + " 0 1 0 " + $.fx(sz) + " 0a" + $.fx(sz / 2) + " " + $.fx(sz / 2) + " 0 1 0 " + $.fx(-sz) + " 0Z";
    else if (i % 4 === 1) d = "M0 " + $.fx(-sz * 0.52) + "L" + $.fx(sz * 0.52) + " " + $.fx(sz * 0.46) + "L" + $.fx(-sz * 0.52) + " " + $.fx(sz * 0.46) + "Z";
    else if (i % 4 === 2) d = "M" + $.fx(-sz * 0.46) + " " + $.fx(-sz * 0.46) + "H" + $.fx(sz * 0.46) + "V" + $.fx(sz * 0.46) + "H" + $.fx(-sz * 0.46) + "Z";
    else { d = ""; for (let j = 0; j < 10; j++) { const a = -P / 2 + (j * P) / 5, r = j % 2 ? sz * 0.24 : sz * 0.54; d += (j ? "L" : "M") + $.fx(Math.cos(a) * r) + " " + $.fx(Math.sin(a) * r); } d += "Z"; }
    // Paper: a white edge under the colour, a soft shadow, the foot of the shape kept on the floor while it squashes.
    m += '<g transform="translate(' + $.fx(cx) + " " + $.fx(cy + (sz / 2) * (1 - sy)) + ") rotate(" + $.fx(rot) + ") scale(" + $.fx(sx) + " " + $.fx(sy) + ')" filter="url(#mg-sm)"><path d="' + d + '" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="' + $.fx(14 * k) + '" stroke-linejoin="round"/><path d="' + d + '" fill="' + fills[i % 4] + '"/></g>';
  }
  s += M.part("shapes", { at: tin, in: "none", out: "fade", vary: false }, shade + m);
  if (head) s += M.part("headline", { at: tin + 0.4 + n * 0.42, in: "none", out: "fade" }, $.ransom(q, tin + 0.4 + n * 0.42, head, W / 2, floor + 70 * k, { size: Math.min(120 * k, (A.w * 0.9) / Math.max(4, head.length) * 1.5), anchor: "middle", maxW: A.w * 0.94 }));
  return s;
}
