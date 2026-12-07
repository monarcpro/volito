function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, M = motion($, t), tin = $.beat("in", 0.1), P = Math.PI;
  // A bubble is paper with ink on it, whatever the brand's ground.
  const f = penFace(Number(p.size) * k), lines = $.wrap(String(p.text || ""), (W * Number(p.width)) / 100, f), lh = f.size * 0.98, tw = widest($, lines, f), th = lines.length * lh;
  const rx = (tw / 2) * 1.2 + 60 * k, ry = (th / 2) * 1.32 + 50 * k, m = 20 * k;
  const cx = Math.max(rx + m, Math.min(W - rx - m, (W * Number(p.x)) / 100)), cy = Math.max(ry * 1.7 + m, Math.min(H - ry * 1.7 - m, (H * Number(p.y)) / 100));
  const ang = { "bottom-left": 124, "bottom-right": 56, "top-left": 236, "top-right": 304, left: 180, right: 0 }[p.tail], seed = Math.floor(t * 8 + 1e-6) * 3.17;
  // One closed stroke: a squarish round, with the tail spliced in where it points. It starts opposite the tail.
  const n = 90, pts = [], a0 = (((ang == null ? 270 : ang) + 180) * P) / 180;
  let tip = false;
  for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * P * 2, deg = ((((a * 180) / P) % 360) + 360) % 360, wob = 1 + 0.012 * Math.sin(a * 3 + seed) + 0.009 * Math.sin(a * 5 + seed * 1.7), ca = Math.cos(a), sa = Math.sin(a);
    if (ang != null) {
      const d0 = Math.abs(deg - ang), d = Math.min(d0, 360 - d0);
      if (d < 8) { if (!tip) { tip = true; pts.push([cx + Math.cos((ang * P) / 180) * rx * 1.42, cy + Math.sin((ang * P) / 180) * ry * 1.66]); } continue; }
    }
    pts.push([cx + rx * wob * (ca < 0 ? -1 : 1) * Math.pow(Math.abs(ca), 0.78), cy + ry * wob * (sa < 0 ? -1 : 1) * Math.pow(Math.abs(sa), 0.78)]);
  }
  const at = tin, box = { x: cx - rx, y: cy - ry, w: rx * 2, h: ry * 2 };
  let s = M.part("bubble", { at: at, in: "none", out: "pop", box: box },
    $.path($.smooth(pts, true), { fill: c.paper, op: $.fadeIn(t, at + 0.05, 0.4) }),
    $.ink(t, at, pts, { color: c.ink, sw: 6 * k, dur: 0.8 }));
  // The words, written inside once the paper is there.
  const tt = at + 0.75, shown = Math.max(0, Math.floor((t - tt) * Math.max(Number(p.speed), String(p.text || "").length / Math.max(0.5, $.dur - tt - 1.4))));
  let left = shown, txt = "";
  lines.forEach(function (ln, i) {
    const part = ln.slice(0, Math.max(0, left));
    left -= ln.length + 1;
    if (part) txt += $.text(part, Object.assign({}, f, { x: cx - $.measure(ln, f) / 2, y: cy - th / 2 + i * lh, fill: c.ink }));
  });
  return s + M.part("words", { at: tt, in: "none", out: "fade" }, txt);
}
