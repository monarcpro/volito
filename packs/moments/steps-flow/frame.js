// Numbered steps joined by a line that draws from one to the next; each number fills as the line reaches it.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tGo = $.beat("go", 1);
  const rows = (p.steps || []).slice(0, 4), n = rows.length;
  if (!n) return "";
  const title = String(p.title || "").trim();
  const lay = title ? setHeadline($, title, { x: W / 2, size: (A.tall ? 84 : 80) * k, maxW: A.w * 0.96, lines: 2 }) : null;
  const headH = lay ? lay.h + 80 * k : 0;
  const across = A.wide, r = (A.tall ? 50 : 48) * k, per = 0.7;
  const tf = Object.assign({}, $.font("display"), { size: (A.tall ? 56 : 52) * k, ls: -0.02 }), lf = Object.assign({}, $.font("text"), { size: (A.tall ? 40 : 38) * k, weight: 500 }), nf = Object.assign({}, $.font("display"), { size: r * 0.9 });
  const gw = Math.min(A.w, across ? 1640 * k : 900 * k), colW = across ? gw / n : gw, rowH = across ? 0 : Math.max(r * 2 + 70 * k, 210 * k);
  const blockH = headH + (across ? r * 2 + 44 * k + tf.size * 1.25 + lf.size * 2.9 : n * rowH - 70 * k);
  const top = H / 2 - blockH / 2, x0 = W / 2 - gw / 2;
  // Where each step's number sits.
  const at = function (i) { return across ? [x0 + colW * i + colW / 2, top + headH + r] : [x0 + r, top + headH + i * rowH + r]; };
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.34], depth: "grid" }));
  if (lay) { lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += top; }); }); s += drawHeadline($, M, "title", lay, tin, { stagger: 0.06 }); }
  // The line: a quiet track from the first number to the last, and the accent drawn over it as time passes.
  const a = at(0), b = at(n - 1), prog = $.clamp((t - tGo) / (per * Math.max(1, n - 1)));
  $.enter(t, tGo, across ? { dx: 200 } : { dy: 200 });
  let join = $.line(a[0], a[1], b[0], b[1], { stroke: $.rgba(c.fg, 0.14), sw: 4 * k });
  if (prog > 0) join += $.line(a[0], a[1], b[0], b[1], { p: prog, stroke: c.accent, sw: 4 * k });
  s += M.part("line", { at: tin + 0.4, in: "fade", dur: 0.4 }, join);
  rows.forEach(function (row, i) {
    const pt = at(i), reach = tGo + i * per, on = i === 0 ? $.E.out3($.seg(t, tGo - 0.2, tGo + 0.1)) : $.E.out3($.seg(t, reach - 0.05, reach + 0.25));
    $.pop(t, reach);
    const pulse = 1 + 0.12 * $.bump(t, reach, 0.07, 0.3);
    let m = '<g transform="' + $.tf({ s: pulse, ox: pt[0], oy: pt[1] }) + '">' + $.circle(pt[0], pt[1], r, { fill: $.mix(c.surface, c.accent, on), stroke: on > 0.5 ? c.accent : $.rgba(c.fg, 0.25), sw: 3 * k }) + textMid($, String(i + 1), Object.assign({}, nf, { x: pt[0], cy: pt[1], anchor: "middle", fill: on > 0.5 ? $.on(c.accent) : c.mute })) + "</g>";
    const tw = across ? colW - 40 * k : gw - r * 2 - 40 * k, name = fitFont($, String(row.title || ""), "display", tf.size, tw, { ls: -0.02 });
    const lines = $.wrap(String(row.line || ""), tw, lf).slice(0, 2);
    if (across) {
      const ty = pt[1] + r + 44 * k;
      m += $.text(String(row.title || ""), Object.assign({}, name, { x: pt[0], y: capTopY($, name, ty), anchor: "middle", fill: c.fg }));
      m += $.text(lines.join("\n"), Object.assign({}, lf, { x: pt[0], y: capTopY($, lf, ty + capSize($, name) + 24 * k), anchor: "middle", fill: c.mute, lh: 1.3 }));
    } else {
      const ys = stackY($, [name, lf], 20 * k, pt[1] - (lines.length > 1 ? lf.size * 0.65 : 0));
      m += $.text(String(row.title || ""), Object.assign({}, name, { x: pt[0] + r + 36 * k, y: ys[0], fill: c.fg }));
      m += $.text(lines.join("\n"), Object.assign({}, lf, { x: pt[0] + r + 36 * k, y: ys[1], fill: c.mute, lh: 1.3 }));
    }
    s += M.part("steps", { at: tin + 0.35 + i * 0.12, in: "rise", distance: 30, dur: 0.55, box: across ? { x: pt[0] - colW / 2, y: pt[1] - r, w: colW, h: r * 2 + 200 * k } : { x: x0, y: pt[1] - r, w: gw, h: r * 2 } }, m);
  });
  return s;
}
