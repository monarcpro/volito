// Volito Moments — what every moment's scene is built from: a lit stage, a camera, headlines with one accent
// word, interface furniture (a window, a pointer, a tick, a line that draws) and the creator's logo or a
// monogram in its place. Everything is a pure function of t and of the brand: no colour is written here.

/** A number for a transform: five decimals, so a slow camera never moves in steps. */
function n5(v) { return String(Math.round(v * 1e5) / 1e5); }

/** Eased 0→1 through [a, b]: "out" lands softly, "inOut" starts and lands softly, "expo" snaps then glides. */
function ease01($, t, a, b, how) {
  var p = $.seg(t, a, b);
  return how === "inOut" ? $.E.inOut3(p) : how === "expo" ? (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)) : how === "lin" ? p : $.E.out3(p);
}

/**
 * The scene's ground, lit: the brand's ground, one soft light behind the subject, a second colour from the far
 * corner, a quiet layer of depth and darker edges. It holds still (a ground that moves pulls the eye off the
 * subject). o: light [x, y] as fractions of the frame, tone (the light's colour: the accent), strength (1),
 * reach (0.62 of the long side), depth "rings" | "grid" | "beams" | "arcs" | "none", rim false for no second light.
 */
function stage($, o) {
  if ($.data && $.data.__bare) return "";
  o = o || {};
  var W = $.W, H = $.H, c = $.c, k = $.k, day = $.style.mode === "light";
  var lx = (o.light ? o.light[0] : 0.5) * W, ly = (o.light ? o.light[1] : 0.42) * H;
  var tone = o.tone || c.accent, st = o.strength === undefined ? 1 : o.strength;
  var R = Math.max(W, H) * (o.reach || 0.62);
  var s = $.panel(0, { box: { x: 0, y: 0, w: W, h: H }, glow: false, grid: false });
  var grad = function (cx, cy, r, stops) {
    var id = $.uid("st"), m = '<radialGradient id="' + id + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" r="' + $.fx(r) + '">';
    for (var i = 0; i < stops.length; i++) m += '<stop offset="' + stops[i][0] + '" stop-color="' + stops[i][1] + '" stop-opacity="' + $.fx(stops[i][2]) + '"/>';
    $.def(m + "</radialGradient>");
    return '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#' + id + ')"/>';
  };
  if (day) {
    s += grad(lx, ly, R, [[0, tone, 0.2 * st], [0.5, tone, 0.07 * st], [1, tone, 0]]);
    s += grad(lx, ly, R * 0.5, [[0, "#FFFFFF", 0.85 * st], [1, "#FFFFFF", 0]]);
  } else {
    s += grad(lx, ly, R, [[0, tone, 0.42 * st], [0.4, tone, 0.16 * st], [1, tone, 0]]);
  }
  // A second, dimmer source from the far corner, in the same hue (another hue there turns the ground muddy).
  if (o.rim !== false) s += grad(lx > W / 2 ? -W * 0.05 : W * 1.05, ly > H / 2 ? -H * 0.1 : H * 1.1, R * 0.75, [[0, o.rim || tone, (day ? 0.1 : 0.2) * st], [1, o.rim || tone, 0]]);
  var depth = o.depth || "rings", ink = $.rgba(c.fg, day ? 0.07 : 0.075), i;
  if (depth === "rings") {
    for (i = 1; i <= 6; i++) s += '<circle cx="' + $.fx(lx) + '" cy="' + $.fx(ly) + '" r="' + $.fx(R * 0.17 * i) + '" fill="none" stroke="' + $.rgba(c.fg, (day ? 0.075 : 0.085) * (1 - i / 8)) + '" stroke-width="' + $.fx(1.5 * k) + '"/>';
  } else if (depth === "grid") {
    // A floor running to a horizon: lines thin out and fade as they near it.
    var hy = H * (o.horizon || 0.6), vx = W / 2;
    for (i = 0; i <= 14; i++) { var bx = W * (-0.6 + (2.2 * i) / 14); s += '<line x1="' + $.fx(vx + (bx - vx) * 0.04) + '" y1="' + $.fx(hy + (H - hy) * 0.04) + '" x2="' + $.fx(bx) + '" y2="' + H + '" stroke="' + ink + '" stroke-width="' + $.fx(1.5 * k) + '"/>'; }
    for (i = 1; i <= 9; i++) { var q = Math.pow(i / 9, 1.9), y = hy + (H - hy) * q; s += '<line x1="0" y1="' + $.fx(y) + '" x2="' + W + '" y2="' + $.fx(y) + '" stroke="' + $.rgba(c.fg, (day ? 0.08 : 0.09) * (0.25 + 0.75 * q)) + '" stroke-width="' + $.fx(1.5 * k) + '"/>'; }
  } else if (depth === "beams") {
    var bid = $.uid("bm");
    $.def('<linearGradient id="' + bid + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + c.fg + '" stop-opacity="0"/><stop offset="0.5" stop-color="' + c.fg + '" stop-opacity="' + (day ? 0.05 : 0.06) + '"/><stop offset="1" stop-color="' + c.fg + '" stop-opacity="0"/></linearGradient>');
    var L = Math.hypot(W, H);
    for (i = 0; i < 3; i++) s += '<rect x="' + $.fx(lx - L * 0.09 + (i - 1) * L * 0.24) + '" y="' + $.fx(-L * 0.3) + '" width="' + $.fx(L * (0.1 + 0.05 * i)) + '" height="' + $.fx(L * 1.6) + '" fill="url(#' + bid + ')" transform="rotate(24 ' + $.fx(lx) + " " + $.fx(ly) + ')"/>';
  } else if (depth === "arcs") {
    var m = Math.min(W, H);
    s += '<circle cx="' + $.fx(W * 0.94) + '" cy="' + $.fx(H * 0.06) + '" r="' + $.fx(m * 0.42) + '" fill="none" stroke="' + $.rgba(c.accent, day ? 0.22 : 0.3) + '" stroke-width="' + $.fx(2 * k) + '"/>';
    s += '<circle cx="' + $.fx(W * 0.94) + '" cy="' + $.fx(H * 0.06) + '" r="' + $.fx(m * 0.3) + '" fill="none" stroke="' + ink + '" stroke-width="' + $.fx(1.5 * k) + '"/>';
    s += '<circle cx="' + $.fx(W * 0.04) + '" cy="' + $.fx(H * 0.98) + '" r="' + $.fx(m * 0.5) + '" fill="none" stroke="' + $.rgba(c.accent2, day ? 0.2 : 0.22) + '" stroke-width="' + $.fx(2 * k) + '"/>';
  }
  // Darker edges keep the eye in the middle.
  var vid = $.uid("vg");
  $.def('<radialGradient id="' + vid + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(W / 2) + '" cy="' + $.fx(H / 2) + '" r="' + $.fx(Math.hypot(W, H) * 0.56) + '"><stop offset="0.5" stop-color="' + (day ? c.ink : "#000000") + '" stop-opacity="0"/><stop offset="1" stop-color="' + (day ? c.ink : "#000000") + '" stop-opacity="' + (day ? 0.09 : 0.5) + '"/></radialGradient>');
  return s + '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#' + vid + ')"/>';
}

