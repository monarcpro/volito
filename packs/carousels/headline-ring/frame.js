function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tC = Math.max(tin + 1.5, $.beat("cut", p.cutAt));
  let s = M.part("ground", { in: "none", out: "none", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const ink = readable($, c.accent, c.bg, 3);
  if (t >= tC) {
    // After the cut: the second line alone, arriving large and settling.
    const f = fitLines($, $.case(p.line2), Object.assign({}, $.font("display"), { ls: -0.035 }), A.w * 0.9, Math.min(A.h * 0.28, 210 * k), 44 * k, 3), e = $.E.out5($.seg(t, tC, tC + 0.7)), lh = 1.04, bh = f.size * (1 + (f.lines.length - 1) * lh);
    s += $.flash(t, tC, { color: c.fg, a: 0.25 });
    $.pop(t, tC);
    return s + M.part("line2", { in: "none", out: "none", box: { x: A.x, y: H / 2 - bh / 2, w: A.w, h: bh } }, '<g transform="' + $.tf({ s: 1.4 - 0.4 * e, ox: W / 2, oy: H / 2 }) + '">' + $.text(f.lines.join("\n"), Object.assign({}, f.font, { x: W / 2, y: H / 2 - bh / 2, lh: lh, anchor: "middle", fill: c.fg })) + "</g>");
  }
  const n = Math.round(p.count), cards = cardsOf($, n);
  let R = Math.min(A.w * 0.4, A.h * (A.wide ? 0.7 : 0.42)), tilt = A.wide ? 0.34 : 0.62, cx = W / 2, cy = H / 2;
  if (p.ring === "tall") { R *= 0.72; tilt = Math.min(0.95, tilt * 1.9); } else if (p.ring === "wide") { R *= 1.15; tilt *= 0.6; } else if (p.ring === "right") { cx += A.w * 0.12; R *= 0.85; } else if (p.ring === "large") { R *= 1.45; }
  // Closing in from three times out, turning; then, before the cut, falling into the middle.
  const conv = $.E.out3($.seg(t, tin, tin + 1.0)), fall = $.E.in3($.seg(t, tC - 0.5, tC)), rr = R * (3 - 2 * conv) * (1 - fall), turn = (t - tin) * 0.7 + conv * 1.2 + fall * 2.5, cw = Math.min(A.w, A.h) * 0.17 * (1 - 0.6 * fall), ch = cw * 1.25;
  const list = cards.map(function (cd, i) { const a = (i / n) * Math.PI * 2 + turn, z = Math.cos(a); return { cd: cd, z: z, x: cx + Math.sin(a) * rr, y: cy + z * rr * tilt, sc: 0.62 + 0.38 * ((z + 1) / 2) }; }).sort(function (a, b) { return a.z - b.z; });
  let back = "", front = "";
  list.forEach(function (q) { const w = cw * q.sc, h = ch * q.sc, m = cardAt($, t, q.cd, q.x - w / 2, q.y - h / 2, w, h, { caption: false, r: 0.08, loose: true }) + $.rect(q.x - w / 2, q.y - h / 2, w, h, { r: Math.min(w, h) * 0.08, fill: c.bg, op: 0.4 * (1 - (q.z + 1) / 2) }); if (q.z < 0) back += m; else front += m; });
  s += M.part("ring", { at: tin, in: "fade", dur: 0.4, out: "none", vary: false }, back);
  // The headline: each word up through its own line's edge; the accent word in the accent.
  const words = String(p.line1 || "").split(/\s+/).filter(Boolean).map(function (w) { const m = /^\*(.*)\*([.,!?;:]*)$/.exec(w); return m ? { t: $.case(m[1] + m[2]), on: true } : { t: $.case(w.replace(/\*/g, "")), on: false }; });
  const f = fitLines($, words.map(function (w) { return w.t; }).join(" "), Object.assign({}, $.font("display"), { ls: -0.035 }), Math.min(A.w * 0.86, R * 1.5), Math.min(A.h * 0.2, 150 * k), 40 * k, 3), lh = 1.04, bh = f.size * (1 + (f.lines.length - 1) * lh), y0 = cy - bh / 2;
  const lay = M.layout(f.lines.join("\n"), Object.assign({}, f.font, { x: cx, y: y0, lh: lh, anchor: "middle" }), "words");
  let head = "";
  lay.units.forEach(function (u, i) { const at = tin + 0.35 + i * 0.13, e = $.E.out5($.seg(t, at, at + 0.5)); if (e <= 0) return; head += $.clip(u.x - 20 * k, u.y - f.size * 0.1, u.w + 40 * k, f.size * 1.2, 0, '<g transform="translate(0 ' + $.fx((1 - e) * f.size) + ')">' + $.text(u.text, Object.assign({}, f.font, { x: u.x, y: u.y, fill: words[i] && words[i].on ? ink : c.fg })) + "</g>"); if (t >= at) $.bump(t, at); });
  s += M.part("line1", { in: "none", out: "none", box: lay.box }, '<g opacity="' + $.fx(1 - fall) + '">' + head + "</g>");
  return s + M.part("ring", { at: tin, in: "fade", dur: 0.4, out: "none", vary: false }, front);
}
function sound($) { const tin = $.beat("in", 0.1), tC = Math.max(tin + 1.5, $.beat("cut", $.data.cutAt)); return { cues: [{ at: tin, kind: "whoosh", dur: 0.9 }, { at: tC - 0.5, kind: "riser", dur: 0.5, level: 0.8 }, { at: tC, kind: "stamp", level: 1 }, { at: tC + 0.02, kind: "sub", level: 0.8 }], auto: true }; }
