function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.2), tc = tin + Number(p.at), g = $.E.inOut3($.seg(t, tc, tc + 0.7));
  let s = stageOn($, M, { light: [0.5, 0.48], depth: "rings" });
  // The pieces: where each floats (as fractions of the safe area), how big, what it is.
  const pieces = [["win", 0.2, 0.3, 0.4, 0.5], ["win", 0.74, 0.34, 0.36, 0.44], ["win", 0.62, 0.72, 0.42, 0.4], ["palette", 0.3, 0.76, 0.34, 0.2], ["icon", 0.12, 0.62, 0.07, 0], ["icon", 0.9, 0.66, 0.07, 0], ["icon", 0.46, 0.14, 0.07, 0], ["icon", 0.88, 0.12, 0.07, 0], ["icon", 0.5, 0.94, 0.07, 0]];
  const icons = ["mail", "calendar", "chat", "chart", "search"], tints = [c.accent, c.accent2, c.green, c.accent, c.accent2];
  let m = "", q = 0;
  pieces.forEach(function (pc, i) {
    const at = tin + i * 0.08, a = $.E.out3($.seg(t, at, at + 0.5));
    if (a <= 0 || g >= 1) return;
    const dx = Math.sin(t * 0.5 + i * 1.7) * 16 * k, dy = Math.cos(t * 0.42 + i * 2.3) * 12 * k, cx = A.x + A.w * pc[1] + dx, cy = A.y + A.h * pc[2] + dy, w = (A.wide ? A.w : A.w * 1.5) * pc[3] * (pc[0] === "icon" ? 1 : 0.9), h = pc[0] === "icon" ? w : (A.wide ? A.h : A.h * 0.6) * pc[4];
    // Drawn toward the middle, shrinking: the far ones leave a touch later.
    const lag = i * 0.03, e = $.clamp((g - lag) / (1 - 0.27)), x = cx + (W / 2 - cx) * e, y = cy + (H / 2 - cy) * e, sc = (0.9 + 0.1 * a) * (1 - 0.92 * e);
    let piece;
    if (pc[0] === "win") { const u = windowUI($, x - w / 2, y - h / 2, w, h, { title: ["Inbox", "Roadmap", "Notes"][i % 3] }); piece = u.m + $.rect(u.body.x + 20 * k, u.body.y + 20 * k, u.body.w * 0.5, 16 * k, { r: 8 * k, fill: $.rgba(c.fg, 0.16) }) + $.rect(u.body.x + 20 * k, u.body.y + 52 * k, u.body.w - 40 * k, 12 * k, { r: 6 * k, fill: $.rgba(c.fg, 0.08) }) + $.rect(u.body.x + 20 * k, u.body.y + 78 * k, u.body.w * 0.7, 12 * k, { r: 6 * k, fill: $.rgba(c.fg, 0.08) }) + $.rect(u.body.x + 20 * k, u.body.y + u.body.h - 70 * k, u.body.w * 0.3, 44 * k, { r: 12 * k, fill: tints[i % 5] }); }
    else if (pc[0] === "palette") piece = $.rect(x - w / 2, y - h / 2, w, h, { r: 22 * k, fill: c.surface, stroke: c.line, sw: 1.5 * k, shadow: "lg" }) + $.icon("search", x - w / 2 + 24 * k, y - h / 2 + 22 * k, 30 * k, { color: c.mute, sw: 2.2 }) + $.rect(x - w / 2 + 70 * k, y - h / 2 + 30 * k, w * 0.5, 14 * k, { r: 7 * k, fill: $.rgba(c.fg, 0.14) }) + $.rect(x - w / 2 + 16 * k, y - h / 2 + 76 * k, w - 32 * k, Math.max(10 * k, h - 96 * k), { r: 12 * k, fill: $.mix(c.surface, c.accent, 0.16) });
    else { const sz = w * 0.8; piece = $.rect(x - sz / 2, y - sz / 2, sz, sz, { r: sz * 0.26, fill: tints[q % 5], shadow: "md" }) + $.icon(icons[q % 5], x - sz * 0.27, y - sz * 0.27, sz * 0.54, { color: $.on(tints[q % 5]), sw: 2.2 }); q++; }
    m += $.g({ op: a * (1 - $.seg(e, 0.8, 1)), transform: $.tf({ s: sc, ox: x, oy: y }) }, piece);
  });
  s += M.part("workspace", { at: tin, in: "none", out: "none", vary: false }, m);
  // The mark lands where they met, then gives way to the name.
  const land = tc + 0.55, out = $.E.inOut3($.seg(t, land + 0.8, land + 1.5)), brand = $.case(String(p.brand || "")), tg = String(p.tagline || ""), size = Math.min(W, H) * 0.2;
  const bf = fitFont($, brand, "display", 150 * k, A.w * (A.wide ? 0.6 : 0.9), { ls: -0.03 }), bw = $.measure(brand, bf), wide = A.wide, gapx = 36 * k, left = W / 2 - (size * 0.7 + gapx + bw) / 2, mx = wide ? W / 2 + (left + size * 0.35 - W / 2) * out : W / 2, my = wide ? H / 2 : H / 2 - out * (bf.size * 0.75), ms = size * (1 - 0.3 * out);
  if (t >= land) {
    s += M.part("mark", { at: land, in: "none", out: "fade", vary: false, box: { x: mx - ms / 2, y: my - ms / 2, w: ms, h: ms } }, $.g({ transform: $.tf({ s: Math.min(1.12, $.pop(t, land)), ox: mx, oy: my }) }, logoMark($, "logo", brand, mx, my, ms, {})));
    if (out > 0.05) {
      s += M.part("brand", { at: land + 0.9, in: "none", out: "fade", vary: false }, $.text(brand, Object.assign({}, bf, { x: wide ? left + size * 0.7 + gapx : W / 2, y: wide ? midY($, bf, H / 2 - (tg ? 20 * k : 0)) : my + ms / 2 + 40 * k, anchor: wide ? "start" : "middle", fill: c.fg, op: $.seg(out, 0.3, 1) })) +
        (tg ? $.text(tg, Object.assign({}, fitFont($, tg, "text", 36 * k, wide ? bw + 200 * k : A.w * 0.9, { weight: 500 }), { x: wide ? left + size * 0.7 + gapx + 4 * k : W / 2, y: wide ? H / 2 + bf.size * 0.42 : my + ms / 2 + 40 * k + bf.size * 1.15, anchor: wide ? "start" : "middle", fill: c.mute, op: $.fadeIn(t, land + 1.5, 0.4) })) : ""));
    }
  }
  return s;
}
