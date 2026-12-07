function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.1);
  let s = M.part("ground", { in: "none", out: "none", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const n = A.tall ? Math.min(3, Math.round(p.count)) : A.wide ? Math.round(p.count) : Math.min(4, Math.round(p.count)), cards = cardsOf($, 16), title = $.case(String(p.title || "")), tf = title ? fitFont($, title, "display", 90 * k, A.w * 0.9, { ls: -0.03 }) : null, top = A.y + (tf ? tf.size * 1.4 : 0);
  if (tf) s += M.text("title", Object.assign({ at: tin + 0.2, in: "rise", distance: 24, dur: 0.6, out: "none" }, tf, { x: A.x, y: A.y, fill: c.fg }), title);
  // Each block: a face with the card on it, and a top and a right side going back at the same slant.
  const pitch = (W * 1.02) / n, bw = pitch * 0.66, bh = Math.min(bw * 1.25, (A.y + A.h - top) * 0.62), dep = bw * 0.26, amp = Math.min((A.y + A.h - top - bh - dep) / 2, bh * 0.3) * Number(p.wave), cy = top + (A.y + A.h - top) / 2 + dep / 2, sp = Number(p.speed);
  const scroll = (t - tin) * pitch * 0.32 * sp, first = Math.floor(scroll / pitch) - 1, grow = $.E.out3($.seg(t, tin, tin + 0.9));
  let chain = "";
  // Right to left: a block's side face lies over the gap to its right, so the ones on the right go down first.
  for (let j = n + 1; j >= -1; j--) {
    const i = first + j, x = j * pitch - (scroll % pitch) + (pitch - bw) / 2 - pitch, ph = i * 0.75 - t * 2.1 * sp, y = cy - bh / 2 - Math.sin(ph) * amp * grow, lean = Math.cos(ph) * 3.5 * Number(p.wave) * grow;
    if (x > W + 20 * k || x + bw + dep < -20 * k) continue;
    const cd = cards[((i % cards.length) + cards.length) % cards.length], tone = tileColor($, ((i % 8) + 8) % 8), r = 16 * k;
    const topF = "M" + $.fx(x + r) + " " + $.fx(y) + "L" + $.fx(x + dep + r) + " " + $.fx(y - dep) + "H" + $.fx(x + bw + dep) + "L" + $.fx(x + bw) + " " + $.fx(y) + "Z", sideF = "M" + $.fx(x + bw) + " " + $.fx(y) + "L" + $.fx(x + bw + dep) + " " + $.fx(y - dep) + "V" + $.fx(y + bh - dep - r) + "L" + $.fx(x + bw) + " " + $.fx(y + bh - r) + "Z";
    chain += '<g transform="rotate(' + $.fx(lean) + " " + $.fx(x + bw / 2) + " " + $.fx(y + bh / 2) + ')"><ellipse cx="' + $.fx(x + bw / 2 + dep / 2) + '" cy="' + $.fx(cy + bh / 2 + amp + 40 * k) + '" rx="' + $.fx(bw * 0.5) + '" ry="' + $.fx(12 * k) + '" fill="#000000" opacity="' + $.fx(0.16 - 0.06 * Math.sin(ph)) + '"/>' +
      $.path(topF, { fill: $.mix(tone, "#FFFFFF", 0.4) }) + $.path(sideF, { fill: $.mix(tone, "#000000", 0.4) }) + cardAt($, t, cd, x, y, bw, bh, { caption: true, r: 0.07, loose: true }) + $.rect(x, y, bw, bh, { r: r, stroke: $.rgba(c.fg, 0.12), sw: 1.5 * k }) + "</g>";
  }
  return s + M.part("chain", { at: tin, in: "fade", dur: 0.5, out: "none", vary: false }, chain);
}
