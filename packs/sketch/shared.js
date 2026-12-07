// MONARC Sketch — helpers the hand-drawn graphics share.

/** The handwriting faces, whatever the brand's own: a pen (titles), a note hand (labels) and a marker. */
function penFace(size, extra) { return Object.assign({ family: "Caveat", weight: 700, size: size }, extra || {}); }
function noteFace(size, extra) { return Object.assign({ family: "Patrick Hand", weight: 400, size: size }, extra || {}); }
function markerFace(size, extra) { return Object.assign({ family: "Permanent Marker", weight: 400, size: size }, extra || {}); }

/** A face shrunk until str fits maxW. */
function fitFace($, str, face, maxW) {
  var w = $.measure(str, face);
  return w > maxW && w > 0 ? Object.assign({}, face, { size: Math.max(face.size * 0.4, (face.size * maxW) / w) }) : face;
}

/** A squiggle under x … x + w at y, as hand points. o: amp, wave (px a wave), seed, boil (t: re-rolled 8 times a second). */
function squiggle($, x, y, w, o) {
  o = o || {};
  var k = $.k, amp = o.amp || 7 * k, wave = o.wave || 48 * k, n = Math.max(8, Math.round(w / (wave / 6))), s = (o.seed || 1) + (o.boil != null ? Math.floor(o.boil * 8 + 1e-6) * 7.3 : 0), pts = [];
  for (var i = 0; i <= n; i++) {
    var u = i / n;
    pts.push([x + w * u + ($.hash(s + i * 0.37) - 0.5) * 3 * k, y + Math.sin((u * w) / wave * Math.PI * 2 + s) * amp * (0.75 + 0.5 * $.hash(s + i * 0.11)) + u * 4 * k]);
  }
  return pts;
}

/** A highlighter swipe over a word's box, p (0–1) of the way across, its ends a little uneven. Draw it under the word. */
function swipe($, x, y, w, h, p, col, seed) {
  if (p <= 0) return "";
  var j = function (n) { return ($.hash((seed || 1) + n) - 0.5) * h * 0.2; }, x1 = x - h * 0.14 + j(1), x2 = x1 + (w + h * 0.28) * Math.min(1, p);
  return '<path d="M' + $.fx(x1) + " " + $.fx(y + j(2)) + "L" + $.fx(x2) + " " + $.fx(y + j(3)) + "L" + $.fx(x2 + j(4)) + " " + $.fx(y + h + j(5)) + "L" + $.fx(x1 + j(6)) + " " + $.fx(y + h + j(7)) + 'Z" fill="' + col + '" opacity="' + ($.style.mode === "light" ? 0.9 : 0.4) + '"/>';
}

/**
 * SVG path data as strokes of points: [[[x, y], …], …], a new stroke at every M. Lines, curves (C S Q T) and
 * arcs (A) are followed, relative or absolute; n is how finely a curve is sampled.
 */
function pathStrokes(d, n) {
  var tok = String(d || "").match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) || [], i = 0, cmd = "", last = "", x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, out = [], cur = null;
  n = n || 14;
  var num = function () { return Number(tok[i++]) || 0; };
  var to = function (nx, ny) { if (!cur) { cur = [[x, y]]; out.push(cur); } cur.push([nx, ny]); x = nx; y = ny; };
  var cubic = function (a) { var x0 = x, y0 = y; for (var j = 1; j <= n; j++) { var u = j / n, v = 1 - u; to(v * v * v * x0 + 3 * v * v * u * a[0] + 3 * v * u * u * a[2] + u * u * u * a[4], v * v * v * y0 + 3 * v * v * u * a[1] + 3 * v * u * u * a[3] + u * u * u * a[5]); } px = a[2]; py = a[3]; };
  var quad = function (a) { var x0 = x, y0 = y; for (var j = 1; j <= n; j++) { var u = j / n, v = 1 - u; to(v * v * x0 + 2 * v * u * a[0] + u * u * a[2], v * v * y0 + 2 * v * u * a[1] + u * u * a[3]); } px = a[0]; py = a[1]; };
  var arc = function (rx, ry, rot, fa, fs, x2, y2) {
    var x1 = x, y1 = y;
    rx = Math.abs(rx); ry = Math.abs(ry);
    if (!rx || !ry) return to(x2, y2);
    var phi = (rot * Math.PI) / 180, cp = Math.cos(phi), sp = Math.sin(phi), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, xp = cp * dx + sp * dy, yp = -sp * dx + cp * dy;
    var l = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
    if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
    var den = rx * rx * yp * yp + ry * ry * xp * xp, co = den ? Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / den)) * (fa === fs ? -1 : 1) : 0;
    var cxp = (co * rx * yp) / ry, cyp = (-co * ry * xp) / rx, cx = cp * cxp - sp * cyp + (x1 + x2) / 2, cy = sp * cxp + cp * cyp + (y1 + y2) / 2;
    var a1 = Math.atan2((yp - cyp) / ry, (xp - cxp) / rx), da = Math.atan2((-yp - cyp) / ry, (-xp - cxp) / rx) - a1;
    if (fs && da < 0) da += Math.PI * 2;
    if (!fs && da > 0) da -= Math.PI * 2;
    var m = Math.max(4, Math.ceil(Math.abs(da) / (Math.PI / 12)));
    for (var j = 1; j <= m; j++) { var a = a1 + (da * j) / m; to(cx + rx * Math.cos(a) * cp - ry * Math.sin(a) * sp, cy + rx * Math.cos(a) * sp + ry * Math.sin(a) * cp); }
  };
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
    var rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0, curved = last === "C" || last === "S", bent = last === "Q" || last === "T";
    if (C === "M") { x = ox + num(); y = oy + num(); sx = x; sy = y; cur = null; cmd = rel ? "l" : "L"; }
    else if (C === "L") to(ox + num(), oy + num());
    else if (C === "H") to(ox + num(), y);
    else if (C === "V") to(x, oy + num());
    else if (C === "Z") { to(sx, sy); cur = null; }
    else if (C === "C") cubic([ox + num(), oy + num(), ox + num(), oy + num(), ox + num(), oy + num()]);
    else if (C === "S") cubic([curved ? 2 * x - px : x, curved ? 2 * y - py : y, ox + num(), oy + num(), ox + num(), oy + num()]);
    else if (C === "Q") quad([ox + num(), oy + num(), ox + num(), oy + num()]);
    else if (C === "T") quad([bent ? 2 * x - px : x, bent ? 2 * y - py : y, ox + num(), oy + num()]);
    else if (C === "A") arc(num(), num(), num(), num(), num(), ox + num(), oy + num());
    else i++;
    last = C;
  }
  return out.filter(function (s) { return s.length > 1; });
}