/** A camera: children drawn z times larger about (ax, ay) px, the view shifted by (dx, dy) px. */
function camera($, z, ax, ay, dx, dy) {
  var kids = "";
  for (var i = 6; i < arguments.length; i++) kids += arguments[i] == null ? "" : String(arguments[i]);
  if (Math.abs(z - 1) < 1e-6 && !dx && !dy) return kids;
  return '<g transform="translate(' + n5(ax + (dx || 0)) + " " + n5(ay + (dy || 0)) + ") scale(" + n5(z) + ") translate(" + n5(-ax) + " " + n5(-ay) + ')">' + kids + "</g>";
}

/**
 * A headline set for the frame: words wrap inside maxW at the biggest size (≤ o.size) that keeps it to
 * o.lines lines (2), and a run marked *like this* is the accent word — in the brand's accent face and colour.
 * Returns { lines: [{ y, w, words: [{ text, x, w, font, fill }] }], size, w, h } with its top at o.y; anchor
 * "middle" centres each line on o.x, "start" starts it there.
 */
function setHeadline($, str, o) {
  o = o || {};
  var c = $.c, disp = $.font("display"), acc = $.font("accent") || disp;
  // A brand with no accent face of its own gets the runtime's stand-in serif: keep its display face instead.
  var none = acc.family === "Playfair Display" && disp.family !== "Playfair Display";
  var same = none || (acc.family === disp.family && !!acc.italic === !!disp.italic && acc.weight === disp.weight);
  var bump = acc.family === disp.family ? 1 : 1.1;
  // Punctuation that touches an accent word ("*familiar*?") stays glued to it: no space, never a line of its own.
  var words = [], accent = false, tight = false;
  String(str == null ? "" : str).split(/(\*)/).forEach(function (run) {
    if (run === "*") { accent = !accent; return; }
    if (!run) return;
    var first = true, startsTight = !/^\s/.test(run);
    run.split(/\s+/).filter(Boolean).forEach(function (w) { words.push({ text: w, accent: accent, glue: first && tight && startsTight && words.length > 0 }); first = false; });
    tight = !/\s$/.test(run);
  });
  var lh = o.lh || 1.04, maxLines = o.lines || 2, maxW = o.maxW || $.W * 0.86;
  // The accent as type: it must read on the stage even where the stage's own light (the same hue) is brightest.
  var accentInk = readable($, c.accent, $.mix(c.bg, c.accent, 0.4), 3.4);
  var build = function (size) {
    var base = Object.assign({}, disp, { size: size, ls: o.ls === undefined ? -0.035 : o.ls });
    var af = same ? Object.assign({}, base) : Object.assign({}, acc, { size: size * bump, ls: -0.01 });
    var space = size * 0.24, lines = [], cur = null;
    words.forEach(function (w) {
      var text = w.accent ? w.text : $.case(w.text);
      var font = w.accent ? af : base, ww = $.measure(text, font);
      if (!cur || (!w.glue && cur.w + space + ww > maxW)) { cur = { w: 0, words: [] }; lines.push(cur); }
      var x = cur.words.length ? cur.w + (w.glue ? size * 0.02 : space) : 0;
      cur.words.push({ text: text, x: x, w: ww, font: font, fill: w.accent ? (o.accent || accentInk) : (o.fill || c.fg), accent: w.accent });
      cur.w = x + ww;
    });
    return { lines: lines, size: size };
  };
  var size = o.size || 120 * $.k, min = o.min || size * 0.42, lay = build(size);
  var fits = function (l) { return l.lines.length <= maxLines && l.lines.every(function (ln) { return ln.w <= maxW; }); };
  while (!fits(lay) && size > min) { size *= 0.94; lay = build(size); }
  var x0 = o.x === undefined ? $.W / 2 : o.x, mid = (o.anchor || "middle") === "middle", w = 0;
  lay.lines.forEach(function (ln, i) {
    var left = mid ? x0 - ln.w / 2 : x0;
    ln.y = (o.y || 0) + i * size * lh;
    ln.words.forEach(function (wd) { wd.x += left; wd.y = ln.y; });
    w = Math.max(w, ln.w);
  });
  return { lines: lay.lines, size: size, w: w, h: size * (1 + (lay.lines.length - 1) * lh), x: mid ? x0 - w / 2 : x0, y: o.y || 0 };
}

