// Volito Orbs — one lit sphere, in fourteen materials. Each is layers clipped to a circle: a base shaded from one
// side, what the material shows inside or reflects, a rim, the highlights, and the glow it throws on the dark round
// it. Everything is a pure function of t. The noise-field helpers are the Backdrops pack's.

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

/** Where the orb sits and how big: { cx, cy, R }. p.size is its diameter as a share of the frame's short side; p.x / p.y its centre in %. */
function orbPlace($, p) {
  return { cx: ($.W * (p.x === undefined ? 50 : p.x)) / 100, cy: ($.H * (p.y === undefined ? 50 : p.y)) / 100, R: (Math.min($.W, $.H) * (p.size === undefined ? 0.56 : p.size)) / 2 };
}
/** The ground an orb sits on: black, or the brand's ground, with the orb's glow in `col`. */
function orbGround($, M, p, O, col, a) {
  var dark = p.ground !== "brand", bg = dark ? "#030305" : $.c.bg;
  return M.part("ground", { "in": "none", out: "none", vary: false }, $.rect(0, 0, $.W, $.H, { fill: bg }) + (p.glow === false ? "" : bloom($, O.cx, O.cy, O.R * 2.3, col, a === undefined ? 0.3 : a)));
}
/** A clip to the orb's disc; returns its id. */
function orbClip($, O) { var id = $.uid("oc"); $.def('<clipPath id="' + id + '"><circle cx="' + $.fx(O.cx) + '" cy="' + $.fx(O.cy) + '" r="' + $.fx(O.R) + '"/></clipPath>'); return id; }
/** Markup clipped to the orb. */
function inOrb($, O, m) { return '<g clip-path="url(#' + orbClip($, O) + ')">' + m + "</g>"; }
/** A sphere's shading: a radial gradient whose bright point sits toward the light (lx, ly in −1…1). stops: [[offset, colour, opacity]]. */
function orbShade($, O, stops, lx, ly, id2) {
  var id = id2 || $.uid("os"), m = '<radialGradient id="' + id + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(O.cx) + '" cy="' + $.fx(O.cy) + '" r="' + $.fx(O.R * 1.02) + '" fx="' + $.fx(O.cx + (lx === undefined ? -0.35 : lx) * O.R) + '" fy="' + $.fx(O.cy + (ly === undefined ? -0.4 : ly) * O.R) + '">';
  stops.forEach(function (s) { m += '<stop offset="' + s[0] + '" stop-color="' + s[1] + '" stop-opacity="' + (s[2] === undefined ? 1 : s[2]) + '"/>'; });
  $.def(m + "</radialGradient>");
  return '<circle cx="' + $.fx(O.cx) + '" cy="' + $.fx(O.cy) + '" r="' + $.fx(O.R) + '" fill="url(#' + id + ')"/>';
}
/** The rim: nothing in the middle, `col` at the edge (a sphere seen edge-on shows more of what is round it). start: where it begins (0–1). */
function orbRim($, O, col, a, start) {
  var st = start === undefined ? 0.7 : start;
  return orbShade($, O, [[0, col, 0], [st, col, 0], [0.93, col, (a === undefined ? 0.8 : a) * 0.55], [1, col, a === undefined ? 0.8 : a]], 0, 0);
}
/** A highlight: a soft bright spot at (hx, hy) in −1…1 of the orb, rw × rh of its radius, turned by rot degrees. */
function orbSpec($, O, hx, hy, rw, rh, a, rot, col) {
  var x = O.cx + hx * O.R, y = O.cy + hy * O.R, id = $.uid("oh");
  $.def('<radialGradient id="' + id + '"><stop offset="0" stop-color="' + (col || "#FFFFFF") + '" stop-opacity="' + (a === undefined ? 0.9 : a) + '"/><stop offset="1" stop-color="' + (col || "#FFFFFF") + '" stop-opacity="0"/></radialGradient>');
  return '<ellipse cx="' + $.fx(x) + '" cy="' + $.fx(y) + '" rx="' + $.fx(O.R * rw) + '" ry="' + $.fx(O.R * rh) + '" fill="url(#' + id + ')" transform="rotate(' + $.fx(rot || 0) + " " + $.fx(x) + " " + $.fx(y) + ')"/>';
}
/** A noise field inside the orb's box, coloured and flowing (see noiseField); clip it with inOrb. */
function orbNoise($, O, o) { return noiseField($, Object.assign({ box: { x: O.cx - O.R, y: O.cy - O.R, w: O.R * 2, h: O.R * 2 } }, o)); }
/** The orb as a part that breathes: scaled a hair in and out, and risen in at the start. */
function orbPart($, M, t, O, m) {
  var tin = $.beat("in", 0.2), br = 1 + 0.012 * Math.sin(t * 0.9);
  return M.part("orb", { at: tin, "in": "grow", dur: 1, ease: "expo", out: "none", box: { x: O.cx - O.R, y: O.cy - O.R, w: O.R * 2, h: O.R * 2 } }, '<g transform="translate(' + $.fx(O.cx) + " " + $.fx(O.cy) + ") scale(" + br.toFixed(4) + ") translate(" + $.fx(-O.cx) + " " + $.fx(-O.cy) + ')">' + m + "</g>");
}
