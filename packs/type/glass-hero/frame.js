function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.3), P = Math.PI;
  let s = litGround(M, $, t, { rings: false });
  const word = $.case(String(p.text || "")), f = fitFont($, word, "display", Math.min(H * 0.44, 520 * k), A.w * 0.96, { ls: -0.04 }), sub = String(p.sub || ""), cy = H / 2 - (sub ? 30 * k : 0), ty = midY($, f, cy);
  s += M.text("line", Object.assign({ at: tin, in: "fade", dur: 0.6, out: "fade" }, f, { x: W / 2, y: ty, anchor: "middle", fill: c.fg }), word);
  // The glass: where it is, how big, how far round it has turned.
  const R = Math.min(W, H) * 0.24 * Number(p.size), up = $.spring(Math.max(0, t - tin - 0.4), 1.6, 5.5), u = t - tin, turn = u * 28;
  const gx = W / 2 + (p.wander ? Math.sin(u * 0.9) * A.w * 0.3 : Math.sin(u * 0.5) * 30 * k), gy = cy + (1 - Math.min(1.05, up)) * H * 0.8 + (p.wander ? Math.sin(u * 1.8) * H * 0.07 : Math.sin(u * 0.8) * 14 * k);
  if (t < tin + 0.4) return s;
  let d = "";
  if (p.shape === "orb") d = "M" + $.fx(gx - R) + " " + $.fx(gy) + "a" + $.fx(R) + " " + $.fx(R) + " 0 1 0 " + $.fx(R * 2) + " 0a" + $.fx(R) + " " + $.fx(R) + " 0 1 0 " + $.fx(-R * 2) + " 0Z";
  else if (p.shape === "pill") { const w = R * 1.7, h = R * 0.78; d = "M" + $.fx(gx - w + h) + " " + $.fx(gy - h) + "H" + $.fx(gx + w - h) + "a" + $.fx(h) + " " + $.fx(h) + " 0 0 1 0 " + $.fx(h * 2) + "H" + $.fx(gx - w + h) + "a" + $.fx(h) + " " + $.fx(h) + " 0 0 1 0 " + $.fx(-h * 2) + "Z"; }
  else for (let i = 0; i < 6; i++) { const a = ((turn + i * 60) * P) / 180; d += (i ? "L" : "M") + $.fx(gx + Math.cos(a) * R * 1.08) + " " + $.fx(gy + Math.sin(a) * R * 1.08); }
  if (p.shape === "gem") d += "Z";
  const cp = $.uid("gh"), hi = $.uid("gh"), sc = 1.3, off = 9 * k, lit = (turn * P) / 180;
  $.def('<clipPath id="' + cp + '"><path d="' + d + '"/></clipPath><radialGradient id="' + hi + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(gx - R * 0.4 * Math.cos(lit * 0.3)) + '" cy="' + $.fx(gy - R * 0.5) + '" r="' + $.fx(R * 1.5) + '"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.34"/><stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.05"/><stop offset="1" stop-color="#000000" stop-opacity="0.22"/></radialGradient>');
  // Through it: the ground again, then the word larger, its edges split into two colours.
  const big = function (dx, fill) { return '<g transform="translate(' + $.fx(gx + dx) + " " + $.fx(gy) + ") scale(" + sc + ") translate(" + $.fx(-gx) + " " + $.fx(-gy) + ')">' + $.text(word, Object.assign({}, f, { x: W / 2, y: ty, anchor: "middle", fill: fill, within: { x: -1e5, y: -1e5, w: 2e5, h: 2e5 } })) + "</g>"; };
  let glass = '<g clip-path="url(#' + cp + ')">' + $.rect(gx - R * 2, gy - R * 2, R * 4, R * 4, { fill: $.mix(c.bg, c.accent, 0.1) }) + big(-off, c.accent) + big(off, c.accent2) + big(0, c.fg) + $.rect(gx - R * 2, gy - R * 2, R * 4, R * 4, { fill: "url(#" + hi + ")" }) + "</g>";
  glass += $.path(d, { stroke: "rgba(255,255,255,0.6)", sw: 3 * k }) + '<g transform="translate(' + $.fx(2.5 * k) + " " + $.fx(2.5 * k) + ')">' + $.path(d, { stroke: $.rgba(c.accent2, 0.55), sw: 2 * k }) + "</g>" + '<g transform="translate(' + $.fx(-2.5 * k) + " " + $.fx(-2.5 * k) + ')">' + $.path(d, { stroke: $.rgba(c.accent, 0.55), sw: 2 * k }) + "</g>";
  // Facets of a gem: lines from its middle to its corners, catching the light in turn.
  if (p.shape === "gem") for (let i = 0; i < 6; i++) { const a = ((turn + i * 60) * P) / 180; glass += $.line(gx, gy, gx + Math.cos(a) * R * 1.08, gy + Math.sin(a) * R * 1.08, { stroke: "#FFFFFF", sw: 1.5 * k, op: 0.1 + 0.16 * Math.max(0, Math.cos(a - 0.8)) }); }
  s += M.part("glass", { at: tin + 0.4, in: "none", out: "fade", vary: false }, glass);
  if (sub) { const sf = fitFont($, sub, "text", 40 * k, A.w * 0.9, { weight: 500 }); s += M.text("sub", Object.assign({ at: tin + 1.2, in: "rise", distance: 18, dur: 0.5, out: "fade" }, sf, { x: W / 2, y: cy + Math.max(f.size * 0.52, R * 1.22), anchor: "middle", fill: c.mute }), sub); }
  return s;
}
