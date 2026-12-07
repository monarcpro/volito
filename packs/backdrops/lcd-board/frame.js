function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#EDEAE0", b: "#C8C2B4", bg: "#15161A" }), A = safeArea($), tin = $.beat("in", 0.3);
  const fgc = p.palette === "brand" ? c.fg : T.a, pid = $.uid("lc"), sid = $.uid("ls"), px = 6 * k, sl = 8 * k, drift = (tt * 22 * k) % sl;
  // A pixel: three thin columns (red, green, blue) on dark; and a scanline every few rows.
  $.def('<pattern id="' + pid + '" patternUnits="userSpaceOnUse" width="' + $.fx(px) + '" height="' + $.fx(px) + '"><rect width="' + $.fx(px) + '" height="' + $.fx(px) + '" fill="#000000" fill-opacity="0.34"/><rect x="0" y="0" width="' + $.fx(px * 0.28) + '" height="' + $.fx(px * 0.86) + '" fill="#FF4D4D" fill-opacity="0.16"/><rect x="' + $.fx(px * 0.34) + '" y="0" width="' + $.fx(px * 0.28) + '" height="' + $.fx(px * 0.86) + '" fill="#4DFF7A" fill-opacity="0.14"/><rect x="' + $.fx(px * 0.68) + '" y="0" width="' + $.fx(px * 0.28) + '" height="' + $.fx(px * 0.86) + '" fill="#4D8BFF" fill-opacity="0.16"/></pattern>');
  $.def('<pattern id="' + sid + '" patternUnits="userSpaceOnUse" x="0" y="' + $.fx(drift) + '" width="' + $.fx(sl) + '" height="' + $.fx(sl) + '"><rect width="' + $.fx(sl) + '" height="' + $.fx(sl * 0.42) + '" fill="#000000" fill-opacity="0.26"/></pattern>');
  let board = $.rect(0, 0, W, H, { fill: T.bg }) + bloom($, W / 2, H * 0.46, Math.max(W, H) * 0.6, p.palette === "brand" ? c.accent : "#8FA6C8", 0.22);
  let over = (p.grid ? '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#' + pid + ')"/>' : "") + '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#' + sid + ')"/>' + $.grain(t, { op: 0.08 });
  // A band of brighter light rolling slowly down the screen.
  const by = (((tt * 0.07) % 1) + 1) % 1 * H * 1.4 - H * 0.2;
  over += $.rect(0, by - H * 0.1, W, H * 0.2, { fill: $.gradient([[0, "#FFFFFF", 0], [0.5, "#FFFFFF", 0.05], [1, "#FFFFFF", 0]], { angle: 90 }) });
  let s = M.part("field", { in: "none", out: "none", vary: false }, board);
  const title = $.case(p.title);
  if (title) {
    const f = fitFont($, title, "display", Math.min(A.h * 0.36, 340 * k), A.w * 0.88, { ls: -0.03 }), e = $.E.out3($.seg(t, tin, tin + 1.2)), fr = (14 * (1 - e) + 2.5 + Math.sin(tt * 0.9) * 1) * k, y = midY($, f, H / 2), tw = $.measure(title, f);
    const word = function (dx, col, op) { return $.text(title, Object.assign({}, f, { x: W / 2 + dx, y: y, anchor: "middle", fill: col, op: op })); };
    let m = '<g style="isolation:isolate">' + '<g style="mix-blend-mode:screen">' + word(-fr, "#FF3B5C", 0.9) + '</g><g style="mix-blend-mode:screen">' + word(fr, "#3B8BFF", 0.9) + "</g>" + word(0, fgc, 1) + "</g>";
    const bl = (1 - e) * 16 * k;
    if (bl > 0.4) { const fid = $.uid("lb"); $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="' + $.fx(W / 2 - tw / 2 - 80 * k) + '" y="' + $.fx(y - 60 * k) + '" width="' + $.fx(tw + 160 * k) + '" height="' + $.fx(f.size + 120 * k) + '"><feGaussianBlur stdDeviation="' + $.fx(bl) + '"/></filter>'); m = '<g filter="url(#' + fid + ')">' + m + "</g>"; }
    s += M.part("title", { at: tin, in: "fade", dur: 0.6, out: "none", box: { x: W / 2 - tw / 2, y: y, w: tw, h: f.size } }, m);
  }
  s += M.part("field", { in: "none", out: "none", vary: false }, over);
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
