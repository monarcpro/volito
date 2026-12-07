function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), cards = (p.cards || []).slice(0, 6), n = cards.length, each = p.hold + 0.75;
  var s = ground($, M, { light: [0.5, 0.5], depth: "rings" });
  var pos = 0;
  for (var i = 1; i < n; i++) { var ts = tin + 0.5 + (i - 1) * each + p.hold; pos += $.E.inOut3($.seg(t, ts, ts + 0.75)); if (t >= ts) $.enter(t, ts, { dy: 300 }); }
  var cw = Math.min(A.w * (A.wide ? 0.5 : 0.84), 900 * k), ch = cw * (A.wide ? 0.56 : 0.8), icons = ["video", "reel", "msg", "upload", "sparkle", "chart"], draw = [];
  cards.forEach(function (it, j) {
    // z: 0 at the plane in focus, positive beyond it, negative once it has passed the camera.
    var z = j - pos, sc = z >= 0 ? 1 / (1 + z * 0.55) : 1 + (-z) * 1.5, op = z >= 0 ? Math.max(0, 1 - z * 0.3) : Math.max(0, 1 + z * 2.2);
    if (op <= 0.01) return;
    draw.push({ z: z, sc: sc, op: op, it: it, j: j });
  });
  draw.sort(function (a, b) { return b.z - a.z; });
  var out = "";
  draw.forEach(function (d) {
    var cx = W / 2 + (d.j % 2 ? 1 : -1) * W * 0.07 * Math.max(0, d.z), cy = H / 2 - Math.max(0, d.z) * H * 0.07, focus = Math.max(0, 1 - Math.abs(d.z));
    var m = featureCard($, cx - cw / 2, cy - ch / 2, cw, ch, { icon: icons[d.j % 6], title: d.it.title, body: d.it.body, lit: focus }) + $.rect(cx - cw / 2, cy - ch / 2, cw, ch, { r: Math.min(24 * k, $.style.radius), fill: $.rgba("#000000", 0.34 * (1 - focus)) });
    out += '<g opacity="' + $.fx(d.op) + '">' + defocus($, '<g transform="' + $.tf({ s: d.sc, ox: cx, oy: cy }) + '">' + m + "</g>", (1 - focus) * 9 * k * Math.min(2, Math.abs(d.z)), cx - cw * d.sc * 0.6, cy - ch * d.sc * 0.6, cw * d.sc * 1.2, ch * d.sc * 1.2) + "</g>";
  });
  return s + M.part("cards", { at: tin, "in": "fade", dur: 0.6, out: "none", vary: false, box: { x: W / 2 - cw / 2, y: H / 2 - ch / 2, w: cw, h: ch } }, out);
}