/**
 * Draw a set headline word by word as the part `name`: each word rises into place `stagger` s after the last,
 * from `at`. o: in (move: "rise"), stagger (0.07), dur, distance. Returns the markup; headlineEnd() is when the
 * last word has landed.
 */
function drawHeadline($, M, name, lay, at, o) {
  o = o || {};
  var s = "", i = 0, st = o.stagger === undefined ? 0.07 : o.stagger;
  lay.lines.forEach(function (ln) {
    ln.words.forEach(function (w) {
      s += M.part(name, { at: at + i * st, in: o["in"] || "rise", dur: o.dur || 0.55, distance: o.distance || 28, ease: o.ease || "out", box: { x: w.x, y: w.y, w: w.w, h: lay.size } }, $.text(w.text, Object.assign({}, w.font, { x: w.x, y: w.y, fill: w.fill })));
      i++;
    });
  });
  return s;
}
function headlineEnd(lay, at, stagger) {
  var n = 0;
  lay.lines.forEach(function (ln) { n += ln.words.length; });
  return at + Math.max(0, n - 1) * (stagger === undefined ? 0.07 : stagger) + 0.55;
}

/** A small label over a headline: a square in the accent, then tracked capitals in the mono face. Returns { m, w, h }. */
function eyebrow($, str, x, y, o) {
  o = o || {};
  var size = o.size || 30 * $.k, f = Object.assign({}, $.font("mono"), { size: size, ls: 0.14, upper: true });
  var text = String(str || ""), tw = $.measure(text.toUpperCase(), f) + f.ls * size * text.length, sq = size * 0.5, gap = size * 0.55;
  var w = sq + gap + tw, left = (o.anchor || "middle") === "middle" ? x - w / 2 : x;
  // The square sits on the middle of the capitals beside it.
  var mid = y + size * (0.8 - faceMetrics($, f.family).cap / 2);
  return { m: $.rect(left, mid - sq / 2, sq, sq, { r: sq * 0.2, fill: o.color || $.c.accent }) + $.text(text, Object.assign({}, f, { x: left + sq + gap, y: y, fill: o.fill || $.c.mute })), w: w, h: size, x: left };
}

