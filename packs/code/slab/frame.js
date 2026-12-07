function frame(t, $) {
  var p = $.data, k = $.k, W = $.W, H = $.H, M = motion($, t), T = codeTheme($, p.theme), tin = $.beat("in", 0.2);
  var lines = codeLines(p.code, 16), b = codeBox($, 0, lines), cx = W / 2, cy = b.y + b.h / 2;
  var s = codeGround($, M);
  // The angle: fast, then a long ease onto the face. A slow sway after keeps the light moving.
  var e = 1 - Math.pow(1 - $.seg(t, tin, tin + 2.6), 3), ang = (1 - e) * Math.PI * Math.round(p.turns) + Math.sin((t - tin) * 0.7) * 0.1 * e, co = Math.cos(ang), si = Math.sin(ang);
  var depth = b.w * 0.045, faceW = b.w * Math.abs(co), sideW = depth * Math.abs(si), front = co >= 0;
  // The face: the editor, squeezed across and leaned by a few degrees so the far edge is shorter.
  var win = codeWindow($, b.x, b.y, b.w, b.h, T, { file: p.file, shadow: null }), G = codeGrid($, lines, win.body, {}), face = win.m, lit = 0.55 + 0.45 * Math.abs(co);
  if (front) lines.forEach(function (ln, i) { face += codeNumber($, T, G, i + 1, G.y + i * G.lh) + codeLine($, T, G, ln, G.y + i * G.lh, {}); });
  else face += $.rect(b.x, b.y, b.w, b.h, { r: win.r, fill: T.panel }) + $.icon("code", cx - b.h * 0.14, cy - b.h * 0.14, b.h * 0.28, { color: T.mute, sw: 2 });
  face += $.rect(b.x, b.y, b.w, b.h, { r: win.r, fill: $.rgba("#000000", 0.5 * (1 - lit)) });
  var shiftX = (si > 0 ? 1 : -1) * (front ? -1 : 1) * sideW / 2, sk = si * 5 * (front ? 1 : -1);
  var m = '<g transform="translate(' + $.fx(cx + shiftX) + " " + $.fx(cy) + ") skewY(" + $.fx(sk) + ") scale(" + $.fx(Math.max(0.004, Math.abs(co))) + " 1) translate(" + $.fx(-cx) + " " + $.fx(-cy) + ')">' + face + "</g>";
  // The edge: a strip on the side turning toward you, brightest when it faces the light.
  if (sideW > 1) { var sx = cx - shiftX - (shiftX > 0 ? -1 : 1) * 0 + (shiftX > 0 ? -1 : 1) * (faceW / 2 + sideW / 2) * -1, ex = shiftX > 0 ? cx + shiftX - faceW / 2 - sideW : cx + shiftX + faceW / 2, tilt = Math.tan((sk * Math.PI) / 180) * (shiftX > 0 ? -faceW / 2 : faceW / 2); void sx; m = '<polygon points="' + $.fx(ex) + "," + $.fx(b.y + tilt) + " " + $.fx(ex + sideW) + "," + $.fx(b.y + tilt) + " " + $.fx(ex + sideW) + "," + $.fx(b.y + b.h + tilt) + " " + $.fx(ex) + "," + $.fx(b.y + b.h + tilt) + '" fill="' + $.mix(T.kw, "#000000", 0.25 + 0.4 * Math.abs(co)) + '"/>' + m; }
  // A shadow on the floor that narrows with the slab.
  var sh = $.uid("sl");
  $.def('<radialGradient id="' + sh + '"><stop offset="0" stop-color="#000000" stop-opacity="0.5"/><stop offset="1" stop-color="#000000" stop-opacity="0"/></radialGradient>');
  var floor = '<ellipse cx="' + $.fx(cx) + '" cy="' + $.fx(b.y + b.h + 46 * k) + '" rx="' + $.fx(b.w * 0.5 * (0.25 + 0.75 * Math.abs(co))) + '" ry="' + $.fx(26 * k) + '" fill="url(#' + sh + ')"/>';
  if (t >= tin) $.enter(t, tin, { dx: W * 0.5 });
  return s + M.part("slab", { at: tin, "in": "fade", dur: 0.4, out: "none", box: b }, floor + m);
}
