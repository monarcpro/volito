function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const k = $.k * (A.tall ? 1.2 : 1.05);
  const tin = $.beat("in", 0.1);
  const ink = p.color || "#FFFFFF";
  const f = Object.assign({}, $.font("mono"), { size: 42 * k, weight: 700, ls: 0.06 });
  const sh = videoShadow($, f.size);
  // The brackets mark the title-safe frame; the readouts sit inside them, clear of the corners.
  const bx0 = A.x, bx1 = W - A.x, by0 = A.y, by1 = A.y + A.h, inset = p.brackets ? 40 * k : 0;
  const x0 = bx0 + inset, x1 = bx1 - inset, y0 = by0 + inset, y1 = by1 - inset;
  const row = f.size * 1.2;
  // A soft wash at the top and the bottom, so the readouts hold on bright footage.
  let s = M.part("scrim", { at: tin, in: "fade", dur: 0.4, out: "none", vary: false }, $.scrim(0, 0, W, y0 + row * 3.2, { to: "top", a: 0.4 }) + $.scrim(0, y1 - row * 3.2, W, H - y1 + row * 3.2, { to: "bottom", a: 0.4 }));
  if (p.brackets) {
    const L = Math.min(W, H) * 0.085, sw = 5 * k;
    const b = function (x, y, dx, dy) { return $.path("M" + $.fx(x) + " " + $.fx(y + dy * L) + "V" + $.fx(y) + "H" + $.fx(x + dx * L), { stroke: ink, sw: sw, fill: "none" }); };
    s += $.g({ extra: sh }, M.part("brackets", { at: tin, in: "zoom", dur: 0.5, ease: "expo", out: "none", box: { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 } },
      b(bx0, by0, 1, 1), b(bx1, by0, -1, 1), b(bx0, by1, 1, -1), b(bx1, by1, -1, -1)));
  }
  // REC: the dot blinks once a second.
  const label = String(p.label || "REC").toUpperCase(), dotR = f.size * 0.3, cyTop = y0 + row / 2;
  const on = Math.floor(Math.max(0, t - tin) * 2) % 2 === 0;
  s += $.g({ extra: sh }, M.part("rec", { at: tin + 0.1, in: "fade", dur: 0.2, out: "none", box: { x: x0, y: y0, w: dotR * 2 + $.measure(label, f) + 30 * k, h: row } },
    $.circle(x0 + dotR, cyTop, dotR, { fill: c.red, op: on ? 1 : 0.18 }), textMid($, label, Object.assign({}, f, { x: x0 + dotR * 2 + 18 * k, cy: cyTop, fill: ink }))));
  // Battery, top right: a body, a cap and bars for the charge.
  const bw = f.size * 1.75, bh = f.size * 0.82, qx = x1 - bw - 8 * k, qy = cyTop - bh / 2, lvl = Math.max(0, Math.min(1, p.battery / 100));
  const cells = 4, lit = Math.ceil(lvl * cells - 1e-6), cw = (bw - 12 * k) / cells;
  let bat = $.rect(qx, qy, bw, bh, { r: 4 * k, fill: "none", stroke: ink, sw: 3.5 * k }) + $.rect(qx + bw, qy + bh * 0.28, 7 * k, bh * 0.44, { r: 2 * k, fill: ink });
  for (let i = 0; i < cells; i++) if (i < lit) bat += $.rect(qx + 6 * k + i * cw + 1.5 * k, qy + 6 * k, cw - 3 * k, bh - 12 * k, { r: 1.5 * k, fill: lit <= 1 ? c.red : ink });
  s += $.g({ extra: sh }, M.part("battery", { at: tin + 0.15, in: "fade", dur: 0.2, out: "none", box: { x: qx, y: qy, w: bw + 8 * k, h: bh } }, bat));
  const mode = String(p.mode || "").toUpperCase();
  if (mode) s += $.g({ extra: sh }, M.text("mode", Object.assign({ at: tin + 0.2, in: "fade", dur: 0.2, out: "none" }, f, { x: qx - 26 * k, y: midY($, f, cyTop), anchor: "end", fill: ink }), mode));
  // Bottom row: the date on the left, the timecode on the right.
  const cyBot = y1 - row / 2, date = String(p.date || "").toUpperCase();
  if (date) s += $.g({ extra: sh }, M.text("date", Object.assign({ at: tin + 0.25, in: "fade", dur: 0.2, out: "none" }, f, { x: x0, y: midY($, f, cyBot), fill: ink }), date));
  const total = Math.max(0, p.start + Math.max(0, t - tin)), two = function (n) { return (n < 10 ? "0" : "") + n; };
  const tc = Math.floor(total / 3600) + ":" + two(Math.floor(total / 60) % 60) + ":" + two(Math.floor(total) % 60) + ":" + two(Math.floor((total % 1) * 30));
  // Each figure in its own fixed cell, so the numbers do not shimmy as they change.
  const cell = $.measure("0", f) + f.size * 0.06, tw = cell * tc.length;
  let digits = "";
  for (let i = 0; i < tc.length; i++) digits += $.text(tc[i], Object.assign({}, f, { ls: 0, x: x1 - tw + cell * (i + 0.5), y: midY($, f, cyBot), anchor: "middle", fill: ink }));
  s += $.g({ extra: sh }, M.part("timecode", { at: tin + 0.3, in: "fade", dur: 0.2, out: "none", box: { x: x1 - tw, y: cyBot - row / 2, w: tw, h: row } }, digits));
  return s;
}
