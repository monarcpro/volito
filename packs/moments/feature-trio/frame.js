// Three cards under a short headline: they rise in turn, then each lights for a beat so the eye crosses them.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tLight = $.beat("light", 2);
  const rows = (p.features || []).slice(0, 3), n = rows.length;
  if (!n) return "";
  const icons = rowsText(p.icons, 3), title = String(p.title || "").trim();
  const lay = title ? setHeadline($, title, { x: W / 2, size: (A.tall ? 84 : 80) * k, maxW: A.w * 0.96, lines: 2 }) : null;
  const headH = lay ? lay.h + 64 * k : 0;
  // Side by side where the frame is wide; stacked rows (icon beside the words) where it is not.
  const cols = A.wide, gap = 28 * k;
  const cw = cols ? (Math.min(A.w, 1640 * k) - gap * (n - 1)) / n : Math.min(A.w, 980 * k);
  const tf = Object.assign({}, $.font("display"), { size: (cols ? 54 : A.tall ? 54 : 48) * k, ls: -0.02 }), lf = Object.assign({}, $.font("text"), { size: (cols ? 38 : A.tall ? 38 : 34) * k, weight: 500 });
  const ic = (cols ? 104 : 108) * k, pad = (cols ? 46 : 40) * k;
  const ch = cols ? pad * 2 + ic + 40 * k + tf.size * 1.2 + 14 * k + lf.size * 2.6 : Math.max(ic + pad * 1.4, 190 * k);
  const blockH = headH + (cols ? ch : n * ch + (n - 1) * gap), top = H / 2 - blockH / 2;
  const x0 = W / 2 - (cols ? cw * n + gap * (n - 1) : cw) / 2;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.3], depth: "beams" }));
  if (lay) { lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += top; }); }); s += drawHeadline($, M, "title", lay, tin, { stagger: 0.06 }); }
  rows.forEach(function (r, i) {
    const x = cols ? x0 + i * (cw + gap) : x0, y = top + headH + (cols ? 0 : i * (ch + gap));
    const at = tin + 0.5 + i * 0.16;
    // The light: one card at a time, on for 0.7 s, the last one staying lit.
    const on = $.E.out3($.seg(t, tLight + i * 0.7, tLight + i * 0.7 + 0.25)) * (i === n - 1 ? 1 : 1 - $.E.inOut3($.seg(t, tLight + (i + 1) * 0.7 - 0.05, tLight + (i + 1) * 0.7 + 0.3)));
    $.bump(t, tLight + i * 0.7);
    let m = $.rect(x, y, cw, ch, { r: Math.min(30 * k, $.style.radius), fill: c.surface, stroke: $.mix($.c.surface, c.accent, 0.25 + 0.75 * on), sw: (1.5 + 1.5 * on) * k, shadow: "lg" });
    const ix = x + pad, iy = cols ? y + pad : y + ch / 2 - ic / 2;
    m += $.rect(ix, iy, ic, ic, { r: ic * 0.28, fill: $.mix(c.surface, c.accent, 0.18 + 0.82 * on) });
    m += $.icon(icons[i] || "sparkle", ix + ic * 0.24, iy + ic * 0.24, ic * 0.52, { color: on > 0.5 ? $.on(c.accent) : c.accent, sw: 2.2 });
    const tx = cols ? x + pad : ix + ic + 34 * k, tw = cols ? cw - pad * 2 : cw - (tx - x) - pad;
    const name = fitFont($, String(r.title || ""), "display", tf.size, tw, { ls: -0.02 });
    const lines = $.wrap(String(r.line || ""), tw, lf).slice(0, 2);
    if (cols) {
      const ty = iy + ic + 40 * k;
      m += $.text(String(r.title || ""), Object.assign({}, name, { x: tx, y: capTopY($, name, ty), fill: c.fg }));
      m += $.text(lines.join("\n"), Object.assign({}, lf, { x: tx, y: capTopY($, lf, ty + capSize($, name) + 26 * k), fill: c.mute, lh: 1.32 }));
    } else {
      const ys = stackY($, [name, lf], 20 * k, y + ch / 2 - (lines.length > 1 ? lf.size * 0.66 : 0));
      m += $.text(String(r.title || ""), Object.assign({}, name, { x: tx, y: ys[0], fill: c.fg }));
      m += $.text(lines.join("\n"), Object.assign({}, lf, { x: tx, y: ys[1], fill: c.mute, lh: 1.32 }));
    }
    s += M.part("cards", { at: at, in: "rise", distance: 46, dur: 0.6, ease: "expo", box: { x: x, y: y, w: cw, h: ch } }, '<g transform="translate(0 ' + $.fx(-8 * k * on) + ')">' + m + "</g>");
  });
  return s;
}
