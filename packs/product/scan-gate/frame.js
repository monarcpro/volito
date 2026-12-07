function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), col = p.color || c.accent, tLock = tin + 2.0;
  var s = ground($, M, { light: [0.5, 0.46], depth: "none", tone: col });
  var S = Math.min(A.w, A.h) * 0.46, cx = W / 2, cy = H / 2 - S * 0.14, x = cx - S / 2, y = cy - S / 2;
  // A code: a fixed pattern of modules with the three finder squares, in the surface card.
  var N = 21, cell = (S * 0.8) / N, ox = cx - (N * cell) / 2, oy = cy - (N * cell) / 2, code = $.rect(x, y, S, S, { r: S * 0.07, fill: "#FFFFFF", shadow: "lg" }), mod = "";
  var finder = function (i, j) { return (i < 7 && j < 7) || (i >= N - 7 && j < 7) || (i < 7 && j >= N - 7); };
  for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) { if (finder(i, j)) continue; if ($.hash(i * 7.13 + j * 3.71 + 5) > 0.52) mod += "M" + $.fx(ox + i * cell) + " " + $.fx(oy + j * cell) + "h" + $.fx(cell) + "v" + $.fx(cell) + "h" + $.fx(-cell) + "z"; }
  code += '<path d="' + mod + '" fill="#111318"/>';
  [[0, 0], [N - 7, 0], [0, N - 7]].forEach(function (f) { var fx = ox + f[0] * cell, fy = oy + f[1] * cell; code += $.rect(fx, fy, cell * 7, cell * 7, { r: cell * 1.2, fill: "#111318" }) + $.rect(fx + cell, fy + cell, cell * 5, cell * 5, { r: cell * 0.8, fill: "#FFFFFF" }) + $.rect(fx + cell * 2, fy + cell * 2, cell * 3, cell * 3, { r: cell * 0.5, fill: "#111318" }); });
  s += M.part("code", { at: tin, "in": "pop", dur: 0.5, out: "none", box: { x: x, y: y, w: S, h: S } }, code);
  // The viewfinder: hunting (a slow wander, wide), then locked tight to the code.
  var lock = $.clamp($.spring(t - tLock, 2.6, 7), 0, 1.1), wander = (1 - Math.min(1, lock)), m2 = S * (0.16 * wander + 0.045), gx = cx + Math.sin(t * 2.1) * S * 0.05 * wander, gy = cy + Math.cos(t * 1.7) * S * 0.04 * wander, L = S * 0.16, sw = 7 * k, gate = "";
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { var px = gx + q[0] * (S / 2 + m2), py = gy + q[1] * (S / 2 + m2); gate += $.path("M" + $.fx(px) + " " + $.fx(py - q[1] * L) + "V" + $.fx(py) + "H" + $.fx(px - q[0] * L), { stroke: lock > 0.5 ? c.green : col, sw: sw, fill: "none" }); });
  if (t > tin + 0.5 && t < tLock) { var sy = y + ((t - tin - 0.5) / (tLock - tin - 0.5)) * S, gid = $.uid("sg"); $.def('<linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity="0"/><stop offset="1" stop-color="' + col + '" stop-opacity="0.45"/></linearGradient>'); gate += $.clip(x, y, S, S, S * 0.07, '<rect x="' + $.fx(x) + '" y="' + $.fx(sy - S * 0.22) + '" width="' + $.fx(S) + '" height="' + $.fx(S * 0.22) + '" fill="url(#' + gid + ')"/>' + $.line(x, sy, x + S, sy, { stroke: col, sw: 4 * k })); }
  var q3 = $.clamp((t - tLock) / 0.7); if (q3 > 0 && q3 < 1) gate += $.rect(x - S * 0.045 - S * 0.12 * q3, y - S * 0.045 - S * 0.12 * q3, S * 1.09 + S * 0.24 * q3, S * 1.09 + S * 0.24 * q3, { r: S * 0.1, fill: "none", stroke: c.green, sw: 6 * k * (1 - q3), op: 1 - q3 });
  s += M.part("gate", { at: tin + 0.25, "in": "zoom", dur: 0.5, out: "none", vary: false, box: { x: x, y: y, w: S, h: S } }, gate);
  var done = t >= tLock, f = Object.assign({}, $.font("text"), { size: 38 * k, weight: 700 }), txt = done ? String(p.done || "") : String(p.label || ""), tw = $.measure(txt, f) + (done ? 110 : 64) * k, th = f.size * 2.2, ty = y + S + S * 0.2;
  var chip = $.rect(cx - tw / 2, ty, tw, th, { r: th / 2, fill: done ? c.green : c.surface, stroke: done ? c.green : c.line, sw: 1.5 * k, shadow: "md" }) + (done ? tick($, t, tLock + 0.1, cx - tw / 2 + 44 * k, ty + th / 2, 28 * k, $.on(c.green)) : "") + textMid($, txt, Object.assign({}, f, { x: cx + (done ? 22 * k : 0), cy: ty + th / 2, anchor: "middle", fill: done ? $.on(c.green) : c.fg }));
  s += M.part("result", { at: tin + 0.4, "in": "fade", dur: 0.4, out: "none", box: { x: cx - tw / 2, y: ty, w: tw, h: th } }, '<g transform="' + $.tf({ s: 1 + 0.08 * $.bump(t, tLock, 0.06, 0.25), ox: cx, oy: ty + th / 2 }) + '">' + chip + "</g>");
  var det = String(p.detail || ""); if (det && done) { var df = Object.assign({}, $.font("mono"), { size: 28 * k, weight: 700, ls: 0.08 }); s += M.text("result", Object.assign({ at: tLock + 0.3, "in": "fade", dur: 0.5, out: "none" }, df, { x: cx, y: capTopY($, df, ty + th + 26 * k), anchor: "middle", fill: c.mute }), det.toUpperCase()); }
  if (done) $.pop(t, tLock);
  return s;
}
function sound($) { var tin = $.beat("in", 0.2); return { cues: [{ at: tin + 0.5, kind: "tone", note: "C6", dur: 1.4, level: 0.25 }, { at: tin + 2.0, kind: "ding", note: "E6", level: 0.8 }, { at: tin + 2.12, kind: "ding", note: "A6", level: 0.7 }, { at: tin + 2.0, kind: "click" }] }; }
