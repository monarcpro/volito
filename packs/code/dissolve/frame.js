function frame(t, $) {
  var p = $.data, k = $.k, M = motion($, t), T = codeTheme($, p.theme), tin = $.beat("in", 0.2);
  var lines = codeLines(p.code, 16), b = codeBox($, 0, lines), win = codeWindow($, b.x, b.y, b.w, b.h, T, { file: p.file }), G = codeGrid($, lines, win.body, {}), B = win.body;
  var s = codeGround($, M) + M.part("window", { at: tin, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: b }, win.m);
  var t0 = tin + 0.6, u = $.seg(t, t0, t0 + p.resolveFor), text = "";
  lines.forEach(function (ln, i) { text += codeNumber($, T, G, i + 1, G.y + i * G.lh) + codeLine($, T, G, ln, G.y + i * G.lh, {}); });
  if (u <= 0) return s;
  if (u >= 1) return s + M.part("code", { "in": "none", out: "none", vary: false, box: B }, text);
  // Noise decides what is solid: where it is above a threshold the code shows, and the threshold falls with time.
  // A second pass a little ahead of the first is drawn in the accent, blurred: the edge where the code is forming.
  var mask = function (id, bias, glow) {
    var sc = 1 / Math.max(0.5, k);
    $.def('<filter id="' + id + '" filterUnits="userSpaceOnUse" x="' + $.fx(B.x) + '" y="' + $.fx(B.y) + '" width="' + $.fx(B.w) + '" height="' + $.fx(B.h) + '" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="' + (0.012 * sc).toFixed(4) + " " + (0.03 * sc).toFixed(4) + '" numOctaves="3" seed="8" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  14 0 0 0 ' + $.fx(bias) + '" result="a"/><feComposite in="SourceGraphic" in2="a" operator="in" result="c"/>' + (glow ? '<feFlood flood-color="' + T.kw + '" result="f"/><feComposite in="f" in2="c" operator="in" result="g"/><feGaussianBlur in="g" stdDeviation="' + $.fx(5 * k) + '"/>' : "") + "</filter>");
    return '<g filter="url(#' + id + ')">' + text + "</g>";
  };
  // The noise sits around 0.5; a bias from −12 (nothing passes) to +2 (everything does).
  var bias = -12 + 14 * u, grain = "", q = Math.floor(t * 18);
  for (var i = 0; i < 90; i++) { var gx = B.x + B.w * $.hash(i * 3.3 + q * 0.71), gy = B.y + B.h * $.hash(i * 7.9 + q * 1.37); grain += '<rect x="' + $.fx(gx) + '" y="' + $.fx(gy) + '" width="' + $.fx(G.cw * 0.5) + '" height="' + $.fx(G.cw * 0.3) + '" fill="' + T.kw + '" opacity="' + $.fx(0.5 * (1 - u)) + '"/>'; }
  var m = $.clip(B.x, B.y, B.w, B.h, 0, grain + mask($.uid("dg"), bias + 1.6, true) + mask($.uid("dm"), bias, false));
  if (t >= t0 + p.resolveFor) $.pop(t, t0 + p.resolveFor);
  return s + M.part("code", { "in": "none", out: "none", vary: false, box: B }, m);
}
function sound($) { var tin = $.beat("in", 0.2), d = $.data.resolveFor; return { cues: [{ at: tin + 0.6, kind: "zap", dur: 0.5, level: 0.5 }, { at: tin + 0.6, kind: "riser", dur: d, level: 0.7 }, { at: tin + 0.6 + d, kind: "ding", note: "A5", level: 0.6 }] }; }
