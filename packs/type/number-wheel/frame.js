function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3);
  let s = litGround(M, $, t);
  const fixed = Math.abs(p.value).toFixed(p.decimals), parts = fixed.split(".");
  const shown = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (parts[1] ? "." + parts[1] : "");
  const full = String(p.prefix || "") + shown + String(p.suffix || ""), maxW = A.w * (A.wide ? 0.82 : 0.94);
  const f = fitFont($, full.replace(/\d/g, "8"), "display", Math.min(A.h * 0.32, 300 * k), maxW, { ls: -0.02 });
  const size = f.size, cell = $.measure("8", f) * 1.02, note = String(p.note || ""), kick = String(p.kicker || "").trim();
  const nf = fitFont($, note, "text", 38 * k, maxW, { weight: 500 });
  const ks = 30 * k, hk = kick ? ks * 2.4 : 0, g2 = note ? size * 0.3 : 0;
  const total = hk + capSize($, f) + (note ? g2 + capSize($, nf) : 0);
  let y = H / 2 - total / 2;
  if (kick) { const kl = kickerLabel($, kick, W / 2, y, { size: ks }); s += M.part("kicker", { at: tin - 0.15, "in": "fade", dur: 0.5, out: "fade", box: { x: kl.x, y: y, w: kl.w, h: kl.h } }, kl.m); y += hk; }
  // Every character has a cell: digits a fixed one, so the wheels sit still as they turn.
  const chars = Array.from(full), widths = chars.map(function (ch) { return /\d/.test(ch) ? cell : $.measure(ch, f) + size * 0.02; });
  const totalW = widths.reduce(function (m, n) { return m + n; }, 0), ty = capTopY($, f, y), cap = capSize($, f);
  const digits = chars.filter(function (ch) { return /\d/.test(ch); }).length;
  let x = W / 2 - totalW / 2, m = "", di = 0;
  const winTop = y - cap * 0.16, winH = cap * 1.32, step = cap * 1.36;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i], cx = x + widths[i] / 2;
    if (/\d/.test(ch)) {
      // Wheels stop from the right: the last digit first.
      const order = digits - 1 - di, t0 = tin + 0.15 + order * 0.13, e = $.E.out5($.seg(t, t0, t0 + 1.25 + order * 0.06));
      const target = Number(ch) + (p.turns + order) * 10, pos = target * e, lo = Math.floor(pos), fr = pos - lo;
      let reel = "";
      for (let j = 0; j < 2; j++) { const d = (((lo + j) % 10) + 10) % 10, dy = (j - fr) * -step; if (Math.abs(dy) < step) reel += $.text(String(d), Object.assign({}, f, { x: cx, y: ty - dy, anchor: "middle", fill: c.fg })); }
      m += $.clip(x - 2, winTop, widths[i] + 4, winH, 0, reel);
      if (t >= t0) $.bump(t, t0 + 1.25 + order * 0.06);
      di++;
    } else m += $.text(ch, Object.assign({}, f, { x: cx, y: ty, anchor: "middle", fill: /[.,]/.test(ch) ? c.fg : accentInk($), op: $.fadeIn(t, tin + 0.1, 0.4) }));
    x += widths[i];
  }
  s += M.part("number", { at: tin, "in": "fade", dur: 0.3, out: "fade", box: { x: W / 2 - totalW / 2, y: winTop, w: totalW, h: winH } }, m);
  if (note) s += M.text("note", Object.assign({ at: tin + 1.5 + digits * 0.13, "in": "rise", distance: 18, dur: 0.6, out: "fade" }, nf, { x: W / 2, y: capTopY($, nf, y + cap + g2), anchor: "middle", fill: c.mute }), note);
  return s;
}
function sound($) {
  const tin = $.beat("in", 0.3), n = String(Math.round(Math.abs($.data.value))).length, cues = [{ at: tin + 0.15, kind: "type", dur: 1.1 + n * 0.13, level: 0.5 }];
  for (let i = 0; i < n; i++) cues.push({ at: tin + 0.15 + i * 0.19 + 1.25, kind: "tick", level: 0.9 });
  cues.push({ at: tin + 1.45 + n * 0.19, kind: "hit", level: 0.7 });
  return { cues: cues };
}
