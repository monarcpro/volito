function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), tStamp = tin + 0.35, tSwap = tin + 1.9;
  // The board: the brand's ground, ruled; the rules wobble once when the stamp lands.
  var jolt = $.bump(t, tStamp + 0.16, 0.05, 0.35), rules = "", step = 56 * k;
  for (var y = step; y < H; y += step) { var d = "M0 " + $.fx(y); for (var x = 0; x <= W; x += W / 8) d += "L" + $.fx(x) + " " + $.fx(y + Math.sin(x * 0.01 + y * 0.03) * 10 * k * jolt); rules += '<path d="' + d + '" fill="none" stroke="' + $.rgba(c.fg, 0.08) + '" stroke-width="' + $.fx(1.5 * k) + '"/>'; }
  var s = M.part("board", { "in": "none", out: "none", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H }, grid: false }) + rules + $.vignette({ a: 0.4 }));
  var ls = Math.min(A.w, A.h) * 0.24, wide = A.wide, tw = wide ? A.w - ls - 90 * k : A.w * 0.94;
  var fit = fitLines($, $.case(p.title), Object.assign({}, $.font("display"), { ls: -0.035 }), tw, (wide ? 112 : 96) * k, 44 * k, 3), tf = fit.font, th = capSize($, tf) + (fit.lines.length - 1) * fit.size * 1.04;
  var kf = fitFont($, $.case(p.kicker), "display", (wide ? 96 : 84) * k, tw, { ls: -0.03 }), chip = String(p.number || "").toUpperCase(), cf = Object.assign({}, $.font("mono"), { size: 34 * k, weight: 700, ls: 0.1 }), chH = chip ? cf.size * 2.1 : 0;
  var blockH = wide ? Math.max(ls, th + (chip ? chH + 30 * k : 0)) : ls + 60 * k + th + (chip ? chH + 30 * k : 0), y0 = H / 2 - blockH / 2;
  var lx = wide ? A.x : W / 2 - ls / 2, ly = wide ? H / 2 - ls / 2 : y0, tx = wide ? A.x + ls + 90 * k : W / 2, anchor = wide ? "start" : "middle", ty = wide ? H / 2 - (th + (chip ? chH + 30 * k : 0)) / 2 : y0 + ls + 60 * k;
  s += M.part("logo", { at: tStamp, "in": "slam", dur: 0.4, out: "none", box: { x: lx, y: ly, w: ls, h: ls } }, '<g transform="rotate(-6 ' + $.fx(lx + ls / 2) + " " + $.fx(ly + ls / 2) + ')">' + ($.media && $.media.logo ? $.image("logo", lx, ly, ls, ls, { fit: "contain" }) : $.rect(lx, ly, ls, ls, { r: ls * 0.24, fill: c.accent, shadow: "lg" }) + textMid($, (Array.from(String(p.name || "V").trim())[0] || "V").toUpperCase(), Object.assign({}, $.font("display"), { size: ls * 0.62, x: lx + ls / 2, cy: ly + ls / 2, anchor: "middle", fill: $.on(c.accent) }))) + "</g>");
  // The first line holds, then leaves upward as the title comes up into its place.
  var out = $.E.inOut3($.seg(t, tSwap, tSwap + 0.35)), win = { x: 0, y: ty - 30 * k, w: W, h: th + 60 * k };
  var kick = '<g opacity="' + $.fx(1 - out) + '" transform="translate(0 ' + $.fx(-out * kf.size * 0.9) + ')">' + M.text("kicker", Object.assign({ at: tin + 0.8, "in": "rise", distance: 40, dur: 0.5, out: "none" }, kf, { x: tx, y: capTopY($, kf, ty + (th - capSize($, kf)) / 2), anchor: anchor, fill: c.mute }), $.case(p.kicker)) + "</g>";
  s += $.clip(win.x, win.y, win.w, win.h, 0, kick + M.text("title", Object.assign({ at: tSwap + 0.15, "in": "rise", split: "lines", stagger: 0.09, distance: fit.size * 0.9, dur: 0.6, ease: "expo", out: "none" }, tf, { x: tx, y: capTopY($, tf, ty), lh: 1.04, anchor: anchor, fill: c.fg }), fit.lines.join("\n")));
  if (chip) { var cw = $.measure(chip, cf) + cf.size * 0.1 * chip.length + 96 * k, cx0 = wide ? tx : W / 2 - cw / 2, cy0 = ty + th + 30 * k; s += M.part("title", { at: tSwap + 0.55, "in": "pop", dur: 0.45, out: "none", box: { x: cx0, y: cy0, w: cw, h: chH } }, $.rect(cx0, cy0, cw, chH, { r: chH / 2, fill: c.accent }) + $.text(chip, Object.assign({}, cf, { x: cx0 + 30 * k, y: midY($, cf, cy0 + chH / 2), fill: $.on(c.accent) })) + $.icon("arrowRight", cx0 + cw - 30 * k - 30 * k, cy0 + chH / 2 - 15 * k, 30 * k, { color: $.on(c.accent), sw: 2.8 })); }
  return s;
}
function sound($) { var tin = $.beat("in", 0.2); return { cues: [{ at: tin + 0.5, kind: "stamp", level: 1 }, { at: tin + 0.85, kind: "tick" }, { at: tin + 1.9, kind: "whoosh", dur: 0.4 }, { at: tin + 2.5, kind: "pop", level: 0.7 }], bed: true }; }
