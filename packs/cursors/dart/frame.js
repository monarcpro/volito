function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const M = motion($, t);
  const tin = $.beat("in", 0.15);
  const a = at$($, p.x1, p.y1), b = at$($, p.x2, p.y2), from = [-W * 0.08, H * 0.94], to = [W * 1.12, H * 0.1];
  const fill = p.tone === "light" ? "#FFFFFF" : p.tone === "dark" ? "#111318" : c.accent, edge = p.tone === "light" ? "#111318" : "#FFFFFF";
  const tA = tin + 0.7, tB = tA + 1.05, tGo = tB + 0.5;
  // Three legs, each launched hard and landed soft; the nose follows the direction of travel.
  const leg = function (t0, t1, P, Q, bend) { const u = $.seg(t, t0, t1), e = 1 - Math.pow(1 - u, 4); const mx = (P[0] + Q[0]) / 2 + (Q[1] - P[1]) * bend, my = (P[1] + Q[1]) / 2 - (Q[0] - P[0]) * bend; const at = function (q) { return [(1 - q) * (1 - q) * P[0] + 2 * (1 - q) * q * mx + q * q * Q[0], (1 - q) * (1 - q) * P[1] + 2 * (1 - q) * q * my + q * q * Q[1]]; }; const now = at(e), nx = at(Math.min(1, e + 0.02)); return { pos: now, ang: Math.atan2(nx[1] - now[1], nx[0] - now[0]), v: 4 * Math.pow(1 - u, 3) * (u > 0 && u < 1 ? 1 : 0) }; };
  let L, depth = 1;
  if (t < tA) { L = leg(tin, tA, from, a, 0.22); depth = 1 + 2.2 * (1 - $.E.out3($.seg(t, tin, tA))); }
  else if (t < tGo) L = leg(tA + 0.42, tB, a, b, -0.2);
  else L = leg(tGo, tGo + 0.5, b, to, 0.12);
  if (t < tin) return "";
  const size = 78 * k * depth, press = $.bump(t, tA, 0.05, 0.16) + $.bump(t, tB, 0.05, 0.16);
  // The arrowhead points along +x; resting, it tilts like a pointer.
  const rest = -Math.PI * 0.72, ang = L.v > 0.05 ? L.ang : rest, deg = (ang * 180) / Math.PI;
  const d = "M0 0 L" + $.fx(-size) + " " + $.fx(-size * 0.42) + " L" + $.fx(-size * 0.72) + " 0 L" + $.fx(-size) + " " + $.fx(size * 0.42) + " Z";
  let s = "";
  if (L.v > 0.08) { const len = size * 2.6 * L.v, gid = $.uid("dt"); $.def('<linearGradient id="' + gid + '" gradientUnits="userSpaceOnUse" x1="' + $.fx(-size * 0.7 - len) + '" y1="0" x2="' + $.fx(-size * 0.7) + '" y2="0"><stop offset="0" stop-color="' + fill + '" stop-opacity="0"/><stop offset="1" stop-color="' + fill + '" stop-opacity="0.55"/></linearGradient>'); s += '<g transform="translate(' + $.fx(L.pos[0]) + " " + $.fx(L.pos[1]) + ") rotate(" + $.fx(deg) + ')"><polygon points="' + $.fx(-size * 0.7) + "," + $.fx(-size * 0.3) + " " + $.fx(-size * 0.7 - len) + ",0 " + $.fx(-size * 0.7) + "," + $.fx(size * 0.3) + '" fill="url(#' + gid + ')"/></g>'; }
  s += clickRings($, t, tA, a[0], a[1], fill, 44 * k) + clickRings($, t, tB, b[0], b[1], fill, 44 * k);
  s += '<g transform="translate(' + $.fx(L.pos[0]) + " " + $.fx(L.pos[1]) + ") rotate(" + $.fx(deg) + ") scale(" + $.fx(1 - 0.22 * press) + " " + $.fx(1 + 0.12 * press) + ')">' + $.path(d, { fill: "#000000", op: 0.2, transform: "translate(" + $.fx(size * 0.05) + " " + $.fx(size * 0.09) + ")" }) + $.path(d, { fill: fill, stroke: edge, sw: size * 0.085 }) + "</g>";
  if (t >= tA) $.pop(t, tA);
  if (t >= tB) $.pop(t, tB);
  return M.part("dart", { "in": "none", out: "fade" }, s);
}
function sound($) { const tin = $.beat("in", 0.15); return { cues: [{ at: tin, kind: "whoosh", dur: 0.6, pan: -0.5 }, { at: tin + 0.7, kind: "click" }, { at: tin + 1.1, kind: "whoosh", dur: 0.5 }, { at: tin + 1.75, kind: "click" }, { at: tin + 2.25, kind: "whoosh", dur: 0.45, pan: 0.5 }] }; }
