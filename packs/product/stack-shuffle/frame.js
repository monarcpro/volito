function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), cards = (p.cards || []).slice(0, 5), n = cards.length;
  var s = ground($, M, { light: [0.5, 0.5], depth: "rings" }), hd = headTop($, M, p.headline, tin);
  s += hd.m;
  var top = A.y + hd.h, areaH = A.y + A.h - top, cw = Math.min(A.w * (A.wide ? 0.42 : 0.84), 820 * k), ch = Math.min(areaH * 0.56, cw * 0.62), cx = W / 2, cy = top + areaH / 2 + ch * 0.1;
  var each = p.hold + 0.55, shuffles = n - 1, icons = ["doc", "camera", "reel", "upload", "sparkle"];
  // Which card is where: each shuffle sends the back card to the front, and the rest step back a slot.
  var done = Math.max(0, Math.min(shuffles, Math.floor((t - tin - 0.8) / each))), u = done >= shuffles ? 0 : $.clamp((t - tin - 0.8 - done * each - p.hold) / 0.55);
  var draw = [];
  for (var i = 0; i < n; i++) {
    // Slot 0 is the front. After each shuffle every card sits one slot further forward, and the back one flies.
    var slot = ((i - done) % n + n) % n, flying = u > 0 && slot === n - 1, next = flying ? 0 : slot + (u > 0 ? $.E.inOut3(u) : 0);
    var depth = flying ? (n - 1) * (1 - $.E.inOut3(u)) : next, arc = flying ? Math.sin(Math.PI * u) : 0;
    draw.push({ i: i, z: flying ? (u > 0.5 ? -1 : n + 1) : depth, depth: depth, arc: arc, flying: flying });
  }
  draw.sort(function (a, b) { return b.z - a.z; });
  var out = "";
  draw.forEach(function (d) {
    var it = cards[d.i], y = cy - d.depth * ch * 0.13 - d.arc * ch * 1.1, sc = 1 - d.depth * 0.06, front = d.depth < 0.5 && !d.flying;
    var m = featureCard($, cx - cw / 2, y - ch / 2, cw, ch, { icon: icons[d.i % 5], title: it.title, body: it.body, lit: front ? 1 : 0 });
    m += $.rect(cx - cw / 2, y - ch / 2, cw, ch, { r: Math.min(24 * k, $.style.radius), fill: $.rgba("#000000", Math.min(0.36, 0.1 * d.depth)) });
    out += '<g transform="rotate(' + $.fx(d.arc * -7) + " " + $.fx(cx) + " " + $.fx(y) + ") " + $.tf({ s: sc + d.arc * 0.05, ox: cx, oy: y }) + '">' + m + "</g>";
  });
  for (var j = 0; j < shuffles; j++) { var ts = tin + 0.8 + j * each + p.hold; if (t >= ts) { $.enter(t, ts, { dy: ch }); $.pop(t, ts + 0.5); } }
  s += M.part("stack", { at: tin + 0.2, "in": "rise", distance: 70, dur: 0.7, ease: "expo", out: "none", box: { x: cx - cw / 2, y: cy - ch / 2, w: cw, h: ch } }, out);
  return s;
}