/** Strokes scaled and centred to fit a box: { strokes, scale, dx, dy } (a point p lands at p * scale + [dx, dy]). */
function fitStrokes(strokes, box) {
  var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  strokes.forEach(function (s) { s.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); });
  if (x1 < x0) return { strokes: [], scale: 1, dx: 0, dy: 0 };
  var sc = Math.min(box.w / Math.max(1e-6, x1 - x0), box.h / Math.max(1e-6, y1 - y0)), dx = box.x + (box.w - (x1 - x0) * sc) / 2 - x0 * sc, dy = box.y + (box.h - (y1 - y0) * sc) / 2 - y0 * sc;
  return { strokes: strokes.map(function (s) { return s.map(function (p) { return [p[0] * sc + dx, p[1] * sc + dy]; }); }), scale: sc, dx: dx, dy: dy };
}

/** A sticky note: a square of colour, a shade darker along the fold at its foot, a soft shadow, turned rot degrees; inner is drawn on it. */
function sticky($, x, y, w, h, col, rot, inner) {
  var k = $.k, f = Math.min(w, h) * 0.16;
  return '<g transform="rotate(' + $.fx(rot || 0) + " " + $.fx(x + w / 2) + " " + $.fx(y + h / 2) + ')">' +
    '<path d="M' + $.fx(x) + " " + $.fx(y) + "H" + $.fx(x + w) + "V" + $.fx(y + h - f) + "L" + $.fx(x + w - f) + " " + $.fx(y + h) + "H" + $.fx(x) + 'Z" fill="' + col + '" filter="url(#mg-sm)"/>' +
    '<path d="M' + $.fx(x + w) + " " + $.fx(y + h - f) + "L" + $.fx(x + w - f) + " " + $.fx(y + h) + "L" + $.fx(x + w - f * 0.9) + " " + $.fx(y + h - f * 0.9) + 'Z" fill="' + $.mix(col, "#000000", 0.2) + '"/>' +
    $.rect(x, y, w, 10 * k, { fill: $.mix(col, "#000000", 0.07) }) + (inner || "") + "</g>";
}

/** A stroke walked at even steps, each new point nudged a little: a ruled line becomes a drawn one. Corners stay where they are. */
function resample($, pts, step, rough, seed) {
  var out = [pts[0]], n = 1;
  for (var i = 1; i < pts.length; i++) {
    var a = pts[i - 1], b = pts[i], d = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]));
    for (var j = 1; j * step < d - step * 0.4; j++) {
      var u = (j * step) / d;
      out.push([a[0] + (b[0] - a[0]) * u + ($.hash((seed || 0) + n * 0.61) - 0.5) * 2 * rough, a[1] + (b[1] - a[1]) * u + ($.hash((seed || 0) + n * 0.87 + 3) - 0.5) * 2 * rough]);
      n++;
    }
    out.push(b);
  }
  return out;
}

/** The length of a stroke. */
function strokeLength(pts) {
  var L = 0;
  for (var i = 1; i < pts.length; i++) L += Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2));
  return L;
}

/** The first d px of a stroke. */
function strokeHead(pts, d) {
  var out = [pts[0]], acc = 0;
  for (var i = 1; i < pts.length; i++) {
    var a = pts[i - 1], b = pts[i], s = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2));
    if (acc + s >= d) { var f = s ? (d - acc) / s : 0; out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); return out; }
    acc += s;
    out.push(b);
  }
  return out;
}
