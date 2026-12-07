function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, D = $.dur, cs = Math.max(2, Math.round(Number(p.cell) * k)), ink = p.ink || c.ink;
  const B = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  const raw = $.E.inOut2($.seg(t, 0.15, D - 0.2)), g = p.direction === "out" ? 1 - raw : raw;
  // The frame in bands: each is as thinned as the front has reached it. A level is how many of the 64 cells are still dark.
  const made = {}, n = p.sweep === "all at once" ? 1 : 28, tall = p.sweep === "top to bottom";
  const fill = function (level) {
    if (level <= 0) return null;
    // Every cell dark is one flat colour: no pattern, no seams.
    if (level >= 64) return ink;
    if (!made[level]) {
      const id = $.uid("dt");
      let d = "";
      for (let i = 0; i < 64; i++) if (B[i] < level) d += "M" + $.fx((i % 8) * cs) + " " + $.fx(Math.floor(i / 8) * cs) + "h" + $.fx(cs) + "v" + $.fx(cs) + "h" + $.fx(-cs) + "z";
      $.def('<pattern id="' + id + '" width="' + $.fx(cs * 8) + '" height="' + $.fx(cs * 8) + '" patternUnits="userSpaceOnUse"><path d="' + d + '" fill="' + ink + '" shape-rendering="crispEdges"/></pattern>');
      made[level] = "url(#" + id + ")";
    }
    return made[level];
  };
  let s = "", paper = 0;
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? (i + 0.5) / n : 0.5, pos = p.sweep === "from the middle" ? Math.abs(u - 0.5) * 2 : u, local = n > 1 ? $.clamp(g * 1.7 - pos * 0.7) : g, level = Math.round(64 * (1 - local)), f = fill(level);
    paper = Math.max(paper, 1 - local);
    if (!f) continue;
    const a = Math.floor((i / n) * (tall ? H : W) / (cs * 8)) * cs * 8, b = i === n - 1 ? (tall ? H : W) : Math.floor(((i + 1) / n) * (tall ? H : W) / (cs * 8)) * cs * 8;
    if (b > a) s += tall ? $.rect(0, a, W, b - a, { fill: f }) : $.rect(a, 0, b - a, H, { fill: f });
  }
  return (p.paper && paper > 0.001 ? $.rect(0, 0, W, H, { fill: p.paper, op: Math.min(1, paper * 1.4) }) : "") + s;
}
