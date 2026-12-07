function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.2), pace = Number(p.pace), name = String(p.person || "");
  // The avatar's place: left of the middle on a wide frame, above it on a tall one. Everything else is laid out from it.
  const r = Math.min(W, H) * 0.09, side = !A.tall, ax = side ? W / 2 - Math.min(A.w * 0.28, 420 * k) : W / 2, ay = side ? H / 2 : H * 0.4;
  const bx = side ? ax + r + 44 * k : A.x + A.w * 0.06, bw = side ? Math.min(A.x + A.w - bx, 760 * k) : A.w * 0.88, by = side ? ay : ay + r + 60 * k, mid = side ? "start" : "middle", tx = side ? bx : W / 2;
  const n = 6, i = Math.floor((t - tin) / pace), end = tin + n * pace, last = t >= end, tones = [c.accent, c.accent2, c.green, c.accent, c.accent2, c.green];
  let s = stageOn($, M, { light: [ax / W, ay / H], tone: last ? c.accent : tones[Math.max(0, i) % 6], depth: last ? "rings" : "none" });
  const nf = Object.assign({}, $.font("display"), { size: 46 * k }), tf = Object.assign({}, $.font("text"), { size: 32 * k, weight: 500 }), mf = Object.assign({}, $.font("mono"), { size: 24 * k });
  const bar = function (y, w, a) { return $.rect(side ? bx : W / 2 - w / 2, y, w, 18 * k, { r: 9 * k, fill: $.rgba(c.fg, a || 0.12) }); };
  let m = "";
  if (!last && t >= tin) {
    const y0 = side ? by - 70 * k : by;
    if (i === 0) m = $.text(name, Object.assign({}, nf, { x: tx, y: y0, anchor: mid, fill: c.fg })) + $.rect(side ? bx : W / 2 - bw * 0.35, y0 + 74 * k, bw * 0.7, 96 * k, { r: 28 * k, fill: c.surface, stroke: c.line, sw: 1.5 * k }) + $.text("On my way — two minutes", Object.assign({}, tf, { x: (side ? bx : W / 2 - bw * 0.35) + 30 * k, y: midY($, tf, y0 + 122 * k), fill: c.fg }));
    else if (i === 1) m = $.text(name, Object.assign({}, nf, { size: 60 * k, x: tx, y: y0 - 10 * k, anchor: mid, fill: c.fg })) + $.text("Product designer · 2,418 followers", Object.assign({}, tf, { x: tx, y: y0 + 66 * k, anchor: mid, fill: c.mute })) + $.rect(side ? bx : W / 2 - 110 * k, y0 + 126 * k, 220 * k, 66 * k, { r: 33 * k, fill: c.accent }) + $.text("Follow", Object.assign({}, tf, { weight: 700, x: (side ? bx : W / 2 - 110 * k) + 110 * k, y: midY($, tf, y0 + 159 * k), anchor: "middle", fill: $.on(c.accent) }));
    else if (i === 2) m = $.text(name + "  ·  2h", Object.assign({}, mf, { x: tx, y: y0, anchor: mid, fill: c.mute })) + bar(y0 + 52 * k, bw * 0.86, 0.2) + bar(y0 + 88 * k, bw * 0.7, 0.2) + bar(y0 + 124 * k, bw * 0.4, 0.2) + $.icon("heart", side ? bx : W / 2 - 60 * k, y0 + 166 * k, 36 * k, { color: c.accent, sw: 2.4 }) + $.text("128", Object.assign({}, mf, { x: (side ? bx : W / 2 - 60 * k) + 48 * k, y: y0 + 172 * k, fill: c.fg }));
    else if (i === 3) { for (let q = 0; q < 3; q++) { const u = ((t * 1.4 + q / 3) % 1); m += $.circle(ax, ay, r * (1.1 + u * 1.3), { stroke: c.green, sw: 4 * k, op: 0.7 * (1 - u) }); } m += $.text("Calling " + name.split(" ")[0] + "…", Object.assign({}, nf, { x: tx, y: y0 + 10 * k, anchor: mid, fill: c.fg })) + $.circle((side ? bx : W / 2 - 60 * k) + 36 * k, y0 + 140 * k, 36 * k, { fill: c.red }) + $.circle((side ? bx : W / 2 - 60 * k) + 132 * k, y0 + 140 * k, 36 * k, { fill: c.green }); }
    else if (i === 4) m = $.text("#1", Object.assign({}, nf, { size: 70 * k, x: tx, y: y0 - 16 * k, anchor: mid, fill: readable($, c.accent, c.bg, 3) })) + $.text(name, Object.assign({}, tf, { weight: 700, x: tx, y: y0 + 70 * k, anchor: mid, fill: c.fg })) + $.rect(side ? bx : W / 2 - bw * 0.4, y0 + 128 * k, bw * 0.8, 22 * k, { r: 11 * k, fill: $.rgba(c.fg, 0.1) }) + $.rect(side ? bx : W / 2 - bw * 0.4, y0 + 128 * k, bw * 0.66, 22 * k, { r: 11 * k, fill: c.accent });
    else m = $.rect(side ? bx : W / 2 - bw / 2, y0 - 10 * k, bw, 150 * k, { r: 28 * k, fill: c.surface, stroke: c.line, sw: 1.5 * k, shadow: "md" }) + $.text(name + " mentioned you", Object.assign({}, tf, { weight: 700, x: (side ? bx : W / 2 - bw / 2) + 34 * k, y: y0 + 22 * k, fill: c.fg })) + $.text("“This is the one I told you about.”", Object.assign({}, fitFont($, "“This is the one I told you about.”", "text", 30 * k, bw - 68 * k, { weight: 500 }), { x: (side ? bx : W / 2 - bw / 2) + 34 * k, y: y0 + 74 * k, fill: c.mute }));
  }
  s += M.part("scenes", { at: tin, in: "none", out: "none", vary: false }, m);
  // The last cut: the avatar is your mark now, and the name comes out from behind it.
  if (last) {
    const g = $.E.out3($.seg(t, end + 0.25, end + 0.85)), bf = fitFont($, $.case(String(p.brand || "")), "display", 130 * k, side ? A.x + A.w - bx : A.w * 0.9, { ls: -0.03 }), tg = String(p.tagline || "");
    s += M.part("avatar", { at: end, in: "none", out: "fade", vary: false, box: { x: ax - r, y: ay - r, w: r * 2, h: r * 2 } }, $.g({ transform: $.tf({ s: 1 + 0.12 * $.bump(t, end, 0.06, 0.3), ox: ax, oy: ay }) }, logoMark($, "logo", String(p.brand || ""), ax, ay, r * 2, {})));
    const id = $.uid("am");
    $.def('<clipPath id="' + id + '"><rect x="' + $.fx(side ? ax + r : 0) + '" y="0" width="' + W + '" height="' + H + '"/></clipPath>');
    s += M.part("brand", { at: end + 0.25, in: "none", out: "fade", vary: false }, '<g clip-path="url(#' + id + ')">' + $.text($.case(String(p.brand || "")), Object.assign({}, bf, { x: tx - (side ? (1 - g) * 300 * k : 0), y: side ? midY($, bf, ay - (tg ? 22 * k : 0)) : by + (1 - g) * 40 * k, anchor: mid, fill: c.fg, op: g })) + "</g>" + (tg ? $.text(tg, Object.assign({}, fitFont($, tg, "text", 36 * k, bw, { weight: 500 }), { x: tx, y: side ? ay + bf.size * 0.42 : by + bf.size * 1.15, anchor: mid, fill: c.mute, op: $.fadeIn(t, end + 0.8, 0.4) })) : ""));
  } else s += M.part("avatar", { at: tin, in: "pop", dur: 0.4, out: "none", vary: false, box: { x: ax - r, y: ay - r, w: r * 2, h: r * 2 } }, avatar($, "photo", ax, ay, r, { name: name, ring: c.bg }));
  return s;
}
