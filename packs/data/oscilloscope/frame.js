function scopeWave(kind, u, n) {
  const P = Math.PI * 2, f = (u * n) % 1;
  if (kind === "square") return Math.sin(P * u * n) >= 0 ? 0.8 : -0.8;
  if (kind === "saw") return (f * 2 - 1) * 0.8;
  if (kind === "pulse") { const b = function (c0, w, a) { const d = (f - c0) / w; return a * Math.exp(-d * d); }; return b(0.2, 0.05, 0.14) + b(0.36, 0.014, -0.22) + b(0.4, 0.016, 1) + b(0.44, 0.016, -0.34) + b(0.66, 0.07, 0.24) - 0.1; }
  if (kind === "chirp") return Math.sin(P * (u * n * 0.5 + u * u * n * 1.6)) * 0.8;
  if (kind === "burst") return Math.sin(P * u * n * 4) * Math.pow(Math.sin(Math.PI * f), 2) * 0.9;
  return Math.sin(P * u * n) * 0.8;
}
function frame(t, $) {
  const p = $.data, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.1);
  const col = { green: "#5CFF8A", amber: "#FFB648", blue: "#6FD3FF", brand: $.c.accent }[p.phosphor] || "#5CFF8A", ink = "#C9D2DC";
  let s = M.part("ground", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: "#0B0D10" }), $.rect(0, 0, W, H, { fill: $.gradient([[0, col, 0.1], [1, col, 0]], { radial: true, r: 0.7 }) }));
  const title = String(p.title || ""), tf = title ? fitFont($, $.case(title), "display", 64 * k, A.w, { ls: -0.02 }) : null, headH = tf ? tf.size * 1.5 : 0;
  // The instrument: the glass at ten by eight, a strip of readouts under it, all in one bezel.
  const pad = 30 * k, strip = 78 * k, sw = Math.min(A.w - pad * 2, (A.h - headH - pad * 2 - strip) * 1.25), sh = sw / 1.25;
  const ux = (W - sw) / 2 - pad, uy = A.y + headH + (A.h - headH - sh - pad * 2 - strip) / 2, sx = ux + pad, sy = uy + pad;
  if (tf) s += M.text("title", Object.assign({ at: tin, in: "rise", distance: 20 }, tf, { x: W / 2, y: uy - headH, anchor: "middle", fill: "#F2F5F8" }), $.case(title));
  let unit = $.rect(ux, uy, sw + pad * 2, sh + pad * 2 + strip, { r: 30 * k, fill: "#171B21", stroke: "#2A313A", sw: 2 * k });
  unit += $.rect(sx - 6 * k, sy - 6 * k, sw + 12 * k, sh + 12 * k, { r: 22 * k, fill: "#05070A" }) + $.rect(sx, sy, sw, sh, { r: 18 * k, fill: $.gradient([[0, $.mix("#070B0A", col, 0.16)], [1, $.mix("#040605", col, 0.03)]], { radial: true, r: 0.75 }) });
  // The graticule: ten divisions by eight, the centre lines ticked five to a division.
  const dx = sw / 10, dy = sh / 8, cy = sy + sh / 2, cx = sx + sw / 2;
  let gr = "";
  for (let i = 1; i < 10; i++) gr += $.line(sx + dx * i, sy + 6 * k, sx + dx * i, sy + sh - 6 * k, { stroke: col, sw: (i === 5 ? 1.6 : 1) * k, op: i === 5 ? 0.34 : 0.16, cap: "butt" });
  for (let j = 1; j < 8; j++) gr += $.line(sx + 6 * k, sy + dy * j, sx + sw - 6 * k, sy + dy * j, { stroke: col, sw: (j === 4 ? 1.6 : 1) * k, op: j === 4 ? 0.34 : 0.16, cap: "butt" });
  let ticks = "";
  for (let i = 1; i < 50; i++) if (i % 5) ticks += "M" + $.fx(sx + (dx * i) / 5) + " " + $.fx(cy - 5 * k) + "v" + $.fx(10 * k);
  for (let j = 1; j < 40; j++) if (j % 5) ticks += "M" + $.fx(cx - 5 * k) + " " + $.fx(sy + (dy * j) / 5) + "h" + $.fx(10 * k);
  unit += gr + $.path(ticks, { stroke: col, sw: k, op: 0.3, cap: "butt" });
  s += M.part("scope", { at: tin, in: "fade", dur: 0.5, out: "none", vary: false, box: { x: ux, y: uy, w: sw + pad * 2, h: sh + pad * 2 + strip } }, unit);
  // The trace: where the beam has been, as bright as the phosphor still is there. A fast edge gets less light
  // than a slow stretch, and what the last sweep drew is still fading ahead of the beam.
  const T = Number(p.sweep), ph = Math.max(0, t - tin - 0.4) / T, xb = ph % 1, tau = 0.5 * Number(p.glow), N = 260, amp = dy * 3.2, runs = {};
  let px = sx, py = cy - scopeWave(p.wave, 0, p.cycles) * amp;
  for (let i = 1; i <= N; i++) {
    const u = i / N, x = sx + sw * u, y = cy - scopeWave(p.wave, u, p.cycles) * amp, age = u <= xb ? (xb - u) * T : ph >= 1 ? (xb + 1 - u) * T : -1;
    if (age >= 0) {
      const len = Math.sqrt((x - px) * (x - px) + (y - py) * (y - py)), b = Math.exp(-age / tau) * Math.max(0.22, Math.min(1, (sw / N) / len * 1.6));
      const q = Math.round(b * 10);
      if (q > 0) runs[q] = (runs[q] || "") + "M" + $.fx(px) + " " + $.fx(py) + "L" + $.fx(x) + " " + $.fx(y);
    }
    px = x; py = y;
  }
  const blur = $.uid("sc");
  $.def('<filter id="' + blur + '" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="' + $.fx(7 * k) + '"/></filter>');
  let halo = "", core = "";
  Object.keys(runs).forEach(function (q) { halo += $.path(runs[q], { stroke: col, sw: 9 * k, op: (q / 10) * 0.6 }); core += $.path(runs[q], { stroke: $.mix(col, "#FFFFFF", (q / 10) * 0.45), sw: 3 * k, op: Math.min(1, q / 10 + 0.08) }); });
  const by = cy - scopeWave(p.wave, xb, p.cycles) * amp, bxp = sx + sw * xb, live = t > tin + 0.4;
  if (live) { halo += $.circle(bxp, by, 12 * k, { fill: col, op: 0.9 }); core += $.circle(bxp, by, 4.5 * k, { fill: "#FFFFFF" }); }
  s += M.part("trace", { at: tin + 0.3, in: "fade", dur: 0.3, out: "none", vary: false }, $.clip(sx, sy, sw, sh, 18 * k, '<g filter="url(#' + blur + ')">' + halo + "</g>" + core));
  // Glass: a soft shine across the top of the tube.
  s += $.rect(sx, sy, sw, sh * 0.5, { r: 18 * k, fill: $.gradient([[0, "#FFFFFF", 0.06], [1, "#FFFFFF", 0]], { angle: 180 }) });
  // The readouts under the glass.
  const rf = Object.assign({}, $.font("mono"), { size: Math.min(26 * k, sw * 0.032), weight: 700 }), ry = sy + sh + pad * 0.6 + strip / 2, ch = String(p.channel), cw = $.measure(ch, rf) + 26 * k, rh = rf.size * 1.7;
  const lit = live && xb < 0.12;
  s += M.part("readout", { at: tin + 0.2, in: "fade", dur: 0.4, out: "none", vary: false },
    $.rect(sx, ry - rh / 2, cw, rh, { r: 6 * k, fill: col }), $.text(ch, Object.assign({}, rf, { x: sx + cw / 2, y: midY($, rf, ry), anchor: "middle", fill: "#07130B" })),
    $.text(String(p.scale), Object.assign({}, rf, { x: sx + cw + 22 * k, y: midY($, rf, ry), fill: ink })),
    $.text(String(p.timebase), Object.assign({}, rf, { x: sx + sw - 44 * k, y: midY($, rf, ry), anchor: "end", fill: ink })),
    $.circle(sx + sw - 14 * k, ry, 9 * k, { fill: lit ? col : $.mix("#171B21", col, 0.3) }));
  return s;
}
