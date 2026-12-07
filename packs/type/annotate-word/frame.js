function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3), tD = Math.max(tin + 0.3, $.beat("mark", p.drawAt));
  let s = litGround(M, $, t, { y: 0.56 });
  const maxW = A.w * (A.wide ? 0.8 : 0.94);
  const fit = fitLines($, $.case(p.text), Object.assign({}, $.font("display"), { ls: -0.03 }), maxW, Math.min(A.h * 0.2, 164 * k), 42 * k, 4);
  const f = fit.font, lh = 1.16, bh = fit.size * (1 + (fit.lines.length - 1) * lh);
  const y0 = H / 2 - bh / 2;
  const base = Object.assign({}, f, { x: W / 2, y: y0, lh: lh, anchor: "middle", fill: c.fg }), body = fit.lines.join("\n");
  const want = String(p.keyword || "").trim().toLowerCase().replace(/[.,!?;:]+$/, "");
  const hit = M.layout(body, base, "words").units.filter(function (u) { return u.text.toLowerCase().replace(/[.,!?;:]+$/, "") === want; })[0];
  const ink = accentInk($), mark = c.accent2 || c.accent;
  let under = "", over = "";
  if (hit) {
    const cap = capSize($, f), top = capTopY($, f, 0) * 0 + hit.y + (fit.size - cap) * 0.5, bx = hit.x - fit.size * 0.1, bw = hit.w + fit.size * 0.2, mid = hit.y + fit.size * 0.56;
    if (p.style === "highlight") under += $.ink(t, tD, $.hand.line(bx, mid, bx + bw, mid - fit.size * 0.02, { rough: 3 * k, seed: 4 }), { color: $.rgba(mark, 0.55), sw: cap * 1.25, dur: 0.45, pen: "marker" });
    else if (p.style === "underline") over += $.ink(t, tD, $.hand.line(bx, hit.y + fit.size * 1.02, bx + bw, hit.y + fit.size * 0.99, { rough: 4 * k, seed: 4 }), { color: mark, sw: Math.max(7 * k, fit.size * 0.075), dur: 0.4, pen: "marker" });
    else over += $.ink(t, tD, $.hand.circle(hit.x + hit.w / 2, mid, bw * 0.6, fit.size * 0.62, { turns: 1.12, rough: 5 * k, seed: 9 }), { color: mark, sw: Math.max(6 * k, fit.size * 0.06), dur: 0.55, pen: "marker" });
    // The note: a thin line up from the word to a small tag.
    const note = String(p.note || "").toUpperCase();
    if (note) {
      const nf = Object.assign({}, $.font("mono"), { size: 28 * k, ls: 0.1, weight: 700 }), nw = $.measure(note, nf) + nf.size * 0.1 * note.length + 36 * k, nh = nf.size * 2;
      // The note goes to the nearer side, so its line never crosses another line of the sentence.
      const up = hit.line < fit.lines.length / 2, cx = hit.x + hit.w / 2, nx = Math.max(A.x, Math.min(W - A.x - nw, cx - nw / 2));
      const ly0 = up ? hit.y - fit.size * (p.style === "circle" ? 0.2 : 0.02) : hit.y + fit.size * (p.style === "highlight" ? 1.12 : 1.26), ly1 = up ? y0 - fit.size * 0.8 : y0 + bh + fit.size * 0.8, ny = up ? ly1 - nh : ly1;
      const lp = $.E.out3($.seg(t, tD + 0.4, tD + 0.8));
      if (lp > 0) over += $.line(cx, ly0, cx, ly1, { p: lp, stroke: ink, sw: 2.5 * k }) + $.circle(cx, ly0, 5 * k, { fill: ink });
      over += M.part("note", { at: tD + 0.75, "in": "pop", dur: 0.45, out: "fade", box: { x: nx, y: ny, w: nw, h: nh } }, $.rect(nx, ny, nw, nh, { r: 8 * k, fill: ink }) + $.text(note, Object.assign({}, nf, { x: nx + nw / 2, y: midY($, nf, ny + nh / 2), anchor: "middle", fill: $.on(ink) })));
    }
  }
  s += M.part("mark", { "in": "none", out: "fade", box: hit ? hit.box : { x: 0, y: 0, w: W, h: H } }, under);
  s += M.text("text", Object.assign({ at: tin, "in": "rise", split: "words", stagger: 0.06, distance: 30, dur: 0.6, out: "fade" }, base), body);
  s += M.part("mark", { "in": "none", out: "fade", box: hit ? hit.box : { x: 0, y: 0, w: W, h: H } }, over);
  return s;
}
