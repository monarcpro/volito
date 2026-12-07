function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), st = (p.stations || []).slice(0, 6), n = st.length, each = p.dwell + 0.7;
  // Where the camera is, in stations: a dwell, then an eased glide to the next.
  var pos = 0;
  for (var i = 1; i < n; i++) { var ts = tin + 0.5 + (i - 1) * each + p.dwell; pos += $.E.inOut3($.seg(t, ts, ts + 0.7)); if (t >= ts) $.enter(t, ts, { dx: W * 0.5 }); }
  var cw = Math.min(A.w * (A.wide ? 0.44 : 0.84), 860 * k), ch = Math.min(A.h * 0.62, cw * (A.wide ? 0.72 : 1.05)), pitch = cw * 1.5, cy = H / 2 + 30 * k;
  // The stage slides a little too: far things move less than near ones.
  var s = M.part("stage", { "in": "none", out: "none", vary: false }, '<g transform="translate(' + n5(-pos * W * 0.05) + ' 0)"><g transform="translate(' + n5(-W * 0.1) + ' 0) scale(1.3 1)">' + stage($, { light: [0.5, 0.5], depth: "grid" }) + "</g></g>");
  var row = "", icons = ["doc", "mic", "reel", "upload", "sparkle", "chart"];
  // A rail through every station.
  row += $.line(W / 2 - pos * pitch - pitch * 0.4, cy + ch / 2 + 54 * k, W / 2 + (n - 1 - pos) * pitch + pitch * 0.4, cy + ch / 2 + 54 * k, { stroke: $.rgba(c.fg, 0.18), sw: 3 * k });
  st.forEach(function (it, j) {
    var cx = W / 2 + (j - pos) * pitch, near = Math.max(0, 1 - Math.abs(j - pos));
    if (cx + cw / 2 < -50 || cx - cw / 2 > W + 50) return;
    row += featureCard($, cx - cw / 2, cy - ch / 2, cw, ch, { icon: icons[j % 6], title: it.title, body: it.body, lit: near, loose: true }) + $.rect(cx - cw / 2, cy - ch / 2, cw, ch, { r: Math.min(24 * k, $.style.radius), fill: $.rgba("#000000", 0.4 * (1 - near)) });
    row += $.circle(cx, cy + ch / 2 + 54 * k, (10 + 6 * near) * k, { fill: near > 0.5 ? c.accent : c.bg, stroke: near > 0.5 ? c.accent : $.rgba(c.fg, 0.4), sw: 2.5 * k });
  });
  s += M.part("stations", { at: tin, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: { x: W / 2 - cw / 2, y: cy - ch / 2, w: cw, h: ch } }, row);
  var mf = Object.assign({}, $.font("mono"), { size: 30 * k, weight: 700, ls: 0.12 }), label = "0" + (Math.min(n - 1, Math.round(pos)) + 1) + " / 0" + n;
  s += M.text("marker", Object.assign({ at: tin + 0.3, "in": "fade", dur: 0.5, out: "none" }, mf, { x: W / 2, y: capTopY($, mf, Math.max(A.y, cy - ch / 2 - 80 * k)), anchor: "middle", fill: c.mute }), label);
  return s;
}
