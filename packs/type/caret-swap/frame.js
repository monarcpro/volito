function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3);
  let s = litGround(M, $, t);
  const lead = $.case(p.lead), a = $.case(p.from), b = $.case(p.to);
  const disp = Object.assign({}, $.font("display"), { ls: -0.03 });
  // Two rows on every frame: the fixed words above, the phrase that changes below.
  const maxW = A.w * (A.wide ? 0.8 : 0.94), size0 = Math.min(A.h * 0.2, 160 * k);
  const f = fitFont($, [lead, a, b].sort(function (m, n) { return $.measure(n, Object.assign({}, disp, { size: 100 })) - $.measure(m, Object.assign({}, disp, { size: 100 })); })[0], "display", size0, maxW - 40 * k, { ls: -0.03 });
  const size = f.size, lh = 1.16, rows = lead ? 2 : 1, y0 = H / 2 - (size * (1 + (rows - 1) * lh)) / 2, y1 = y0 + (rows - 1) * size * lh;
  const wa = $.measure(a, f), wb = $.measure(b, f), x0 = W / 2 - Math.max(wa, wb) / 2;
  if (lead) s += M.text("lead", Object.assign({ at: tin, "in": "rise", dur: 0.6, distance: 30, out: "fade" }, f, { x: x0, y: y0, fill: c.fg }), lead);
  const tSel = $.beat("select", tin + 1.3), selDur = 0.42, tDel = tSel + selDur + 0.42, delDur = 0.22, tType = tDel + delDur + 0.2;
  const letters = Array.from(b), nShown = Math.max(0, Math.min(letters.length, Math.floor((t - tType) * p.speed)));
  const typed = letters.slice(0, nShown).join(""), tw = $.measure(typed, f);
  const top = y1 - size * 0.04, hh = size * 1.12, gid = $.uid("cs");
  $.def('<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + c.accent + '"/><stop offset="1" stop-color="' + c.accent2 + '"/></linearGradient>');
  const sel = $.E.inOut3($.seg(t, tSel, tSel + selDur)), del = $.E.inOut3($.seg(t, tDel, tDel + delDur));
  const caretW = Math.max(5 * k, size * 0.06), out = { out: "fade" };
  let m = "", selection = "";
  if (t < tDel + delDur) {
    // The phrase, and the selection growing leftwards from its end; inside the selection the letters turn to the colour that reads on it.
    const sx = x0 + wa * (1 - sel), swd = wa * sel * (1 - del);
    m += M.text("from", Object.assign({ at: tin + 0.12, "in": "rise", dur: 0.6, distance: 30 }, out, f, { x: x0, y: y1, fill: c.fg, op: 1 - del }), a);
    if (sel > 0) {
      const bx = del > 0 ? x0 : sx, bw = del > 0 ? wa * (1 - del) : wa * sel;
      selection += $.rect(bx - 8 * k, top, bw + 16 * k, hh, { r: 8 * k, fill: "url(#" + gid + ")" });
      selection += $.clip(bx - 8 * k, top, bw + 16 * k, hh, 0, $.text(a, Object.assign({}, f, { x: x0, y: y1, fill: $.on(c.accent) })));
    }
  }
  // The caret: at the end of the phrase, then at the left edge, then leading what is typed. It blinks only when nothing else moves.
  const still = (t < tSel && t > tin + 0.8) || (t >= tType + letters.length / p.speed + 0.15);
  const cx = t < tSel + selDur ? x0 + wa * (1 - sel) : t < tType ? x0 : x0 + tw + 6 * k;
  const blink = !still || Math.floor(t * 2.2) % 2 === 0;
  if (t >= tin + 0.8 && blink && !(sel > 0 && del < 1 && t < tDel + delDur)) selection += $.rect(cx, top, caretW, hh, { r: caretW / 2, fill: "url(#" + gid + ")" });
  // The selection and the caret are one part inside the phrase's: they move with it and add no motion of their own.
  m += M.part("selection", { "in": "none", out: "none", vary: false, box: { x: x0 - 8 * k, y: top, w: Math.max(wa, wb) + 16 * k, h: hh } }, selection);
  if (nShown > 0) m += $.text(typed, Object.assign({}, f, { x: x0, y: y1, fill: accentInk($) }));
  s += M.part("to", { "in": "none", out: "fade", box: { x: x0, y: top, w: Math.max(wa, wb), h: hh } }, m);
  if (t >= tType) $.typed(t, tType, b, p.speed);
  return s;
}