/**
 * An app window: the brand's card with a title bar (three dots, and an address or a title in the middle).
 * Returns { m, body: { x, y, w, h }, bar } — draw the screen inside body. o: url, title, r, fill, shadow.
 */
function windowUI($, x, y, w, h, o) {
  o = o || {};
  var c = $.c, k = $.k, bar = Math.max(52 * k, Math.min(64 * k, h * 0.09)), r = o.r === undefined ? Math.min(22 * k, $.style.radius) : o.r;
  var m = $.rect(x, y, w, h, { r: r, fill: o.fill || c.surface, stroke: c.line, sw: 1.5 * k, shadow: o.shadow === undefined ? "lg" : o.shadow });
  for (var i = 0; i < 3; i++) m += $.circle(x + bar * 0.62 + i * bar * 0.42, y + bar / 2, bar * 0.13, { fill: $.rgba(c.fg, 0.2) });
  var label = o.url || o.title;
  if (label) {
    var fs = Math.max(26 * k, bar * 0.46), f = Object.assign({}, $.font(o.url ? "mono" : "text"), { size: fs }), tw = Math.min(w * 0.6, $.measure(label, f) + fs * 2.4);
    if (o.url) m += $.rect(x + w / 2 - tw / 2, y + bar * 0.14, tw, bar * 0.72, { r: bar * 0.36, fill: $.rgba(c.fg, 0.07) });
    m += $.text(label, Object.assign({}, f, { x: x + w / 2, y: midY($, f, y + bar / 2), anchor: "middle", fill: c.mute }));
  }
  m += $.line(x, y + bar, x + w, y + bar, { stroke: c.line, sw: 1.5 * k });
  return { m: m, bar: bar, r: r, body: { x: x, y: y + bar, w: w, h: h - bar } };
}

/** A tick that draws itself from `at` (0.28 s), centred on (cx, cy), `size` px across. */
function tick($, t, at, cx, cy, size, color) {
  var p = $.E.out3($.seg(t, at, at + 0.28));
  if (p <= 0) return "";
  return $.path("M" + $.fx(cx - size * 0.42) + " " + $.fx(cy + size * 0.02) + "L" + $.fx(cx - size * 0.12) + " " + $.fx(cy + size * 0.3) + "L" + $.fx(cx + size * 0.44) + " " + $.fx(cy - size * 0.3), { stroke: color || $.c.green, sw: size * 0.17, draw: p });
}

