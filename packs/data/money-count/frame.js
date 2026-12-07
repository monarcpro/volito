function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15);
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const t0 = tin + 0.4, t1 = t0 + Number(p.seconds), g = $.E.out5($.seg(t, t0, t1)), v = Number(p.from) + (Number(p.to) - Number(p.from)) * g, done = t >= t1;
  const fmt = function (x) { return fmtNum(x, p.decimals, p.prefix, p.suffix); }, full = fmt(Number(p.to)), f = fitFont($, full, "display", Math.min(H * 0.3, 340 * k), A.w * 0.9, { ls: -0.04 }), cy = H / 2 + 20 * k;
  const hit = $.bump(t, t1, 0.07, 0.35), flash = 1 - $.seg(t, t1, t1 + 0.9), col = done ? $.mix(c.fg, c.green, 0.35 + 0.65 * flash) : c.fg, lf = Object.assign({}, $.font("mono"), { size: 28 * k, ls: 0.12 });
  if (done && flash > 0) s += $.rect(0, 0, W, H, { fill: $.gradient([[0, c.green, 0.3 * flash], [1, c.green, 0]], { radial: true, r: 0.6 }) });
  // Notes and coins, thrown up from behind the figure as it lands.
  if (p.burst && done) {
    const u = t - t1, L = Math.max(W, H);
    let m = "";
    for (let i = 0; i < 26; i++) {
      const h = function (q) { return $.hash(i * 9.1 + q * 4.7); }, a = -Math.PI / 2 + (h(1) - 0.5) * 2.4, sp = L * (0.5 + 0.6 * h(2)), e = (1 - Math.exp(-1.6 * u)) / 1.6, x = W / 2 + Math.cos(a) * sp * e, y = cy + Math.sin(a) * sp * e + L * 0.7 * (u - e) / 1.6 * 1.5;
      if (x < -60 * k || x > W + 60 * k || y > H + 60 * k || y < -60 * k) continue;
      const tf = "translate(" + $.fx(x) + " " + $.fx(y) + ") rotate(" + $.fx(u * (120 + 300 * h(3)) * (h(4) < 0.5 ? -1 : 1)) + ") scale(1 " + $.fx(Math.max(0.2, Math.abs(Math.cos(u * (4 + 6 * h(5)))))) + ")", sz = (0.8 + 0.5 * h(6)) * k;
      m += i % 3 === 0 ? '<g transform="' + tf + '"><circle r="' + $.fx(24 * sz) + '" fill="#F5C23B" stroke="#C99212" stroke-width="' + $.fx(4 * sz) + '"/><circle r="' + $.fx(13 * sz) + '" fill="none" stroke="#C99212" stroke-width="' + $.fx(3 * sz) + '"/></g>'
        : '<g transform="' + tf + '"><rect x="' + $.fx(-42 * sz) + '" y="' + $.fx(-22 * sz) + '" width="' + $.fx(84 * sz) + '" height="' + $.fx(44 * sz) + '" rx="' + $.fx(5 * sz) + '" fill="' + c.green + '"/><rect x="' + $.fx(-36 * sz) + '" y="' + $.fx(-16 * sz) + '" width="' + $.fx(72 * sz) + '" height="' + $.fx(32 * sz) + '" rx="' + $.fx(3 * sz) + '" fill="none" stroke="' + $.on(c.green) + '" stroke-width="' + $.fx(2 * sz) + '" opacity="0.5"/><circle r="' + $.fx(10 * sz) + '" fill="' + $.on(c.green) + '" opacity="0.5"/></g>';
    }
    s += M.part("burst", { at: t1, in: "none", out: "fade", vary: false }, m);
  }
  if (p.label) s += M.text("label", Object.assign({ at: tin, in: "fade", dur: 0.4 }, lf, { x: W / 2, y: cy - f.size * 0.62 - lf.size, anchor: "middle", fill: c.mute }), String(p.label).toUpperCase());
  return s + M.part("figure", { at: tin + 0.15, in: "rise", distance: 30, out: "fade", box: { x: W / 2 - $.measure(full, f) / 2, y: cy - f.size / 2, w: $.measure(full, f), h: f.size } }, $.g({ transform: $.tf({ s: 1 + 0.07 * hit, ox: W / 2, oy: cy }) }, $.text(fmt(v), Object.assign({}, f, { x: W / 2 - $.measure(full, f) / 2, y: midY($, f, cy), fill: col }))));
}
function sound($) {
  const tin = $.beat("in", 0.15), t0 = tin + 0.4, t1 = t0 + Number($.data.seconds), cues = [];
  for (let i = 0; i < 14; i++) cues.push({ at: t0 + (1 - Math.pow(1 - i / 14, 2)) * (t1 - t0), kind: "tick", level: 0.5 + i * 0.03, pitch: i });
  cues.push({ at: t1, kind: "ding", note: "E6", level: 0.9 }, { at: t1 + 0.02, kind: "shimmer", dur: 1.1, level: 0.6 }, { at: t1, kind: "sub", level: 0.5 });
  return { cues: cues, auto: false };
}
