// Backdrops are grounds that move: put titles, products or footage over them. They loop smoothly.
/** The brand's plain ground (no texture of its own: the backdrop is the texture). */
function plain($, t) { return $.panel(t, { box: { x: 0, y: 0, w: $.W, h: $.H }, grid: false, glow: false, grain: false, texture: false }); }
/** A soft dark edge round the frame (strength 0–1). */
function vignetteOf($, a) {
  return $.rect(0, 0, $.W, $.H, { fill: $.gradient([[0, "#000000", 0], [0.6, "#000000", 0], [1, "#000000", a]], { radial: true, r: 0.75 }) });
}
/** A #hex colour as [r, g, b]. */
function hexRgb(h) {
  h = String(h || "#000000").replace("#", "");
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  var n = parseInt(h.slice(0, 6), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** The tables an SVG filter needs to colour a grey field through a ramp of colours (dark noise first): [R, G, B]. */
function rampTables(cols, n) {
  n = n || 11;
  var R = [], G = [], B = [];
  for (var i = 0; i < n; i++) {
    var u = (i / (n - 1)) * (cols.length - 1), a = Math.floor(u), b = Math.min(cols.length - 1, a + 1), f = u - a, ca = hexRgb(cols[a]), cb = hexRgb(cols[b]);
    R.push(((ca[0] + (cb[0] - ca[0]) * f) / 255).toFixed(3)); G.push(((ca[1] + (cb[1] - ca[1]) * f) / 255).toFixed(3)); B.push(((ca[2] + (cb[2] - ca[2]) * f) / 255).toFixed(3));
  }
  return [R.join(" "), G.join(" "), B.join(" ")];
}
/**
 * A field of noise over the frame (or o.box), coloured through a ramp and drifting: the base of every backdrop
 * that a shader would draw. The noise lives in the group's own space, so shifting that space by (dx, dy) makes
 * it flow without a seam. o: kind "fractalNoise" | "turbulence", fx / fy (frequency at 1080 px), oct, seed, dx, dy,
 * ramp [colours, dark first], gain and bias (contrast: grey = noise × gain + bias), blur (px), op, blend, rot (degrees).
 */
function noiseField($, o) {
  o = o || {};
  var W = $.W, H = $.H, sc = 1 / Math.max(0.5, $.k), id = $.uid("nf"), b = o.box || { x: 0, y: 0, w: W, h: H }, dx = o.dx || 0, dy = o.dy || 0, T = rampTables(o.ramp || ["#000000", "#FFFFFF"]);
  var g = (o.gain === undefined ? 1.7 : o.gain) / 2, bi = o.bias === undefined ? -0.35 : o.bias, rot = o.rot || 0;
  if (rot) { var d = Math.hypot(b.w, b.h); b = { x: b.x + b.w / 2 - d / 2, y: b.y + b.h / 2 - d / 2, w: d, h: d }; }
  $.def('<filter id="' + id + '" filterUnits="userSpaceOnUse" x="' + $.fx(b.x + dx) + '" y="' + $.fx(b.y + dy) + '" width="' + $.fx(b.w) + '" height="' + $.fx(b.h) + '" color-interpolation-filters="sRGB"><feTurbulence type="' + (o.kind || "fractalNoise") + '" baseFrequency="' + ((o.fx || 0.004) * sc).toFixed(5) + " " + ((o.fy || o.fx || 0.004) * sc).toFixed(5) + '" numOctaves="' + (o.oct || 3) + '" seed="' + (o.seed || 3) + '" result="n"/><feColorMatrix in="n" type="matrix" values="' + g + " " + g + " 0 0 " + bi + "  " + g + " " + g + " 0 0 " + bi + "  " + g + " " + g + " 0 0 " + bi + '  0 0 0 0 1" result="g"/><feComponentTransfer in="g"><feFuncR type="table" tableValues="' + T[0] + '"/><feFuncG type="table" tableValues="' + T[1] + '"/><feFuncB type="table" tableValues="' + T[2] + '"/></feComponentTransfer>' + (o.blur ? '<feGaussianBlur stdDeviation="' + $.fx(o.blur) + '"/>' : "") + "</filter>");
  var m = '<g transform="translate(' + $.fx(-dx) + " " + $.fx(-dy) + ')"><rect x="' + $.fx(b.x + dx) + '" y="' + $.fx(b.y + dy) + '" width="' + $.fx(b.w) + '" height="' + $.fx(b.h) + '" fill="#000000" filter="url(#' + id + ')"/></g>';
  if (rot) m = '<g transform="rotate(' + $.fx(rot) + " " + $.fx(W / 2) + " " + $.fx(H / 2) + ')">' + m + "</g>";
  if (o.op !== undefined || o.blend) m = '<g' + (o.op !== undefined ? ' opacity="' + $.fx(o.op) + '"' : "") + (o.blend ? ' style="mix-blend-mode:' + o.blend + '"' : "") + ">" + m + "</g>";
  return m;
}
/** A soft disc of light: a radial gradient from a colour to nothing. */
function bloom($, x, y, r, col, a) {
  return $.circle(x, y, r, { fill: $.gradient([[0, col, a === undefined ? 1 : a], [1, col, 0]], { radial: true }) });
}
/** The colours a backdrop uses: its own ("original"), or the brand's. */
function tones($, p, own) {
  var c = $.c;
  return p.palette === "brand" ? { a: c.accent, b: c.accent2, bg: c.bg, fg: c.fg, mid: $.mix(c.accent, c.accent2, 0.5) } : own;
}