/** A round badge with a tick drawing in it: empty ring before `at`, filled after. */
function tickBadge($, t, at, cx, cy, r, color) {
  var col = color || $.c.accent, p = $.clamp($.spring(t - at, 2.4, 8), 0, 1.15);
  var s = $.circle(cx, cy, r, { stroke: $.rgba($.c.fg, 0.22), sw: Math.max(1.5, r * 0.12), fill: "none" });
  if (t >= at) s += '<g transform="' + $.tf({ s: p, ox: cx, oy: cy }) + '">' + $.circle(cx, cy, r, { fill: col }) + "</g>" + tick($, t, at + 0.06, cx, cy, r * 1.05, $.on(col));
  return s;
}

/** Points for a line chart of `values` in a box (the first at the left edge, the last at the right). */
function chartPoints(values, x, y, w, h) {
  var lo = Infinity, hi = -Infinity, n = values.length;
  values.forEach(function (v) { lo = Math.min(lo, v); hi = Math.max(hi, v); });
  var span = hi - lo || 1;
  return values.map(function (v, i) { return [x + (n > 1 ? (w * i) / (n - 1) : w / 2), y + h - ((v - lo) / span) * h]; });
}

/** A point `p` (0–1) of the way along a polyline, by length. */
function alongPoints(pts, p) {
  var total = 0, i, segs = [];
  for (i = 1; i < pts.length; i++) { var d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(d); total += d; }
  var want = Math.max(0, Math.min(1, p)) * total;
  for (i = 0; i < segs.length; i++) { if (want <= segs[i] || i === segs.length - 1) { var u = segs[i] ? want / segs[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]; } want -= segs[i]; }
  return pts[pts.length - 1] || [0, 0];
}

/** The creator's logo (an image prop) fitted in a square, or a monogram tile in the accent with the name's first letter. */
function logoMark($, prop, name, cx, cy, size, o) {
  o = o || {};
  if (prop && $.media && $.media[prop]) return $.image(prop, cx - size / 2, cy - size / 2, size, size, { fit: "contain" });
  var fill = o.fill || $.c.accent, ch = Array.from(String(name || "V").trim())[0] || "V";
  var f = Object.assign({}, $.font("display"), { size: size * 0.6 });
  return $.rect(cx - size / 2, cy - size / 2, size, size, { r: size * 0.26, fill: fill, shadow: o.shadow === undefined ? "md" : o.shadow }) + $.text(ch.toUpperCase(), Object.assign({}, f, { x: cx, y: midY($, f, cy), anchor: "middle", fill: $.on(fill) }));
}

