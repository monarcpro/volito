function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.2), brand = $.case(String(p.brand || "")), tg = String(p.tagline || "");
  let s = stageOn($, M, { light: [0.5, 0.48], depth: "rings" });
  // The window, leaning back; the little mark lives in the top corner of its sidebar.
  const ww = Math.min(A.w * 0.9, A.h * 1.5), wh = ww / 1.6, wx = (W - ww) / 2, wy = (H - wh) / 2, lx = wx + ww * 0.07, ly = wy + wh * 0.2, cut = tin + 2.1, z = $.E.in3($.seg(t, tin + 0.7, cut)), zoom = 1 + z * 13;
  if (t < cut) {
    const u = windowUI($, wx, wy, ww, wh, { title: brand }), sb = u.body.w * 0.16, sc = screenIn($, t, "screenshot", { x: u.body.x + sb, y: u.body.y, w: u.body.w - sb, h: u.body.h }, {});
    let win = u.m + sc.m + $.rect(u.body.x, u.body.y, sb, u.body.h, { fill: $.mix(c.surface, c.fg, 0.05) });
    for (let i = 0; i < 5; i++) win += $.rect(u.body.x + sb * 0.16, u.body.y + wh * 0.22 + i * 44 * k, sb * 0.68, 16 * k, { r: 8 * k, fill: $.rgba(c.fg, i ? 0.1 : 0.2) });
    win += logoMark($, "logo", brand, lx, ly, sb * 0.42, {});
    s += M.part("window", { at: tin, in: "rise", distance: 50, dur: 0.7, out: "none", vary: false, box: { x: wx, y: wy, w: ww, h: wh } }, '<g opacity="' + $.fx(1 - $.seg(z, 0.86, 1)) + '" transform="translate(' + $.fx(W / 2) + " " + $.fx(H / 2) + ") scale(" + n5(zoom) + ") translate(" + $.fx(-lx - (W / 2 - lx) * (1 - z)) + " " + $.fx(-ly - (H / 2 - ly) * (1 - z)) + ') skewY(' + $.fx(-4 * (1 - z)) + ')">' + win + "</g>");
  }
  // The mark, full size where the speck was; then it steps aside for the name.
  if (t >= cut - 0.12) {
    const bf = fitFont($, brand, "display", 170 * k, A.w * (A.wide ? 0.6 : 0.9), { ls: -0.03 }), bw = $.measure(brand, bf), wide = A.wide, out = $.E.inOut3($.seg(t, cut + 0.7, cut + 1.4)), size = Math.min(W, H) * 0.24, ms = size * (1 - 0.25 * out), gapx = 40 * k, left = W / 2 - (size * 0.75 + gapx + bw) / 2;
    const mx = wide ? W / 2 + (left + size * 0.375 - W / 2) * out : W / 2, my = wide ? H / 2 : H / 2 - out * bf.size * 0.8;
    s += M.part("mark", { at: cut - 0.12, in: "none", out: "fade", vary: false, box: { x: mx - ms / 2, y: my - ms / 2, w: ms, h: ms } }, $.g({ op: $.seg(t, cut - 0.12, cut + 0.05), transform: $.tf({ s: 1.5 - 0.5 * $.E.out3($.seg(t, cut - 0.12, cut + 0.4)), ox: mx, oy: my }) }, logoMark($, "logo", brand, mx, my, ms, {})));
    const nx = wide ? left + size * 0.75 + gapx : W / 2, ny = wide ? midY($, bf, H / 2 - (tg ? 22 * k : 0)) : H / 2 - bf.size * 0.8 + size * 0.375 + 44 * k;
    s += M.text("name", Object.assign({ at: cut + 1.15, in: "rise", split: "letters", stagger: 0.04, distance: 30, dur: 0.5, out: "fade" }, bf, { x: nx, y: ny, anchor: wide ? "start" : "middle", fill: c.fg }), brand);
    if (tg) { const gf = fitFont($, tg, "text", 38 * k, wide ? Math.max(bw, 500 * k) : A.w * 0.9, { weight: 500 }); s += M.text("tagline", Object.assign({ at: cut + 1.6, in: "fade", dur: 0.5, out: "fade" }, gf, { x: wide ? nx + 4 * k : W / 2, y: wide ? H / 2 + bf.size * 0.44 : ny + bf.size * 1.15, anchor: wide ? "start" : "middle", fill: c.mute }), tg); }
  }
  return s;
}
