function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t);
  const ph = phases($, t), col = paints($, p.colors), cloth = p.colors === "brand" ? c.accent : col.cover, dark = $.mix(cloth, "#000000", 0.55), lit = $.mix(cloth, "#FFFFFF", 0.22);
  // How far each curtain reaches toward the middle: shut by the cut, then eased back, slower at the end.
  const reach = ph.before ? $.E.inOut3(ph.cover) : 1 - $.E.inOut3(ph.uncover), half = W / 2 + 12 * k, n = 9;
  let s = "";
  const side = function (sign) {
    // The cloth is n pleats; gathered, they are narrow and deep, drawn out they are wide and shallow.
    // Gathered, the cloth hangs just off the frame: the first and last frames are clear.
    const w = half * (0.12 + 0.88 * reach), off = w * (1 - Math.min(1, reach * 7)), x0 = sign < 0 ? -off : W - w + off, pw = w / n;
    let m = "";
    for (let i = 0; i < n; i++) {
      const x = x0 + i * pw, sway = Math.sin(t * 2.2 + i * 0.9 + (sign < 0 ? 0 : 2)) * 3 * k * (1 - reach * 0.6), gid = $.uid("cu");
      $.def('<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + dark + '"/><stop offset="0.45" stop-color="' + lit + '"/><stop offset="0.7" stop-color="' + cloth + '"/><stop offset="1" stop-color="' + dark + '"/></linearGradient>');
      m += '<path d="M' + $.fx(x) + " 0H" + $.fx(x + pw + 1) + "V" + $.fx(H) + "Q" + $.fx(x + pw / 2 + sway) + " " + $.fx(H + 14 * k) + " " + $.fx(x) + " " + $.fx(H) + 'Z" fill="url(#' + gid + ')"/>';
    }
    // The leading edge: a hem that catches the light.
    const ex = sign < 0 ? x0 + w : x0;
    return m + $.rect(ex - 5 * k, 0, 10 * k, H, { fill: $.mix(cloth, "#FFFFFF", 0.4), op: 0.5 });
  };
  if (reach > 0.001) s += side(-1) + side(1);
  if (reach > 0.985) s += $.rect(W / 2 - 14 * k, 0, 28 * k, H, { fill: dark });
  if (p.pelmet && reach > 0.001) { const ph2 = H * 0.11, gid2 = $.uid("cp"); $.def('<linearGradient id="' + gid2 + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + dark + '"/><stop offset="1" stop-color="' + cloth + '"/></linearGradient>'); let sc = "M0 0H" + W + "V" + $.fx(ph2); const m2 = 12; for (let i = m2; i > 0; i--) sc += "Q" + $.fx(((i - 0.5) / m2) * W) + " " + $.fx(ph2 * 1.5) + " " + $.fx(((i - 1) / m2) * W) + " " + $.fx(ph2); s += '<g opacity="' + $.fx(Math.min(1, reach * 6)) + '"><path d="' + sc + 'Z" fill="url(#' + gid2 + ')"/>' + $.rect(0, ph2 * 0.86, W, 5 * k, { fill: $.mix(cloth, "#FFD98A", 0.6), op: 0.7 }) + "</g>"; }
  return M.part("cover", { in: "none", out: "none", vary: false }, s) + cutWord(M, $, t, p.label, cloth);
}