/** Eased travel from a to b over [t0, t1], bowing sideways by `bend` of the distance: how a hand moves a pointer. */
function glideTo($, t, t0, t1, a, b, bend) {
  var u = $.E.inOut3($.seg(t, t0, t1)), bd = bend === undefined ? 0.16 : bend;
  var mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * bd, my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * bd;
  return [(1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * mx + u * u * b[0], (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * my + u * u * b[1]];
}

/** The pointer at a place, pressing at `press` (a time, or null): it dips, and a ring spreads from its tip. */
function pointerAt($, t, pos, press) {
  var pr = press == null ? 0 : $.bump(t, press, 0.06, 0.2), rp = press == null ? -1 : $.seg(t, press, press + 0.5);
  return $.cursor(pos[0], pos[1], { press: pr, ripple: rp > 0 && rp < 1 ? rp : -1, scale: 2.5 * $.k });
}

/** Rows as plain text: a list prop's rows may be text or objects with one field. */
function rowsText(rows, n) {
  return (rows || []).slice(0, n || 8).map(function (r) { if (r && typeof r === "object") { var k0 = Object.keys(r)[0]; return String(r[k0] == null ? "" : r[k0]); } return String(r == null ? "" : r); }).filter(function (s) { return s.trim().length > 0; });
}

/**
 * A product screen drawn for real, not as grey boxes: a side menu, a titled header with the main button, a row of
 * figures that count up and a chart that draws itself — inside `b` ({ x, y, w, h }, a window's body). o: title,
 * nav [labels], metrics [{ label, value }], series [numbers], button (label), pressAt (when it is pressed), from
 * (when the figures and the chart start). Returns { m, button, figures: [boxes], chart } so a pointer or a camera
 * can find its parts. A screenshot the creator gives is drawn in its place by the moment, not here.
 */
function dashboard($, t, b, o) {
  o = o || {};
  var c = $.c, k = $.k, from = o.from || 0, m = "";
  // A side menu only where there is room for its words.
  var side = b.w > b.h * 1.25 && b.w >= 1150 * k ? b.w * 0.2 : 0, pad = Math.max(18 * k, b.h * 0.05);
  var small = Object.assign({}, $.font("text"), { size: Math.max(26 * k, b.h * 0.036), weight: 500 });
  if (side) {
    m += $.rect(b.x, b.y, side, b.h, { fill: $.rgba(c.fg, 0.035) }) + $.line(b.x + side, b.y, b.x + side, b.y + b.h, { stroke: c.line, sw: 1.5 * k });
    var nav = (o.nav && o.nav.length ? o.nav : ["Overview", "Projects", "Team", "Settings"]).slice(0, 5), icons = ["home", "layers", "users", "gear", "chart"];
    var rh = small.size * 2.5, ny = b.y + pad;
    nav.forEach(function (label, i) {
      var cy = ny + i * (rh + 6 * k) + rh / 2;
      if (i === 0) m += $.rect(b.x + pad * 0.5, cy - rh / 2, side - pad, rh, { r: rh * 0.28, fill: $.rgba(c.accent, 0.16) });
      m += $.icon(icons[i % icons.length], b.x + pad, cy - small.size * 0.55, small.size * 1.1, { color: i === 0 ? c.accent : c.mute, sw: 2 });
      m += textMid($, $.wrap(String(label), side - pad * 2 - small.size * 1.6, small)[0] || "", Object.assign({}, small, { x: b.x + pad + small.size * 1.6, cy: cy, fill: i === 0 ? c.fg : c.mute, weight: i === 0 ? 600 : 500 }));
    });
  }
  var x = b.x + side + pad, w = b.w - side - pad * 2, y = b.y + pad;
  var tf = Object.assign({}, $.font("text"), { size: Math.max(30 * k, b.h * 0.056), weight: 700 }), hh = tf.size * 1.7;
  // The header: the screen's title and its one main button.
  var btn = null;
  if (o.button) {
    var bf = Object.assign({}, $.font("text"), { size: small.size * 1.05, weight: 600 }), bw = $.measure(o.button, bf) + bf.size * 2.2, bh = hh * 0.92;
    btn = { x: x + w - bw, y: y + (hh - bh) / 2, w: bw, h: bh };
    var pr = o.pressAt == null ? 0 : $.bump(t, o.pressAt, 0.06, 0.2);
    m += '<g transform="' + $.tf({ s: 1 - 0.06 * pr, ox: btn.x + bw / 2, oy: btn.y + bh / 2 }) + '">' + $.rect(btn.x, btn.y, bw, bh, { r: bh / 2, fill: c.accent }) + textMid($, o.button, Object.assign({}, bf, { x: btn.x + bw / 2, cy: btn.y + bh / 2, anchor: "middle", fill: $.on(c.accent) })) + "</g>";
  }
  m += textMid($, $.wrap(String(o.title || "Overview"), w - (btn ? btn.w + pad : 0), tf)[0] || "", Object.assign({}, tf, { x: x, cy: y + hh / 2, fill: c.fg }));
  y += hh + pad * 0.7;
  // The figures: each counts up to its value.
  var rows = (o.metrics && o.metrics.length ? o.metrics : [{ label: "Hours saved", value: 128 }, { label: "Videos shipped", value: 46 }, { label: "On time", value: 98 }]).slice(0, b.w > b.h * 0.9 ? 3 : 2);
  var gap = pad * 0.6, cw = (w - gap * (rows.length - 1)) / rows.length, ch = Math.max(small.size * 4.6, b.h * 0.2), figures = [];
  var vf = Object.assign({}, $.font("display"), { size: ch * 0.36, ls: -0.03 });
  rows.forEach(function (r, i) {
    var cx = x + i * (cw + gap), v = Number(r.value) || 0, q = $.E.out3($.seg(t, from + i * 0.12, from + 0.9 + i * 0.12));
    figures.push({ x: cx, y: y, w: cw, h: ch });
    m += $.rect(cx, y, cw, ch, { r: Math.min(18 * k, ch * 0.16), fill: $.rgba(c.fg, 0.045), stroke: c.line, sw: 1.5 * k });
    var ys = stackY($, [small, vf], ch * 0.13, y + ch / 2);
    m += $.text($.wrap(String(r.label || ""), cw - pad * 1.2, small)[0] || "", Object.assign({}, small, { x: cx + pad * 0.6, y: ys[0], fill: c.mute }));
    var shown = v % 1 ? (v * q).toFixed(1) : String(Math.round(v * q)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    m += $.text(shown + String(r.unit || ""), Object.assign({}, vf, { x: cx + pad * 0.6, y: ys[1], fill: i === 0 ? c.accent : c.fg }));
  });
  y += ch + gap;
  // The chart: a line that draws itself over a soft fill.
  var chart = { x: x, y: y, w: w, h: b.y + b.h - pad - y };
  if (chart.h > small.size * 3) {
    m += $.rect(chart.x, chart.y, chart.w, chart.h, { r: Math.min(18 * k, chart.h * 0.1), fill: $.rgba(c.fg, 0.045), stroke: c.line, sw: 1.5 * k });
    var series = o.series && o.series.length > 2 ? o.series : [12, 18, 15, 24, 22, 31, 29, 38, 44, 41, 52, 60];
    var inset = pad * 0.7, pts = chartPoints(series, chart.x + inset, chart.y + inset, chart.w - inset * 2, chart.h - inset * 2), dp = $.E.inOut3($.seg(t, from + 0.3, from + 1.6));
    for (var g = 1; g <= 3; g++) m += $.line(chart.x + inset, chart.y + inset + ((chart.h - inset * 2) * g) / 4, chart.x + chart.w - inset, chart.y + inset + ((chart.h - inset * 2) * g) / 4, { stroke: $.rgba(c.fg, 0.07), sw: 1.5 * k });
    var d = "M" + pts.map(function (q2) { return $.fx(q2[0]) + " " + $.fx(q2[1]); }).join("L");
    if (dp > 0.02) {
      var gid = $.uid("ar");
      $.def('<linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c.accent + '" stop-opacity="0.32"/><stop offset="1" stop-color="' + c.accent + '" stop-opacity="0"/></linearGradient>');
      m += $.clip(chart.x, chart.y, inset + (chart.w - inset * 2) * dp, chart.h, 0, '<path d="' + d + "L" + $.fx(pts[pts.length - 1][0]) + " " + $.fx(chart.y + chart.h - inset) + "L" + $.fx(pts[0][0]) + " " + $.fx(chart.y + chart.h - inset) + 'Z" fill="url(#' + gid + ')"/>');
      m += $.path(d, { stroke: c.accent, sw: Math.max(4 * k, chart.h * 0.016), draw: dp });
      var tip = alongPoints(pts, dp);
      m += $.circle(tip[0], tip[1], Math.max(7 * k, chart.h * 0.03), { fill: c.accent, stroke: c.surface, sw: 3 * k });
    }
  }
  return { m: m, button: btn, figures: figures, chart: chart };
}
