function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3);
  let s = litGround(M, $, t, { y: 0.34 });
  const words = (p.words || []).map(function (o) { return $.case(String(o && typeof o === "object" ? o[Object.keys(o)[0]] : o)); }).filter(Boolean);
  if (!words.length) return s;
  const f = Object.assign({}, $.font("display"), { size: 150 * k, ls: -0.02 }), ink = accentInk($);
  // The row is set word by word (and only the words in view), each with a dot after it.
  const gapW = f.size * 0.5, dotR = f.size * 0.07, wws = words.map(function (w) { return $.measure(w, f); });
  const lw = wws.reduce(function (m, n) { return m + n + gapW * 2; }, 0);
  const horizon = H * (A.tall ? 0.4 : 0.42), bottom = H * 1.06, N = 7, roll = t * 0.16 * p.speed;
  let rows = "";
  // Far rows first, so the near ones draw over them.
  const order = [];
  for (let r = 0; r < N; r++) order.push(((r + roll) % N + N) % N / N);
  order.sort(function (a, b) { return b - a; });
  order.forEach(function (d, n) {
    // d: 0 near the camera, 1 at the horizon.
    const near = Math.pow(1 - d, 1.7), y = horizon + (bottom - horizon) * near, sc = 0.16 + 1.25 * near;
    const op = Math.min(1, d * 9) * Math.min(1, (1 - d) * 2.4) * $.fadeIn(t, tin, 0.6), idx = Math.round(d * N + roll) % 2;
    const shift = (((t * 90 * k * p.speed * (idx ? 1 : -1)) % lw) + lw) % lw;
    let row = "";
    const half = W / 2 / sc, fill = idx ? ink : c.fg;
    for (let x0 = -half - shift - lw; x0 < half; x0 += lw) {
      let x = x0;
      for (let j = 0; j < words.length; j++) {
        if (x + wws[j] > -half && x < half) row += $.text(words[j], Object.assign({}, f, { within: { x: -1e5, y: -1e5, w: 2e5, h: 2e5 }, x: x, y: -f.size * 0.5, fill: fill }));
        if (x + wws[j] + gapW > -half && x + wws[j] + gapW < half) row += $.circle(x + wws[j] + gapW, -f.size * 0.5 + f.size * 0.56, dotR, { fill: fill });
        x += wws[j] + gapW * 2;
      }
    }
    rows += '<g opacity="' + $.fx(op * (0.25 + 0.75 * near)) + '" transform="translate(' + $.fx(W / 2) + " " + $.fx(y) + ") scale(" + $.fx(sc) + " " + $.fx(sc * 0.52) + ')">' + row + "</g>";
  });
  s += M.part("rows", { "in": "none", out: "fade", box: { x: 0, y: horizon, w: W, h: H - horizon } }, $.clip(0, horizon - 4 * k, W, H - horizon + 4 * k, 0, rows));
  const head = $.case(p.headline);
  if (head) { const hf = fitFont($, head, "display", Math.min(H * 0.16, 150 * k), A.w * 0.9, { ls: -0.035 }); s += M.text("headline", Object.assign({ at: tin + 0.2, "in": "rise", distance: 30, dur: 0.7, out: "fade" }, hf, { x: W / 2, y: midY($, hf, Math.max(A.y + hf.size * 0.6, horizon * 0.52)), anchor: "middle", fill: c.fg }), head); }
  return s;
}
