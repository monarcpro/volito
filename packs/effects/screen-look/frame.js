function frame(t, $) {
  const p = $.data, k = $.k, W = $.W, H = $.H, st = Number(p.strength), pt = Math.max(2, Number(p.pitch)) * k, id = $.uid("sc");
  let s = "";
  if (p.look === "led") {
    // Round pixels: the dark between them is what is drawn.
    $.def('<pattern id="' + id + '" width="' + $.fx(pt) + '" height="' + $.fx(pt) + '" patternUnits="userSpaceOnUse"><path d="M0 0H' + $.fx(pt) + "V" + $.fx(pt) + "H0ZM" + $.fx(pt * 0.5) + " " + $.fx(pt * 0.1) + "a" + $.fx(pt * 0.4) + " " + $.fx(pt * 0.4) + " 0 1 0 0.01 0Z" + '" fill="#000" fill-rule="evenodd"/></pattern>');
    s += $.rect(0, 0, W, H, { fill: "url(#" + id + ")", op: 0.75 * st });
  } else if (p.look === "lcd") {
    $.def('<pattern id="' + id + '" width="' + $.fx(pt) + '" height="' + $.fx(pt) + '" patternUnits="userSpaceOnUse"><rect width="' + $.fx(pt / 3) + '" height="' + $.fx(pt) + '" fill="#FF2A2A"/><rect x="' + $.fx(pt / 3) + '" width="' + $.fx(pt / 3) + '" height="' + $.fx(pt) + '" fill="#2AFF4A"/><rect x="' + $.fx((pt * 2) / 3) + '" width="' + $.fx(pt / 3) + '" height="' + $.fx(pt) + '" fill="#2A6BFF"/><rect y="' + $.fx(pt * 0.86) + '" width="' + $.fx(pt) + '" height="' + $.fx(pt * 0.14) + '" fill="#000"/></pattern>');
    s += $.rect(0, 0, W, H, { fill: "url(#" + id + ")", op: 0.2 * st });
  } else {
    $.def('<pattern id="' + id + '" width="' + $.fx(pt) + '" height="' + $.fx(pt) + '" patternUnits="userSpaceOnUse"><rect y="' + $.fx(pt * 0.5) + '" width="' + $.fx(pt) + '" height="' + $.fx(pt * 0.5) + '" fill="#000"/></pattern>');
    s += $.rect(0, 0, W, H, { fill: "url(#" + id + ")", op: 0.42 * st });
    // A band of brightness rolling down the tube, and a faint flicker.
    const y = ((t * 0.22) % 1.3 - 0.15) * H;
    s += $.rect(0, y, W, H * 0.16, { fill: $.gradient([[0, "#FFFFFF", 0], [0.5, "#FFFFFF", 0.1 * st], [1, "#FFFFFF", 0]], { angle: 180 }) });
    s += $.rect(0, 0, W, H, { fill: "#000000", op: 0.05 * st * (0.5 + 0.5 * Math.sin(t * 61)) });
  }
  if (p.sheen) s += $.rect(0, 0, W, H, { fill: $.gradient([[0, "#FFFFFF", 0.16 * st], [0.35, "#FFFFFF", 0.02], [1, "#FFFFFF", 0]], { angle: 150 + Math.sin(t * 0.4) * 6 }) });
  s += $.vignette({ a: 0.55 * st, inner: 0.45 });
  if (p.corners) { const r = Math.min(W, H) * 0.06; s += '<path d="M0 0H' + W + "V" + H + "H0ZM" + $.fx(r) + " 0Q0 0 0 " + $.fx(r) + "V" + $.fx(H - r) + "Q0 " + H + " " + $.fx(r) + " " + H + "H" + $.fx(W - r) + "Q" + W + " " + H + " " + W + " " + $.fx(H - r) + "V" + $.fx(r) + "Q" + W + " 0 " + $.fx(W - r) + ' 0Z" fill="#000" fill-rule="evenodd"/>'; }
  return s;
}
