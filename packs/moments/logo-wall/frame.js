// A wall of customer names under a line of trust: tiles pop in, a light crosses each, a last line counts the rest.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1);
  const names = rowsText(p.names, 8), n = names.length;
  if (!n) return "";
  const lay = String(p.line || "").trim() ? setHeadline($, p.line, { x: W / 2, size: (A.tall ? 80 : 76) * k, maxW: A.w * 0.96, lines: 2 }) : null;
  const more = Math.round(Number(p.more) || 0), headH = lay ? lay.h + 64 * k : 0;
  const cols = A.wide ? Math.min(n, n > 4 ? Math.ceil(n / 2) : n) : A.tall ? 2 : Math.min(3, n), rowsN = Math.ceil(n / cols), gap = 24 * k;
  const gw = Math.min(A.w, (A.wide ? 1640 : 1000) * k), tw = (gw - gap * (cols - 1)) / cols, th = Math.min(tw * 0.48, (A.tall ? 190 : 170) * k);
  const mf = Object.assign({}, $.font("text"), { size: (A.tall ? 44 : 42) * k, weight: 500 }), moreH = more ? 60 * k + mf.size : 0;
  const top = H / 2 - (headH + rowsN * th + (rowsN - 1) * gap + moreH) / 2, x0 = W / 2 - gw / 2;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.32], depth: "rings" }));
  if (lay) { lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += top; }); }); s += drawHeadline($, M, "line", lay, tin, { stagger: 0.06 }); }
  let last = tin + 0.5;
  names.forEach(function (name, i) {
    const rowN = Math.min(cols, n - Math.floor(i / cols) * cols);
    // A short last row is centred under the full ones.
    const x = x0 + (gw - (rowN * tw + (rowN - 1) * gap)) / 2 + (i % cols) * (tw + gap), y = top + headH + Math.floor(i / cols) * (th + gap);
    const at = tin + 0.5 + i * 0.11;
    last = at;
    const f = fitFont($, name, "display", th * 0.34, tw * 0.78, { ls: -0.02 });
    let m = $.rect(x, y, tw, th, { r: Math.min(26 * k, $.style.radius), fill: c.surface, stroke: $.rgba(c.fg, 0.1), sw: 1.5 * k, shadow: "md" });
    m += textMid($, name, Object.assign({}, f, { x: x + tw / 2, cy: y + th / 2, anchor: "middle", fill: c.fg }));
    // The light: a soft band crossing the tile once, just after it lands.
    const sw = $.seg(t, at + 0.35, at + 0.95);
    if (sw > 0 && sw < 1) m += $.clip(x, y, tw, th, Math.min(26 * k, $.style.radius), $.rect(x - tw * 0.3 + sw * tw * 1.3, y - th * 0.5, tw * 0.22, th * 2, { fill: c.fg, op: 0.1, transform: "rotate(18 " + $.fx(x + tw / 2) + " " + $.fx(y + th / 2) + ")" }));
    s += M.part("tiles", { at: at, in: "pop", dur: 0.5, ease: "spring(2.1, 8)", box: { x: x, y: y, w: tw, h: th } }, m);
  });
  if (more) {
    const y = top + headH + rowsN * th + (rowsN - 1) * gap + 60 * k, t0 = last + 0.4;
    const str = "+ " + $.counter(t, t0, t0 + 1, more, {}) + " " + String(p.moreLabel || "");
    s += M.text("more", Object.assign({ at: t0 - 0.1, in: "fade", dur: 0.35 }, mf, { x: W / 2, y: y, anchor: "middle", fill: c.mute }), str);
  }
  return s;
}
