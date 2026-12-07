function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t);
  const ph = phases($, t), col = paints($, p.colors), paper = col.cover, vert = p.direction === "down" || p.direction === "up", neg = p.direction === "left" || p.direction === "up";
  const L = vert ? H : W, X = vert ? W : H, rough = 34 * k * p.roughness;
  // The torn edge: a jagged line across the short way of travel, fixed for the clip (a tear does not wriggle).
  const edge = function (at, seed, amp) { const pts = [], n = 46; for (let i = 0; i <= n; i++) { const u = i / n; pts.push([at + ($.hash(i * 3.7 + seed) - 0.5) * amp * 2 + Math.sin(u * 9 + seed) * amp * 0.6, u * X]); } return pts; };
  // Covering: the sheet's edge runs from one side to past the other. Uncovering: its far edge follows it off.
  const lead = (ph.before ? $.E.inOut3(ph.cover) : 1) * (L + rough * 6) - rough * 3.5, tail = ph.before ? -rough * 6 : $.E.inOut3(ph.uncover) * (L + rough * 7) - rough * 3.5;
  const poly = function (a, b) { let d = ""; a.forEach(function (q, i) { d += (i ? "L" : "M") + $.fx(q[0]) + " " + $.fx(q[1]); }); for (let i = b.length - 1; i >= 0; i--) d += "L" + $.fx(b[i][0]) + " " + $.fx(b[i][1]); return d + "Z"; };
  const eLead = edge(lead, 3, rough), eTail = edge(tail, 11, rough), core = $.mix(paper, "#FFFFFF", 0.85);
  // The white core shows as a second, wider edge under the coloured face.
  let m = '<path d="' + poly(edge(tail - rough * 0.5, 13, rough * 1.2), edge(lead + rough * 0.7, 5, rough * 1.25)) + '" fill="' + core + '"/><path d="' + poly(eTail, eLead) + '" fill="' + paper + '"/>';
  // A shadow under the lifting edge as it leaves.
  if (!ph.before && ph.uncover > 0 && ph.uncover < 1) { const gid = $.uid("pr"); $.def('<linearGradient id="' + gid + '" gradientUnits="userSpaceOnUse" x1="' + $.fx(tail - 80 * k) + '" y1="0" x2="' + $.fx(tail) + '" y2="0"><stop offset="0" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.4"/></linearGradient>'); m = '<rect x="' + $.fx(tail - 80 * k) + '" y="0" width="' + $.fx(80 * k) + '" height="' + $.fx(X) + '" fill="url(#' + gid + ')"/>' + m; }
  // Drawn across; turned for the other three directions.
  const turn = vert ? "translate(" + W + " 0) rotate(90)" : "", flip = neg ? (vert ? "translate(0 " + H + ") scale(1 -1) " : "translate(" + W + " 0) scale(-1 1) ") : "";
  const s = lead > -rough * 3 && tail < L + rough * 3 ? '<g transform="' + flip + turn + '">' + m + "</g>" : "";
  return M.part("cover", { in: "none", out: "none", vary: false }, s) + cutWord(M, $, t, p.label, paper);
}
