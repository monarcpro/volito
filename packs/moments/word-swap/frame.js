// A sentence holds still while one word is struck out and rolls away, and the word that matters rolls in.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tSwap = $.beat("swap", 1.7);
  const lead = $.case(String(p.lead || "")), from = $.case(String(p.from || "")), to = $.case(String(p.to || "")), sub = String(p.sub || "").trim();
  const disp = Object.assign({}, $.font("display"), { ls: -0.04 });
  // One size for the sentence and the word: the widest of the three sets it.
  let size = (A.tall ? 140 : 160) * k;
  const wAt = function (str, s2) { return $.measure(str, Object.assign({}, disp, { size: s2 })); };
  const need = Math.max(wAt(lead, 100), wAt(from, 100) + 80, wAt(to, 100) + 80) / 100;
  size = Math.min(size, (A.w * 0.96) / need);
  const f = Object.assign({}, disp, { size: size }), cap = capSize($, f);
  const ph = size * 1.36, padX = size * 0.4, gap = size * 0.34;
  const sf = Object.assign({}, $.font("text"), { size: (A.tall ? 46 : 50) * k, weight: 500 });
  const total = cap + gap + ph + (sub ? 56 * k + sf.size : 0);
  const y0 = H / 2 - total / 2, py = y0 + cap + gap, pcy = py + ph / 2;
  // The roll: the old word up and out, the new one up from below; the pill follows the word's width and takes the accent.
  const q = ease01($, t, tSwap, tSwap + 0.55, "inOut");
  const pw = $.lerp(wAt(from, size), wAt(to, size), q) + padX * 2, px = W / 2 - pw / 2;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, pcy / H], depth: "rings", strength: 0.75 + 0.4 * q }));
  s += M.text("lead", Object.assign({ at: tin, in: "rise", split: "words", distance: 26, dur: 0.5 }, f, { x: W / 2, y: capTopY($, f, y0), anchor: "middle", fill: c.fg }), lead);
  let inner = "";
  if (q < 1) {
    inner += '<g transform="translate(0 ' + n5(-q * ph) + ')">' + textMid($, from, Object.assign({}, f, { x: W / 2, cy: pcy, anchor: "middle", fill: c.mute }));
    // The strike: drawn through the old word just before it goes.
    const sp = $.E.out3($.seg(t, tSwap - 0.5, tSwap - 0.15)), fw = wAt(from, size);
    if (sp > 0) inner += $.line(W / 2 - fw / 2 - size * 0.06, pcy + size * 0.02, W / 2 + fw / 2 + size * 0.06, pcy - size * 0.02, { p: sp, stroke: c.red, sw: Math.max(8 * k, size * 0.07) });
    inner += "</g>";
  }
  if (q > 0) inner += '<g transform="translate(0 ' + n5((1 - q) * ph) + ')">' + textMid($, to, Object.assign({}, f, { x: W / 2, cy: pcy, anchor: "middle", fill: $.on(c.accent) })) + "</g>";
  $.enter(t, tSwap, { dy: 60 });
  const pulse = 1 + 0.04 * $.bump(t, tSwap + 0.5, 0.06, 0.3);
  s += M.part("word", { at: tin + 0.25, in: "pop", box: { x: px, y: py, w: pw, h: ph } }, '<g transform="' + $.tf({ s: pulse, ox: W / 2, oy: pcy }) + '">' + $.rect(px, py, pw, ph, { r: Math.min(ph / 2, Math.max(18 * k, $.style.radius)), fill: $.mix(c.surface, c.accent, q), stroke: $.rgba(c.fg, 0.14 * (1 - q)), sw: 2 * k, shadow: "lg" }) + $.clip(px, py, pw, ph, 0, inner) + "</g>");
  if (sub) s += M.text("sub", Object.assign({ at: tSwap + 0.6, in: "rise", distance: 16, dur: 0.5 }, sf, { x: W / 2, y: py + ph + 56 * k, anchor: "middle", fill: c.mute }), sub);
  return s;
}
