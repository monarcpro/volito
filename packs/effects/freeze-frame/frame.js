function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), at = $.beat("hit", 0.3), dt = t - at;
  if (dt < 0) return "";
  const bw = (W * Number(p.w)) / 100, bh = (H * Number(p.h)) / 100, x = (W * Number(p.x)) / 100 - bw / 2, y = (H * Number(p.y)) / 100 - bh / 2, cx = x + bw / 2, cy = y + bh / 2;
  let s = $.rect(0, 0, W, H, { fill: "#FFFFFF", op: 0.7 * Math.pow(1 - $.seg(dt, 0, 0.2), 2) });
  if (p.look === "hit") {
    // Corner marks snapping onto the subject, and a line of timecode.
    const g = $.E.out3($.seg(dt, 0, 0.25)), m = 60 * k, o = (1 - g) * 80 * k, col = videoColors($).accent;
    let d = "";
    [[x - o, y - o, 1, 1], [x + bw + o, y - o, -1, 1], [x - o, y + bh + o, 1, -1], [x + bw + o, y + bh + o, -1, -1]].forEach(function (q) { d += "M" + $.fx(q[0]) + " " + $.fx(q[1] + q[3] * m) + "V" + $.fx(q[1]) + "H" + $.fx(q[0] + q[2] * m); });
    return s + M.part("frame", { at: at, in: "none", out: "fade" }, $.path(d, { stroke: "rgba(0,0,0,0.45)", sw: 12 * k, cap: "square" }), $.path(d, { stroke: col, sw: 7 * k, cap: "square" }));
  }
  // Rays behind, then the paper frame: a torn sheet with the subject's window cut out of it.
  const land = $.pop(t, at + 0.06), rays = $.E.out3($.seg(dt, 0.05, 0.5)), bd = 34 * k, tilt = Number(p.tilt);
  let ray = "";
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + 0.2, r0 = Math.max(bw, bh) * 0.62, r1 = r0 + Math.max(bw, bh) * (0.16 + 0.1 * (i % 3)) * rays; ray += "M" + $.fx(cx + Math.cos(a) * r0) + " " + $.fx(cy + Math.sin(a) * r0) + "L" + $.fx(cx + Math.cos(a) * r1) + " " + $.fx(cy + Math.sin(a) * r1); }
  s += M.part("rays", { at: at, in: "none", out: "fade" }, $.path(ray, { stroke: c.accent2, sw: 12 * k, op: 0.9 }));
  const mk = $.uid("ff");
  $.def('<mask id="' + mk + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><rect width="' + W + '" height="' + H + '" fill="#fff"/><rect x="' + $.fx(x) + '" y="' + $.fx(y) + '" width="' + $.fx(bw) + '" height="' + $.fx(bh) + '" fill="#000"/></mask>');
  const paper = '<g mask="url(#' + mk + ')">' + $.cutout(x - bd, y - bd, bw + bd * 2, bh + bd * 2, { fill: c.paper, edge: "torn", rot: 0, seed: 4 }) + "</g>" + $.rect(x, y, bw, bh, { stroke: "rgba(0,0,0,0.25)", sw: 2 * k }) +
    $.tape(x - bd * 0.2, y - bd * 0.3, 150 * k, { rot: -38 }) + $.tape(x + bw + bd * 0.2, y + bh + bd * 0.3, 150 * k, { rot: -38 });
  s += M.part("frame", { at: at + 0.06, in: "none", out: "fade", box: { x: x - bd, y: y - bd, w: bw + bd * 2, h: bh + bd * 2 } }, '<g transform="rotate(' + $.fx(tilt) + " " + $.fx(cx) + " " + $.fx(cy) + ") translate(" + $.fx(cx) + " " + $.fx(cy) + ") scale(" + $.fx(1.5 - 0.5 * Math.min(1.1, land)) + ") translate(" + $.fx(-cx) + " " + $.fx(-cy) + ')">' + paper + "</g>");
  // The name card: a strip of paper under the frame, the name in marker.
  const name = String(p.name || ""), line = String(p.line || "");
  if (name) {
    const nf = Object.assign({ family: "Permanent Marker", weight: 400 }, { size: Math.min(84 * k, (bw * 1.1) / Math.max(1, name.length) * 1.7) }), lf = { family: "Patrick Hand", weight: 400, size: 40 * k };
    const cw = Math.max($.measure(name, nf), line ? $.measure(line, lf) : 0) + 80 * k, ch = nf.size * 1.3 + (line ? lf.size * 1.4 : 0) + 30 * k, nx = Math.max(16 * k, Math.min(W - cw - 16 * k, cx - cw / 2)), ny = Math.min(H - ch - 20 * k, y + bh + bd * 0.4);
    s += M.part("card", { at: at + 0.45, in: "pop", origin: "top", out: "fade", box: { x: nx, y: ny, w: cw, h: ch } }, $.cutout(nx, ny, cw, ch, { fill: c.accent2, edge: "cut", rot: -tilt * 0.6, seed: 9 },
      $.text(name, Object.assign({}, nf, { x: nx + cw / 2, y: ny + 14 * k, anchor: "middle", fill: $.on(c.accent2) })), line ? $.text(line, Object.assign({}, lf, { x: nx + cw / 2, y: ny + 14 * k + nf.size * 1.2, anchor: "middle", fill: $.on(c.accent2) })) : ""));
  }
  return s;
}
