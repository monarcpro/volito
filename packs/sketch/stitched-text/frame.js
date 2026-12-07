function stitchGlyph(ch) {
  const G = {
    A: "062046 1434", B: "06003041423303 3344453606", C: "4130100105163645", D: "06003041453606", E: "40000646 0333", F: "400006 0333", G: "41301001051636454323", H: "0006 4046 0343",
    I: "1030 2026 1636", J: "4045361605", K: "0006 400346", L: "000646", M: "0600234046", N: "06004640", O: "103041453616050110", P: "06003041423303", Q: "103041453616050110 2446",
    R: "06003041423303 2346", S: "413010010213334445361605", T: "0040 2026", U: "000516364540", V: "002640", W: "0016233640", X: "0046 4006", Y: "002340 2326", Z: "00400646",
    0: "103041453616050110", 1: "112026 1636", 2: "01103041420646", 3: "01103041423313 334445361605", 4: "36300444", 5: "400003334445361605", 6: "4130100105163645443303", 7: "004016",
    8: "103041423313020110 1304051636454433", 9: "423313020110304145361605", "!": "2024 2526", "?": "01103041422324 2526", ".": "2526", ",": "2516", "-": "1333", "'": "2021",
  };
  return (G[ch] || "").split(" ").filter(Boolean).map(function (s) { const pts = []; for (let i = 0; i + 1 < s.length; i += 2) pts.push([Number(s.charAt(i)), Number(s.charAt(i + 1))]); return pts; });
}
function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15), fx = $.fx;
  // The cloth: the brand's ground with a weave over it.
  const wv = $.uid("wv"), cell = 7 * k;
  $.def('<pattern id="' + wv + '" width="' + fx(cell) + '" height="' + fx(cell) + '" patternUnits="userSpaceOnUse"><path d="M0 ' + fx(cell / 2) + "H" + fx(cell) + "M" + fx(cell / 2) + " 0V" + fx(cell) + '" stroke="' + c.fg + '" stroke-width="' + fx(1.2 * k) + '" opacity="0.1"/></pattern>');
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }), $.rect(0, 0, W, H, { fill: "url(#" + wv + ")" }), $.vignette({ a: 0.22 }));
  const words = String(p.text || "").toUpperCase().split(/\s+/).filter(Boolean), all = words.join(" "), ADV = 5.7, LH = 8.8;
  if (!words.length) return s;
  // As few lines as leave the letters largest.
  let best = null;
  for (let L = 1; L <= Math.min(4, words.length); L++) {
    const target = (all.length / L) * 1.12, lines = [];
    let cur = "";
    words.forEach(function (w) { if (cur && (cur + " " + w).length > target) { lines.push(cur); cur = w; } else cur = cur ? cur + " " + w : w; });
    if (cur) lines.push(cur);
    const wmax = Math.max.apply(null, lines.map(function (l) { return l.length; })) * ADV - 1.7, u = Math.min((A.w * 0.9) / wmax, (A.h * 0.78) / (lines.length * LH - 2.8), 46 * k);
    if (!best || u > best.u * 1.35) best = { u: u, lines: lines };
  }
  const u = best.u, lines = best.lines, y0 = A.y + (A.h - (lines.length * LH - 2.8) * u) / 2, sl = Math.max(13 * k, u * 0.78), col = p.color || c.accent;
  // Every stitch, in the order it is sewn: from hole a to hole b.
  const st = [];
  lines.forEach(function (line, li) {
    const x0 = W / 2 - ((line.length * ADV - 1.7) * u) / 2;
    Array.from(line).forEach(function (ch, ci) {
      const strokes = stitchGlyph(ch), first = st.length;
      strokes.forEach(function (pts) {
        for (let i = 1; i < pts.length; i++) {
          const a = [x0 + (ci * ADV + pts[i - 1][0]) * u, y0 + (li * LH + pts[i - 1][1]) * u], b = [x0 + (ci * ADV + pts[i][0]) * u, y0 + (li * LH + pts[i][1]) * u];
          const len = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)), m = Math.max(1, Math.round(len / sl));
          for (let j = 0; j < m; j++) st.push({ a: [a[0] + ((b[0] - a[0]) * j) / m, a[1] + ((b[1] - a[1]) * j) / m], b: [a[0] + ((b[0] - a[0]) * (j + 1)) / m, a[1] + ((b[1] - a[1]) * (j + 1)) / m] });
        }
      });
      if (st.length > first) st[st.length - 1].end = true;
    });
  });
  const N = st.length, t0 = tin + 0.4, rate = Math.max(Number(p.speed), N / Math.max(1, $.dur - t0 - 1.7)), done = (t - t0) * rate, tw = Math.max(5 * k, Math.min(12 * k, u * 0.36)), light = $.mix(col, "#FFFFFF", 0.4), dark = $.mix(col, "#000000", 0.45);
  let holes = "", shade = "", thread = "", shine = "", head = null, prev = null;
  for (let i = 0; i < N && i < done; i++) {
    const q = st[i], f = Math.min(1, done - i), dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], len = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / len, ny = dx / len;
    // Each stitch sits a touch askew, and stops short of its holes.
    const j1 = ($.hash(i * 1.7 + 0.3) - 0.5) * tw * 0.5, j2 = ($.hash(i * 2.3 + 0.9) - 0.5) * tw * 0.5, g = 0.13;
    const ax = q.a[0] + dx * g + nx * j1, ay = q.a[1] + dy * g + ny * j1, bx = q.a[0] + dx * (g + (1 - 2 * g) * f) + nx * j2 * f, by = q.a[1] + dy * (g + (1 - 2 * g) * f) + ny * j2 * f;
    holes += "M" + fx(q.a[0]) + " " + fx(q.a[1]) + "h0.01" + (f >= 1 ? "M" + fx(q.b[0]) + " " + fx(q.b[1]) + "h0.01" : "");
    const seg = "M" + fx(ax) + " " + fx(ay) + "L" + fx(bx) + " " + fx(by);
    shade += "M" + fx(ax + 1.5 * k) + " " + fx(ay + 3 * k) + "L" + fx(bx + 1.5 * k) + " " + fx(by + 3 * k);
    thread += seg;
    shine += "M" + fx(ax + nx * tw * 0.2) + " " + fx(ay + ny * tw * 0.2) + "L" + fx(bx + nx * tw * 0.2) + " " + fx(by + ny * tw * 0.2);
    // A loose tail where a letter ends.
    if (q.end && f >= 1 && p.tails) { const r = 10 * k + $.hash(i + 5) * 10 * k, sg = $.hash(i + 2) > 0.5 ? 1 : -1; thread += "M" + fx(q.b[0]) + " " + fx(q.b[1]) + "q" + fx(r * sg) + " " + fx(r * 0.4) + " " + fx(r * 0.7 * sg) + " " + fx(r * 1.2); }
    if (f < 1 || i === N - 1) { head = [bx, by]; prev = q.a; }
  }
  s += M.part("stitches", { at: t0, in: "none", out: "fade" },
    $.path(holes, { stroke: "rgba(0,0,0,0.45)", sw: Math.max(3 * k, tw * 0.5) }), $.path(shade, { stroke: "rgba(0,0,0,0.22)", sw: tw }),
    $.path(thread, { stroke: col, sw: tw }), $.path(shine, { stroke: light, sw: tw * 0.28, op: 0.8 }), $.path(thread, { stroke: dark, sw: tw, op: 0.12, dash: fx(tw * 0.25) + " " + fx(tw * 0.55), cap: "butt" }));
  // The needle: its point where the thread is going in, the thread running back to its eye.
  if (p.needle && head) {
    const away = $.seg(t, t0 + N / rate, t0 + N / rate + 0.6), bob = Math.sin(t * 34) * 3 * k * (1 - away), a = (-52 * Math.PI) / 180, nl = 150 * k;
    const tx = head[0] + away * 90 * k, ty = head[1] + bob - away * 120 * k, ex = tx + Math.cos(a) * nl, ey = ty + Math.sin(a) * nl;
    s += M.part("needle", { at: t0, in: "fade", dur: 0.2, out: "none" }, $.g({ op: 1 - away },
      $.path("M" + fx(prev[0]) + " " + fx(prev[1]) + "Q" + fx((prev[0] + ex) / 2 - 30 * k) + " " + fx((prev[1] + ey) / 2 + 26 * k) + " " + fx(ex - Math.cos(a) * 14 * k) + " " + fx(ey - Math.sin(a) * 14 * k), { stroke: col, sw: tw * 0.5 }),
      $.line(tx + 2 * k, ty + 4 * k, ex + 2 * k, ey + 4 * k, { stroke: "rgba(0,0,0,0.25)", sw: 6 * k }),
      $.line(tx, ty, ex, ey, { stroke: "#D9DEE5", sw: 5.5 * k }), $.line(tx, ty, tx + Math.cos(a) * nl * 0.5, ty + Math.sin(a) * nl * 0.5, { stroke: "#F5F7FA", sw: 2 * k }),
      $.line(ex - Math.cos(a) * 22 * k, ey - Math.sin(a) * 22 * k, ex - Math.cos(a) * 8 * k, ey - Math.sin(a) * 8 * k, { stroke: "#5A6270", sw: 2.4 * k })));
  }
  return s;
}
