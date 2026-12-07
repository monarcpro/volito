function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.3);
  let s = litGround(M, $, t, { rings: false });
  const word = $.case(String(p.text || "")), f = fitFont($, word, "display", Math.min(H * 0.26, 260 * k), A.w * 0.86, { ls: 0.02 }), sub = String(p.sub || ""), cy = H / 2 - (sub ? 34 * k : 0), ty = midY($, f, cy);
  s += M.text("word", Object.assign({ at: tin, in: "fade", dur: 0.5, out: "fade" }, f, { x: W / 2, y: ty, anchor: "middle", fill: c.fg }), word);
  const a0 = tin + Number(p.at), g = $.seg(t, a0, a0 + Number(p.seconds));
  if (g > 0 && g < 1) {
    const tan = Math.tan((Number(p.lean) * Math.PI) / 180), bw = W * 0.11, x = -bw - Math.abs(tan) * H / 2 + g * (W + bw * 2 + Math.abs(tan) * H), id = $.uid("sb"), off = 14 * k, jog = ($.hash(Math.floor(t * 30)) - 0.5) * 10 * k;
    const d = "M" + $.fx(x - bw / 2 - tan * H / 2) + " 0L" + $.fx(x + bw / 2 - tan * H / 2) + " 0L" + $.fx(x + bw / 2 + tan * H / 2) + " " + H + "L" + $.fx(x - bw / 2 + tan * H / 2) + " " + H + "Z";
    $.def('<clipPath id="' + id + '"><path d="' + d + '"/></clipPath>');
    const copy = function (dx, dy, fill) { return $.text(word, Object.assign({}, f, { x: W / 2 + dx, y: ty + dy, anchor: "middle", fill: fill })); };
    // Inside the band the clean word is painted out and its two halves put back apart.
    s += M.part("band", { at: a0, in: "none", out: "none", vary: false }, '<g clip-path="url(#' + id + ')">' + $.rect(0, cy - f.size * 0.75, W, f.size * 1.5, { fill: c.bg }) + $.rect(0, cy - f.size * 0.75, W, f.size * 1.5, { fill: $.rgba(c.fg, 0.05) }) +
      copy(-off, jog, "#FF2D4F") + copy(off, -jog, "#22E6F0") + copy(jog * 0.5, 0, c.fg) + "</g>" + $.path("M" + $.fx(x - bw / 2 - tan * H / 2) + " 0L" + $.fx(x - bw / 2 + tan * H / 2) + " " + H + "M" + $.fx(x + bw / 2 - tan * H / 2) + " 0L" + $.fx(x + bw / 2 + tan * H / 2) + " " + H, { stroke: $.rgba(c.fg, 0.3), sw: 2 * k }));
  }
  if (sub) { const sf = fitFont($, sub, "mono", 30 * k, A.w * 0.9, { ls: 0.08 }); s += M.text("sub", Object.assign({ at: a0 + Number(p.seconds) * 0.8, in: "fade", dur: 0.4, out: "fade" }, sf, { x: W / 2, y: cy + f.size * 0.6, anchor: "middle", fill: c.mute }), sub); }
  return s;
}
