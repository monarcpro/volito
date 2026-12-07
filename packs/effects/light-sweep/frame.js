function frame(t, $) {
  const p = $.data, W = $.W, H = $.H, at = $.beat("sweep", 0.3), dur = Number(p.seconds), g = $.E.inOut2($.seg(t, at, at + dur)), st = Number(p.strength), col = p.tint || "#FFF6E5";
  const L = Math.sqrt(W * W + H * H), bw = L * 0.34, x = -bw + g * (W + bw * 2), life = Math.sin(Math.PI * $.seg(t, at, at + dur));
  let s = "";
  if (life > 0.001) {
    const id = $.uid("ls"), sh = $.uid("ls");
    $.def('<linearGradient id="' + id + '" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="' + col + '" stop-opacity="0"/><stop offset="0.45" stop-color="' + col + '" stop-opacity="' + $.fx(0.42 * st) + '"/><stop offset="0.55" stop-color="#FFFFFF" stop-opacity="' + $.fx(0.6 * st) + '"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="' + sh + '" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.6" stop-color="#000" stop-opacity="' + $.fx(0.22 * st) + '"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>');
    const tf = ' transform="rotate(' + $.fx(Number(p.angle)) + " " + $.fx(W / 2) + " " + $.fx(H / 2) + ')"';
    // The shadow trails the light by a band's width.
    s += '<rect x="' + $.fx(x - bw * 1.5) + '" y="' + $.fx(-L) + '" width="' + $.fx(bw * 1.4) + '" height="' + $.fx(L * 3) + '" fill="url(#' + sh + ')" opacity="' + $.fx(life) + '"' + tf + "/>";
    s += '<rect x="' + $.fx(x - bw / 2) + '" y="' + $.fx(-L) + '" width="' + $.fx(bw) + '" height="' + $.fx(L * 3) + '" fill="url(#' + id + ')" opacity="' + $.fx(life) + '"' + tf + "/>";
  }
  if (p.settle) { const stay = $.E.out3($.seg(t, at + dur * 0.6, at + dur + 0.4)) * (1 - $.seg(t, $.dur - 0.5, $.dur)); if (stay > 0.001) s += $.rect(0, 0, W, H, { fill: $.gradient([[0, col, 0.28 * st * stay], [1, col, 0]], { radial: true, cx: 0.92, cy: 0.1, r: 0.75 }) }); }
  return s;
}
