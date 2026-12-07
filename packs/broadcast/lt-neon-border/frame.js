function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const k = $.k * (A.tall ? 1.3 : 1.24);
  const tin = landOn($, p.name, $.beat("in", 0.15));
  const right = p.side === "right", side = right ? "right" : "left";
  const name = $.case(p.name), role = String(p.role || "");
  const ground = "#0B0D12", ink = "#F5F7FA";
  const accent = readable($, c.accent, ground, 3), hot = $.mix(accent, "#FFFFFF", 0.55);
  const maxW = A.w * (A.tall ? 0.9 : 0.5);
  const padX = 40 * k, padY = 30 * k;
  const nf = fitFont($, name, "display", 54 * k, maxW - padX * 2, { ls: -0.015 });
  const rf = fitFont($, role, "text", 29 * k, maxW - padX * 2, { weight: 500 });
  const gap = role ? 20 * k : 0;
  const w = padX * 2 + Math.max($.measure(name, nf), role ? $.measure(role, rf) : 0);
  const h = padY * 2 + capSize($, nf) + (role ? gap + capSize($, rf) : 0);
  const y = (A.tall ? H * 0.64 : A.square ? H * 0.72 : H * 0.76) - h / 2;
  const x = right ? W - A.x - w : A.x;
  const r = Math.min(26 * k, h / 2);
  // The edge as one closed path from the top-left corner's end, clockwise.
  const d = "M" + $.fx(x + r) + " " + $.fx(y) + "H" + $.fx(x + w - r) + "A" + $.fx(r) + " " + $.fx(r) + " 0 0 1 " + $.fx(x + w) + " " + $.fx(y + r) + "V" + $.fx(y + h - r) + "A" + $.fx(r) + " " + $.fx(r) + " 0 0 1 " + $.fx(x + w - r) + " " + $.fx(y + h) + "H" + $.fx(x + r) + "A" + $.fx(r) + " " + $.fx(r) + " 0 0 1 " + $.fx(x) + " " + $.fx(y + h - r) + "V" + $.fx(y + r) + "A" + $.fx(r) + " " + $.fx(r) + " 0 0 1 " + $.fx(x + r) + " " + $.fx(y) + "Z";
  const arc = (Math.PI * r) / 2, top = w - 2 * r, sideLen = h - 2 * r, P = 2 * top + 2 * sideLen + 4 * arc;
  // Where each corner's middle is along the edge.
  const corners = [top + arc / 2, top + arc + sideLen + arc / 2, 2 * top + 2 * arc + sideLen + arc / 2, 2 * top + 3 * arc + 2 * sideLen + arc / 2];
  const laps = Math.max(0, t - tin) * (p.speed / 5);
  let head;
  if (p.movement === "glide") head = laps * P;
  else {
    // Corner to corner: each quarter lap is one hop that starts slowly, races and lands.
    const q = laps * 4, hop = Math.floor(q), u = q - hop, e = u < 0.5 ? 16 * u * u * u * u * u : 1 - Math.pow(-2 * u + 2, 5) / 2;
    const a = corners[hop % 4] + Math.floor(hop / 4) * P, bIdx = (hop + 1) % 4, b = corners[bIdx] + Math.floor((hop + 1) / 4) * P;
    head = a + (b - a) * e;
  }
  const len = P * 0.16, g = Math.max(0, p.glow);
  const dash = function (hd, sw, col, op) {
    const off = -(((hd - len) % P) + P) % P;
    return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + $.fx(sw) + '" stroke-linecap="round" stroke-opacity="' + $.fx(op) + '" stroke-dasharray="' + $.fx(len) + " " + $.fx(P - len) + '" stroke-dashoffset="' + $.fx(off) + '"/>';
  };
  const fid = $.uid("nb"), pad = 60 * k;
  $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="' + $.fx(x - pad) + '" y="' + $.fx(y - pad) + '" width="' + $.fx(w + pad * 2) + '" height="' + $.fx(h + pad * 2) + '"><feGaussianBlur stdDeviation="' + $.fx(11 * k) + '"/></filter>');
  let light = "";
  for (let i = 0; i < 2; i++) {
    const hd = head + (i * P) / 2;
    if (g > 0) light += '<g filter="url(#' + fid + ')">' + dash(hd, 16 * k, accent, Math.min(1, 0.75 * g)) + "</g>" + dash(hd, 8 * k, accent, Math.min(1, 0.45 * g));
    light += dash(hd, 3.2 * k, hot, 1);
  }
  const leave = { out: "fade", outDur: 0.35 };
  const tx = right ? x + w - padX : x + padX, anchor = right ? "end" : "start";
  const ys = role ? stackY($, [nf, rf], gap, y + h / 2) : [midY($, nf, y + h / 2)];
  let s = M.part("panel", Object.assign({ at: tin, in: "pop", origin: side, dur: 0.5, box: { x: x, y: y, w: w, h: h } }, leave), $.rect(x, y, w, h, { r: r, fill: ground, stroke: $.rgba(accent, 0.28), sw: 1.5 * k, shadow: "lg" }));
  s += M.part("light", Object.assign({ at: tin + 0.25, in: "fade", dur: 0.4, vary: false, box: { x: x, y: y, w: w, h: h } }, leave), light);
  s += M.text("name", Object.assign({ at: tin + 0.22, in: "rise", distance: 18, dur: 0.45 }, leave, nf, { x: tx, y: ys[0], anchor: anchor, fill: ink }), name);
  if (role) s += M.text("role", Object.assign({ at: tin + 0.36, in: "fade", dur: 0.4 }, leave, rf, { x: tx, y: ys[1], anchor: anchor, fill: "rgba(245,247,250,0.72)" }), role);
  return s;
}
