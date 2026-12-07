function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.2), L = Math.max(W, H);
  // The lights: four soft pools of the brand's colours on a dark ground, wandering.
  const pools = [[c.accent, 0.3, 0.3, 0.5], [c.accent2, 0.72, 0.36, 0.46], [c.green, 0.5, 0.8, 0.42], [$.mix(c.accent, c.accent2, 0.5), 0.14, 0.78, 0.36]];
  const lights = function (shift, lift) {
    let m = "";
    pools.forEach(function (q, i) { m += $.circle(W * q[1] + Math.sin(t * 0.3 + i * 2.1) * L * 0.06 + shift, H * q[2] + Math.cos(t * 0.24 + i * 1.4) * L * 0.05, L * q[3], { fill: $.gradient([[0, $.mix(q[0], "#FFFFFF", lift), 0.9], [0.5, q[0], 0.4], [1, q[0], 0]], { radial: true }) }); });
    return m;
  };
  let s = M.part("ground", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: "#07080D" }), lights(0, 0), $.rect(0, 0, W, H, { fill: "#000000", op: 0.18 }));
  const glass = function (x, y, w, h, r, inner) {
    // Through the glass: the lights again, nudged and lifted, under a pale veil; then the rim.
    const id = $.uid("gc");
    $.def('<clipPath id="' + id + '"><rect x="' + $.fx(x) + '" y="' + $.fx(y) + '" width="' + $.fx(w) + '" height="' + $.fx(h) + '" rx="' + $.fx(r) + '"/></clipPath>');
    return $.rect(x, y + 14 * k, w, h, { r: r, fill: "#000000", op: 0.22 }) + '<g clip-path="url(#' + id + ')">' + $.rect(x, y, w, h, { fill: "#0B0D14" }) + lights(-28 * k, 0.35) + $.rect(x, y, w, h, { fill: "#FFFFFF", op: 0.13 }) + $.rect(x, y, w, h * 0.5, { fill: $.gradient([[0, "#FFFFFF", 0.16], [1, "#FFFFFF", 0]], { angle: 180 }) }) + "</g>" +
      $.rect(x, y, w, h, { r: r, stroke: $.gradient([[0, "#FFFFFF", 0.75], [0.5, "#FFFFFF", 0.12], [1, "#FFFFFF", 0.4]], { angle: 135 }), sw: 2 * k }) + inner;
  };
  const items = (p.items || []).slice(0, 4), n = items.length, ink = "#FFFFFF", soft = "rgba(255,255,255,0.72)";
  const tf = Object.assign({}, $.font("display"), { size: 34 * k }), lf = Object.assign({}, $.font("text"), { size: 30 * k, weight: 500 }), mf = Object.assign({}, $.font("mono"), { size: 22 * k });
  if (p.kind === "widgets") {
    // Figures in a row (a column on a tall frame), a wide panel under them, pills at the foot.
    const cols = A.tall ? 1 : Math.min(3, n), gapc = 26 * k, cw = (Math.min(A.w, 1500 * k) - gapc * (cols - 1)) / cols, chh = (A.tall ? 190 : 230) * k, x0 = (W - (cw * cols + gapc * (cols - 1))) / 2, shown = items.slice(0, A.tall ? 3 : cols);
    const pills = String(p.pills || "").split("|").map(function (x) { return x.trim(); }).filter(Boolean), total = (A.tall ? shown.length : 1) * (chh + gapc) + (A.tall ? 0 : 240 * k + gapc) + (pills.length ? 80 * k : 0), y0 = A.y + (A.h - total) / 2;
    let y = y0;
    shown.forEach(function (it, i) {
      const x = A.tall ? x0 : x0 + i * (cw + gapc), yy = A.tall ? y0 + i * (chh + gapc) : y0, at = tin + 0.15 + i * 0.14, vf = fitFont($, String(it.value || ""), "display", 84 * k, cw - 60 * k, { ls: -0.03 });
      s += M.part("cards", { at: at, in: "rise", distance: 34, dur: 0.6, out: "fade", box: { x: x, y: yy, w: cw, h: chh } }, glass(x, yy + Math.sin(t * 0.8 + i) * 5 * k, cw, chh, 34 * k, $.text(String(it.title).toUpperCase(), Object.assign({}, mf, { ls: 0.1, x: x + 30 * k, y: yy + 28 * k + Math.sin(t * 0.8 + i) * 5 * k, fill: soft })) + $.text(String(it.value || ""), Object.assign({}, vf, { x: x + 30 * k, y: yy + 64 * k + Math.sin(t * 0.8 + i) * 5 * k, fill: ink })) + $.text(String(it.line || ""), Object.assign({}, fitFont($, String(it.line || ""), "text", 26 * k, cw - 60 * k, { weight: 500 }), { x: x + 30 * k, y: yy + chh - 54 * k + Math.sin(t * 0.8 + i) * 5 * k, fill: soft }))));
    });
    y = y0 + (A.tall ? shown.length * (chh + gapc) : chh + gapc);
    if (!A.tall) {
      const pw = cw * cols + gapc * (cols - 1), ph = 240 * k;
      let bars = "";
      for (let i = 0; i < 18; i++) { const hgt = (0.25 + 0.7 * $.hash(i * 3.7)) * (ph - 110 * k) * $.E.out3($.seg(t, tin + 0.7 + i * 0.03, tin + 1.3 + i * 0.03)); bars += $.rect(x0 + 34 * k + i * ((pw - 68 * k) / 18), y + ph - 34 * k - hgt, (pw - 68 * k) / 18 - 8 * k, hgt, { r: 6 * k, fill: "#FFFFFF", op: i === 13 ? 0.95 : 0.4 }); }
      s += M.part("cards", { at: tin + 0.55, in: "rise", distance: 34, dur: 0.6, out: "fade", box: { x: x0, y: y, w: pw, h: ph } }, glass(x0, y, pw, ph, 34 * k, $.text("ACTIVITY", Object.assign({}, mf, { ls: 0.1, x: x0 + 34 * k, y: y + 28 * k, fill: soft })) + bars));
      y += ph + gapc;
    }
    let px = x0;
    pills.forEach(function (pl, i) { const w = $.measure(pl, lf) + 60 * k; s += M.part("pills", { at: tin + 0.9 + i * 0.08, in: "pop", out: "fade", box: { x: px, y: y, w: w, h: 62 * k } }, glass(px, y, w, 62 * k, 31 * k, $.text(pl, Object.assign({}, lf, { size: 26 * k, x: px + w / 2, y: midY($, { family: lf.family, size: 26 * k }, y + 31 * k), anchor: "middle", fill: ink })))); px += w + 16 * k; });
    return s;
  }
  // Notifications: one under another, each dropping in from above on a spring.
  const cw = Math.min(A.w * (A.wide ? 0.52 : 0.96), 900 * k), chh = 150 * k, gapc = 22 * k, x = (W - cw) / 2, y0 = A.y + (A.h - (n * chh + (n - 1) * gapc)) / 2;
  items.forEach(function (it, i) {
    const at = tin + 0.2 + i * 0.5, g = t <= at ? 0 : Math.min(1.08, $.spring(t - at, 2, 6)), y = y0 + i * (chh + gapc) - (1 - g) * 160 * k + Math.sin(t * 0.7 + i * 1.3) * 5 * k, tone = [c.accent, c.accent2, c.green, c.accent][i % 4];
    if (g <= 0) return;
    const inner = $.rect(x + 28 * k, y + 32 * k, 86 * k, 86 * k, { r: 22 * k, fill: tone }) + $.icon(["calendar", "chat", "dollar", "bell"][i % 4], x + 28 * k + 22 * k, y + 32 * k + 22 * k, 42 * k, { color: $.on(tone), sw: 2.2 }) +
      $.text(String(it.title), Object.assign({}, tf, { x: x + 140 * k, y: y + 34 * k, fill: ink })) + $.text(String(it.line || ""), Object.assign({}, fitFont($, String(it.line || ""), "text", lf.size, cw - 180 * k, { weight: 500 }), { x: x + 140 * k, y: y + 84 * k, fill: soft })) + $.text(String(it.value || ""), Object.assign({}, mf, { x: x + cw - 30 * k, y: y + 40 * k, anchor: "end", fill: soft }));
    s += M.part("cards", { at: at, in: "none", out: "fade", box: { x: x, y: y, w: cw, h: chh } }, $.g({ op: Math.min(1, g * 2) }, glass(x, y, cw, chh, 36 * k, inner)));
  });
  return s;
}
