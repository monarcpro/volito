function traceShape(name) {
  const S = {
    star: "M50 5 L61 38 L96 38 L68 59 L79 93 L50 72 L21 93 L32 59 L4 38 L39 38 Z",
    heart: "M50 88 C20 66 4 46 4 28 C4 12 17 4 29 4 C39 4 46 9 50 17 C54 9 61 4 71 4 C83 4 96 12 96 28 C96 46 80 66 50 88 Z",
    bolt: "M58 4 L18 56 L46 56 L38 96 L82 40 L54 40 Z",
    check: "M10 54 L38 82 L92 18",
    cloud: "M28 80 C10 80 4 66 10 56 C6 40 22 30 34 36 C40 18 68 16 74 36 C92 34 100 54 90 66 C92 76 84 80 74 80 Z",
    loop: "M50 50 C38 30 12 30 12 50 C12 70 38 70 50 50 C62 30 88 30 88 50 C88 70 62 70 50 50 Z",
    spark: "M50 4 C54 34 66 46 96 50 C66 54 54 66 50 96 C46 66 34 54 4 50 C34 46 46 34 50 4 Z",
  };
  return S[name] || S.star;
}
function frame(t, $) {
  const p = $.data, k = $.k, W = $.W, H = $.H, M = motion($, t), tin = $.beat("in", 0.1), V = videoColors($);
  const d = String(p.path || "").trim() || traceShape(p.shape), raw = pathStrokes(d, 24);
  if (!raw.length) return "";
  const size = (Math.min(W, H) * Number(p.size)) / 100, cx = (W * Number(p.x)) / 100, cy = (H * Number(p.y)) / 100;
  const fit = fitStrokes(raw, { x: cx - size / 2, y: cy - size / 2, w: size, h: size }), col = p.color || V.accent, sw = Number(p.weight) * k, dur = Number(p.draw);
  const g = $.E.inOut2($.seg(t, tin, tin + dur)), lens = fit.strokes.map(strokeLength), L = lens.reduce(function (a, b) { return a + b; }, 0) || 1;
  // As far along the whole drawing as g, stroke after stroke.
  let left = g * L, line = "", fills = "";
  const P = function (q) { return $.fx(q[0]) + " " + $.fx(q[1]); };
  fit.strokes.forEach(function (st, i) {
    const a = st[0], b = st[st.length - 1], closed = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 0.5;
    if (closed) fills += "M" + st.map(P).join("L") + "Z";
    if (left > 0) line += "M" + (left >= lens[i] ? st : strokeHead(st, left)).map(P).join("L") + (closed && left >= lens[i] ? "Z" : "");
    left -= lens[i];
  });
  // It rests with a slow drift once it is down.
  const dr = Number(p.drift), ph = Math.max(0, t - tin - dur), tf = "translate(" + $.fx(Math.sin(ph * 0.9) * 8 * k * dr) + " " + $.fx(Math.sin(ph * 0.7 + 1) * 6 * k * dr) + ") rotate(" + $.fx(Math.sin(ph * 0.5) * 1.6 * dr) + " " + $.fx(cx) + " " + $.fx(cy) + ")";
  let out = "";
  if (line) {
    out += $.path(line, { stroke: "rgba(0,0,0,0.38)", sw: sw + 7 * k });
    if (p.fill && fills) out += '<path d="' + fills + '" fill="' + col + '" fill-rule="evenodd" opacity="' + $.fx(0.24 * $.fadeIn(t, tin + dur - 0.1, 0.5)) + '"/>';
    out += $.path(line, { stroke: col, sw: sw });
  }
  let s = M.part("shape", { at: tin, in: "none", out: "fade", box: { x: cx - size / 2, y: cy - size / 2, w: size, h: size } }, '<g transform="' + tf + '">' + out + "</g>");
  if (p.label) {
    const lf = fitFont($, $.case(String(p.label)), "display", 56 * k, W * 0.8);
    s += M.part("label", { at: tin + dur * 0.7, in: "rise", distance: 18, out: "fade" }, $.g({ extra: videoShadow($, lf.size) }, $.text($.case(String(p.label)), Object.assign({}, lf, { x: cx, y: cy + size / 2 + 34 * k, anchor: "middle", fill: V.text }))));
  }
  return s;
}
