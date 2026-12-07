// MONARC Data — helpers this pack's charts share.

/** Series colours: the brand's two accents first, then fixed hues that sit well beside them. */
function seriesColor($, i) {
  var list = [$.c.accent, $.c.accent2, "#3DD6FF", "#7C5CFF", "#22C55E", "#F59E0B", "#EC4899", "#94A3B8"];
  return list[i % list.length];
}

/** A number as a reader expects it: thousands separators, fixed decimals, a prefix and a suffix. */
function fmtNum(v, dec, prefix, suffix) {
  var n = Number(v) || 0, d = Math.max(0, Math.min(3, Math.round(dec || 0)));
  var s = n.toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (d) { var parts = n.toFixed(d).split("."); s = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + parts[1]; }
  return (prefix || "") + s + (suffix || "");
}

/** Round "nice" steps for an axis that reaches max: 1, 2 or 5 × a power of ten. */
function niceStep(max, count) {
  var raw = (max || 1) / Math.max(1, count || 4), pow = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), m = raw / pow;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * pow;
}

/** A heading (and kicker) at the top of the safe area; returns the y below it. */
function chartHead($, M, t, at, title, A, k) {
  if (!title) return { s: "", y: A.y };
  var tf = fitLines($, $.case(title), Object.assign({}, $.font("display"), { ls: -0.02 }), A.w, Math.min((A.tall ? 96 : 80) * k, A.h * 0.1), 40 * k, 2);
  var s = "";
  tf.lines.forEach(function (line, i) { s += M.text("title", Object.assign({ at: at + i * 0.1, in: "rise", distance: 22 }, tf.font, { x: A.x, y: A.y + i * tf.size * 1.05, fill: $.c.fg }), line); });
  return { s: s, y: A.y + tf.lines.length * tf.size * 1.05 + 40 * k };
}

/** A donut or ring segment from angle a0 to a1 (radians, 0 = up, clockwise). */
function arcPath(cx, cy, r0, r1, a0, a1) {
  var big = a1 - a0 > Math.PI ? 1 : 0;
  var p = function (r, a) { return (cx + r * Math.sin(a)).toFixed(2) + " " + (cy - r * Math.cos(a)).toFixed(2); };
  if (a1 - a0 >= Math.PI * 2 - 1e-4) a1 = a0 + Math.PI * 2 - 1e-4;
  return "M" + p(r1, a0) + "A" + r1 + " " + r1 + " 0 " + big + " 1 " + p(r1, a1) + "L" + p(r0, a1) + "A" + r0 + " " + r0 + " 0 " + big + " 0 " + p(r0, a0) + "Z";
}

/** Large cities by name → [lon, lat], for bubbles and routes on a regions map: set is "us" or "india". */
function cityOf(set, name) {
  var T = set === "india"
    ? "Mumbai:72.88:19.08|Bombay:72.88:19.08|Delhi:77.21:28.61|New Delhi:77.21:28.61|Bengaluru:77.59:12.97|Bangalore:77.59:12.97|Hyderabad:78.49:17.39|Chennai:80.27:13.08|Madras:80.27:13.08|Kolkata:88.36:22.57|Calcutta:88.36:22.57|Pune:73.86:18.52|Ahmedabad:72.57:23.02|Jaipur:75.79:26.91|Surat:72.83:21.17|Lucknow:80.95:26.85|Kanpur:80.33:26.45|Nagpur:79.09:21.15|Indore:75.86:22.72|Bhopal:77.41:23.26|Patna:85.14:25.59|Kochi:76.27:9.93|Cochin:76.27:9.93|Coimbatore:76.96:11.02|Visakhapatnam:83.22:17.69|Vizag:83.22:17.69|Guwahati:91.74:26.14|Chandigarh:76.78:30.73|Bhubaneswar:85.82:20.3|Thiruvananthapuram:76.94:8.52|Trivandrum:76.94:8.52|Goa:73.83:15.49|Panaji:73.83:15.49|Srinagar:74.8:34.08|Jammu:74.86:32.73|Leh:77.58:34.15|Dehradun:78.03:30.32|Ranchi:85.31:23.34|Raipur:81.63:21.25|Vadodara:73.18:22.31|Nashik:73.79:20|Amritsar:74.87:31.63|Ludhiana:75.86:30.9|Varanasi:82.97:25.32|Agra:78.01:27.18|Madurai:78.12:9.93|Mysuru:76.64:12.3|Mysore:76.64:12.3|Mangaluru:74.86:12.91|Mangalore:74.86:12.91|Jodhpur:73.02:26.24|Udaipur:73.71:24.59|Rajkot:70.8:22.3|Vijayawada:80.65:16.51|Shillong:91.89:25.58|Imphal:93.94:24.82|Siliguri:88.43:26.73|Gurugram:77.03:28.46|Noida:77.39:28.54|Port Blair:92.73:11.62"
    : "New York:-74.01:40.71|Los Angeles:-118.24:34.05|Chicago:-87.63:41.88|Houston:-95.37:29.76|Phoenix:-112.07:33.45|Philadelphia:-75.17:39.95|San Antonio:-98.49:29.42|San Diego:-117.16:32.72|Dallas:-96.8:32.78|Austin:-97.74:30.27|San Francisco:-122.42:37.77|Seattle:-122.33:47.61|Denver:-104.99:39.74|Washington:-77.04:38.91|Boston:-71.06:42.36|Nashville:-86.78:36.16|Detroit:-83.05:42.33|Portland:-122.68:45.52|Las Vegas:-115.14:36.17|Miami:-80.19:25.76|Atlanta:-84.39:33.75|Minneapolis:-93.27:44.98|New Orleans:-90.07:29.95|Salt Lake City:-111.89:40.76|Kansas City:-94.58:39.1|St. Louis:-90.2:38.63|Charlotte:-80.84:35.23|Orlando:-81.38:28.54|Pittsburgh:-80:40.44|Honolulu:-157.86:21.31|Anchorage:-149.9:61.22|Raleigh:-78.64:35.78|Tampa:-82.46:27.95|Cleveland:-81.69:41.5|Columbus:-83:39.96|Indianapolis:-86.16:39.77|Oklahoma City:-97.52:35.47|Albuquerque:-106.65:35.08|Boise:-116.2:43.62|Omaha:-95.93:41.26";
  var s = String(name || "").trim().toLowerCase(), rows = T.split("|");
  for (var i = 0; i < rows.length; i++) { var q = rows[i].split(":"); if (q[0].toLowerCase() === s) return [Number(q[1]), Number(q[2])]; }
  return null;
}

/** Where a row sits on a regions map: its own lon and lat when it gives them, else its name looked up. */
function cityPoint(m, row) {
  var lon = Number(row.lon) || 0, lat = Number(row.lat) || 0;
  if (lon || lat) return m.project(lon, lat);
  var c = cityOf(m.set, row.name);
  return c ? m.project(c[0], c[1]) : null;
}

/**
 * A map with everything round it: the heading, a ranked list beside it (or under it on a narrow frame), a
 * legend and the source. o = {aspect (the map's width / height), rows: [{name, value, color}], legend:
 * {lo, hi, from, to} | null, credit, draw(box, tin) → the map's markup}. p gives title, subtitle, source,
 * legend, rows (how many are listed), prefix, suffix, decimals.
 */
function mapChart($, M, t, p, o) {
  var c = $.c, W = $.W, H = $.H, k = $.k, A = safeArea($), tin = $.beat("in", 0.15);
  var fmt = function (v) { return fmtNum(v, p.decimals, p.prefix, p.suffix); };
  var s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  var head = chartHead($, M, t, tin, p.title, A, k);
  s += head.s;
  var top = head.y;
  if (p.subtitle) {
    var sf = fitFont($, String(p.subtitle), "text", (A.tall ? 34 : 30) * k, A.w, { weight: 500 });
    s += M.text("title", Object.assign({ at: tin + 0.15, in: "fade", dur: 0.4 }, sf, { x: A.x, y: top - 26 * k, fill: c.mute }), String(p.subtitle));
    top += sf.size * 1.1 + 8 * k;
  }
  // The foot: the source on the left, the legend on the right (stacked on a tall frame).
  var ff = Object.assign({}, $.font("mono"), { size: 20 * k, ls: 0.02 });
  var lg = p.legend !== false ? o.legend : null, legendW = Math.min(A.w * (A.tall ? 0.7 : 0.32), 380 * k), legendH = 14 * k;
  var src = [p.source, o.credit].filter(Boolean).join(" · ");
  var footH = (lg ? legendH + ff.size * 1.8 : 0) + (src && (A.tall || !lg) ? ff.size * 1.8 : 0);
  var bottom = A.y + A.h - footH - (footH ? 20 * k : 0), availH = bottom - top, gap = 44 * k;
  var rows = (o.rows || []).slice(0, Math.max(0, Math.round(p.rows == null ? 6 : p.rows)));
  var mw = Math.min(A.w, availH * o.aspect), mh = mw / o.aspect, box, list = null;
  if (!rows.length) box = { x: A.x + (A.w - mw) / 2, y: top + (availH - mh) / 2, w: mw, h: mh };
  else if (A.w - mw - gap >= 330 * k) {
    // A tall map leaves room to spare: the list takes what it can use and the map moves in from the edge by half the rest.
    var lw = Math.min(A.w - mw - gap, 800 * k), spare = A.w - mw - gap - lw;
    box = { x: A.x + spare * 0.5, y: top + (availH - mh) / 2, w: mw, h: mh };
    list = { x: A.x + A.w - lw, y: top, w: lw, h: availH, side: true };
  } else {
    var need = Math.min(rows.length, 3) * 66 * k;
    if (availH - mh - gap < need) { mh = availH - need - gap; mw = mh * o.aspect; }
    box = { x: A.x + (A.w - mw) / 2, y: top, w: mw, h: mh };
    list = { x: A.x, y: top + mh + gap, w: A.w, h: availH - mh - gap };
  }
  s += o.draw(box, tin);
  if (list) {
    var n = Math.max(1, Math.min(rows.length, Math.floor(list.h / (58 * k)))), rh = Math.min(92 * k, list.h / n);
    rows = rows.slice(0, n);
    var y0 = list.side ? list.y + (list.h - n * rh) / 2 : list.y;
    var nf = Object.assign({}, $.font("display"), { size: Math.min(34 * k, rh * 0.4) }), rf = Object.assign({}, $.font("mono"), { size: Math.min(28 * k, rh * 0.34), weight: 700 });
    var nameW = Math.min(list.w * 0.5, Math.max.apply(null, rows.map(function (q) { return $.measure(String(q.name), nf); })) + 22 * k);
    var valW = Math.max.apply(null, rows.map(function (q) { return $.measure(fmt(q.value), rf); })) + 18 * k;
    var barX = list.x + nameW, barW = Math.max(20 * k, list.w - nameW - valW), hi = Math.max.apply(null, rows.map(function (q) { return Number(q.value) || 0; })) || 1, out = "";
    rows.forEach(function (q, i) {
      var at = tin + 1.2 + i * 0.12, cy = y0 + i * rh + rh / 2, f = $.E.out3($.seg(t, at, at + 0.6)), v = Number(q.value) || 0;
      var qf = fitFont($, String(q.name), "display", nf.size, nameW - 14 * k);
      out += $.text(String(q.name), Object.assign({}, qf, { x: list.x, y: midY($, qf, cy), fill: c.fg, op: $.fadeIn(t, at, 0.3) }));
      out += $.rect(barX, cy - rh * 0.13, barW, rh * 0.26, { r: rh * 0.13, fill: $.rgba(c.fg, 0.08), op: $.fadeIn(t, at, 0.3) });
      out += $.rect(barX, cy - rh * 0.13, Math.max(rh * 0.26, barW * (v / hi) * f), rh * 0.26, { r: rh * 0.13, fill: q.color || c.accent, op: $.fadeIn(t, at, 0.2) });
      out += $.text(fmt(v), Object.assign({}, rf, { x: list.x + list.w, y: midY($, rf, cy), anchor: "end", fill: c.fg, op: $.fadeIn(t, at + 0.3, 0.3) }));
    });
    s += M.part("list", { at: tin + 1.1, in: "none", out: "fade" }, out);
  }
  var foot = "", fy = A.y + A.h - (lg ? legendH + ff.size * 1.8 : 0);
  if (lg) {
    var lx = A.tall ? A.x : A.x + A.w - legendW;
    foot += $.rect(lx, fy, legendW, legendH, { r: legendH / 2, fill: $.gradient([lg.from, lg.to], { angle: 90 }) });
    foot += $.text(fmt(lg.lo), Object.assign({}, ff, { x: lx, y: fy + legendH + 8 * k, fill: c.mute }));
    foot += $.text(fmt(lg.hi), Object.assign({}, ff, { x: lx + legendW, y: fy + legendH + 8 * k, anchor: "end", fill: c.mute }));
  }
  if (src) {
    var sw = A.tall || !lg ? A.w : A.w - legendW - 40 * k, qs = fitFont($, src, "mono", ff.size, sw, { ls: 0.02 });
    foot += $.text(src, Object.assign({}, qs, { x: A.x, y: (A.tall && lg ? fy : A.y + A.h) - ff.size * (A.tall && lg ? 1.8 : 1.2), fill: c.mute }));
  }
  return s + M.part("legend", { at: tin + 0.9, in: "fade", dur: 0.5, out: "fade" }, foot);
}

/** A country's regions (m: the map they are fitted on) shaded by value, filling west to east; the biggest that have room carry their code. */
function regionFill($, M, t, m, box, tin, picked, shade, labels) {
  var c = $.c, k = $.k, land = "", fills = "", labs = "";
  m.regions.forEach(function (r) { land += $.path(m.path(r), { fill: $.rgba(c.fg, 0.08), stroke: c.bg, sw: k }); });
  if (m.inset) land += $.path(m.inset, { stroke: $.rgba(c.fg, 0.3), sw: 1.5 * k, fill: "none" });
  var s = M.part("map", { at: tin + 0.1, in: "fade", dur: 0.6, out: "fade", vary: false, box: box }, land);
  var sweep = picked.slice().sort(function (a, b) { return a.r.c[0] - b.r.c[0]; }), step = Math.min(0.1, 1.6 / Math.max(1, sweep.length));
  sweep.forEach(function (q, i) {
    q.at = tin + 0.6 + i * step;
    var f = $.E.out3($.seg(t, q.at, q.at + 0.45));
    if (f > 0) fills += $.path(m.path(q.r), { fill: shade(q.v), op: f, stroke: c.bg, sw: k });
  });
  s += M.part("highlights", { at: tin + 0.5, in: "none", out: "fade" }, fills);
  var lf = Object.assign({}, $.font("mono"), { size: 20 * k, weight: 700 });
  picked.slice().sort(function (a, b) { return b.v - a.v; }).slice(0, Math.max(0, labels)).forEach(function (q) {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    q.r.rings[0].forEach(function (pt) { x0 = Math.min(x0, pt[0]); x1 = Math.max(x1, pt[0]); y0 = Math.min(y0, pt[1]); y1 = Math.max(y1, pt[1]); });
    if ((x1 - x0) * m.scale < $.measure(q.r.code, lf) * 1.9 || (y1 - y0) * m.scale < lf.size * 2.4) return;
    var pt2 = m.center(q.r);
    labs += $.text(q.r.code, Object.assign({}, lf, { x: pt2[0], y: midY($, lf, pt2[1]), anchor: "middle", fill: $.on(shade(q.v)), op: $.fadeIn(t, q.at + 0.3, 0.3) }));
  });
  return s + M.part("labels", { at: tin + 0.9, in: "none", out: "fade" }, labs);
}

/** The land of a regions map with nothing shaded: every region in a quiet tone, its borders in the ground's colour. */
function plainLand($, M, m, box, tin) {
  var c = $.c, land = "";
  m.regions.forEach(function (r) { land += $.path(m.path(r), { fill: $.rgba(c.fg, 0.09), stroke: c.bg, sw: $.k }); });
  if (m.inset) land += $.path(m.inset, { stroke: $.rgba(c.fg, 0.3), sw: 1.5 * $.k, fill: "none" });
  return M.part("map", { at: tin + 0.1, in: "fade", dur: 0.6, out: "fade", vary: false, box: box }, land);
}

/**
 * Cities as bubbles sized by value on a country's regions: mapOf(box) → the map fitted to a box. They land
 * largest first with a ring of arrival; the top few are called out on a line from the bubble.
 */
function bubbleMap($, M, t, p, mapOf, credit) {
  var c = $.c, k = $.k;
  var fmt = function (v) { return fmtNum(v, p.decimals, p.prefix, p.suffix); };
  var rows = (p.cities || []).map(function (r) { return { name: String(r.name), v: Number(r.value) || 0, row: r }; }).sort(function (a, b) { return b.v - a.v; });
  var hi = rows.length ? rows[0].v || 1 : 1, fit = mapOf({ x: 0, y: 0, w: 1000, h: 1000 }).box;
  return mapChart($, M, t, p, {
    aspect: fit.w / fit.h, legend: null, credit: credit, rows: rows.map(function (q) { return { name: q.name, value: q.v }; }),
    draw: function (box, tin) {
      var m = mapOf(box), rmax = Math.sqrt(box.w * box.h) * 0.075, dots = "", labs = "", s = plainLand($, M, m, box, tin);
      rows.forEach(function (q, i) {
        q.pt = cityPoint(m, q.row);
        if (!q.pt) return;
        q.at = tin + 0.7 + i * Math.min(0.12, 1.6 / rows.length);
        q.r = Math.max(6 * k, rmax * Math.sqrt(Math.max(0, q.v) / hi));
        if (t < q.at) return;
        var f = $.pop(t, q.at), ring = $.seg(t, q.at, q.at + 0.9);
        dots += $.circle(q.pt[0], q.pt[1], q.r * f, { fill: $.rgba(c.accent, 0.4), stroke: c.accent, sw: 2.5 * k }) + $.circle(q.pt[0], q.pt[1], Math.min(q.r * 0.5, 4.5 * k), { fill: c.accent });
        if (ring < 1) dots += $.circle(q.pt[0], q.pt[1], q.r * (1 + ring * 0.8), { stroke: c.accent, sw: 2 * k, op: 1 - ring });
      });
      s += M.part("highlights", { at: tin + 0.6, in: "none", out: "fade" }, dots);
      // Callouts: a pill beside the bubble, wherever it clears the frame, the pills already set and every other bubble.
      var placed = [], lf = Object.assign({}, $.font("display"), { size: 23 * k }), vf = Object.assign({}, $.font("mono"), { size: 21 * k, weight: 700 });
      rows.slice(0, Math.max(0, Math.round(p.callouts))).forEach(function (q) {
        if (!q.pt) return;
        var val = fmt(q.v), w = $.measure(q.name, lf) + $.measure(val, vf) + 48 * k, h = lf.size * 1.75, d = q.r * 0.72 + 16 * k, pad = 8 * k, e = d + 34 * k;
        var spots = [[q.pt[0] + d, q.pt[1] - d - h], [q.pt[0] - d - w, q.pt[1] - d - h], [q.pt[0] + d, q.pt[1] + d], [q.pt[0] - d - w, q.pt[1] + d], [q.pt[0] - w / 2, q.pt[1] - q.r - 22 * k - h], [q.pt[0] - w / 2, q.pt[1] + q.r + 22 * k], [q.pt[0] + e, q.pt[1] - e - h], [q.pt[0] - e - w, q.pt[1] - e - h], [q.pt[0] + e, q.pt[1] + e], [q.pt[0] - e - w, q.pt[1] + e]];
        var b = null;
        for (var i = 0; i < spots.length && !b; i++) {
          var x = spots[i][0], y = spots[i][1];
          if (x < box.x || x + w > box.x + box.w || y < box.y || y + h > box.y + box.h) continue;
          if (placed.some(function (o) { return x < o.x + o.w + pad && x + w + pad > o.x && y < o.y + o.h + pad && y + h + pad > o.y; })) continue;
          if (rows.some(function (o) { return o.pt && o.pt[0] + o.r > x && o.pt[0] - o.r < x + w && o.pt[1] + o.r > y && o.pt[1] - o.r < y + h; })) continue;
          b = { x: x, y: y, w: w, h: h };
        }
        if (!b) return;
        placed.push(b);
        var ax = b.x < q.pt[0] ? b.x + w - h / 2 : b.x + h / 2, ay = b.y < q.pt[1] ? b.y + h : b.y;
        labs += M.part("labels", { at: q.at + 0.35, in: "pop", origin: b.x < q.pt[0] ? "bottom-right" : "bottom-left", out: "fade", box: b },
          $.line(q.pt[0], q.pt[1], ax, ay, { stroke: c.fg, sw: 2 * k }),
          $.rect(b.x, b.y, w, h, { r: h / 2, fill: c.surface, stroke: c.line, sw: 1.5 * k }),
          $.text(q.name, Object.assign({}, lf, { x: b.x + 18 * k, y: midY($, lf, b.y + h / 2), fill: c.fg })),
          $.text(val, Object.assign({}, vf, { x: b.x + w - 18 * k, y: midY($, vf, b.y + h / 2), anchor: "end", fill: readable($, c.accent, c.surface) })));
      });
      return s + labs;
    },
  });
}

/**
 * Routes between cities on a country's regions: mapOf(box) → the map fitted to a box, set its name ("us",
 * "india") for the cities. Each route is an arc bowing north, as heavy as its value, a dot riding it once it is drawn.
 */
function flowMap($, M, t, p, mapOf, set, credit) {
  var c = $.c, k = $.k;
  var routes = (p.routes || []).map(function (r) { return { from: String(r.from), to: String(r.to), v: Number(r.value) || 0, a: cityOf(set, r.from), b: cityOf(set, r.to) }; }).filter(function (q) { return q.a && q.b; }).sort(function (x, y) { return y.v - x.v; });
  var hi = routes.length ? routes[0].v || 1 : 1, fit = mapOf({ x: 0, y: 0, w: 1000, h: 1000 }).box;
  return mapChart($, M, t, p, {
    aspect: fit.w / fit.h, legend: null, credit: credit, rows: routes.map(function (q) { return { name: q.from + " to " + q.to, value: q.v }; }),
    draw: function (box, tin) {
      var m = mapOf(box), seen = {}, order = [], arcs = "", riders = "", pins = "", s = plainLand($, M, m, box, tin);
      routes.forEach(function (q, i) {
        var A0 = m.project(q.a[0], q.a[1]), B0 = m.project(q.b[0], q.b[1]), dx = B0[0] - A0[0], dy = B0[1] - A0[1], len = Math.sqrt(dx * dx + dy * dy) || 1;
        var nx = -dy / len, ny = dx / len;
        if (ny > 0) { nx = -nx; ny = -ny; }
        var cx = (A0[0] + B0[0]) / 2 + nx * len * 0.22, cy = (A0[1] + B0[1]) / 2 + ny * len * 0.22;
        var at = tin + 0.8 + i * Math.min(0.28, 2.4 / routes.length), g = $.E.inOut2($.seg(t, at, at + 0.9)), sw = (2.5 + 6.5 * (q.v / hi)) * k;
        if (!seen[q.from]) { seen[q.from] = { pt: A0, at: at, name: q.from }; order.push(seen[q.from]); }
        if (!seen[q.to]) { seen[q.to] = { pt: B0, at: at + 0.75, name: q.to }; order.push(seen[q.to]); }
        if (g <= 0) return;
        arcs += $.path("M" + $.fx(A0[0]) + " " + $.fx(A0[1]) + "Q" + $.fx(cx) + " " + $.fx(cy) + " " + $.fx(B0[0]) + " " + $.fx(B0[1]), { stroke: c.accent, sw: sw, draw: g, op: 0.82 });
        if (g >= 1) {
          var u = ((t - at - 0.9) * 0.42 + i * 0.37) % 1, e = 1 - u;
          riders += $.circle(e * e * A0[0] + 2 * e * u * cx + u * u * B0[0], e * e * A0[1] + 2 * e * u * cy + u * u * B0[1], sw * 0.5 + 3 * k, { fill: c.fg, op: Math.min(1, u * 8, e * 8) });
        }
      });
      s += M.part("highlights", { at: tin + 0.7, in: "none", out: "fade" }, arcs + riders);
      // The cities: a pin each, and a name beside it where it clears the frame and the names already set.
      var placed = [], lf = Object.assign({}, $.font("display"), { size: 21 * k });
      order.forEach(function (q) {
        var f = t >= q.at ? $.pop(t, q.at) : 0;
        if (f <= 0) return;
        pins += $.circle(q.pt[0], q.pt[1], 7 * k * f, { fill: c.bg, stroke: c.fg, sw: 3 * k });
        var w = $.measure(q.name, lf) + 22 * k, h = lf.size * 1.6, pad = 4 * k;
        var spots = [[q.pt[0] + 12 * k, q.pt[1] + 8 * k], [q.pt[0] - 12 * k - w, q.pt[1] + 8 * k], [q.pt[0] + 12 * k, q.pt[1] - 8 * k - h], [q.pt[0] - 12 * k - w, q.pt[1] - 8 * k - h]];
        for (var i = 0; i < spots.length; i++) {
          var x = spots[i][0], y = spots[i][1];
          if (x < box.x || x + w > box.x + box.w || y < box.y || y + h > box.y + box.h) continue;
          if (placed.some(function (o) { return x < o.x + o.w + pad && x + w + pad > o.x && y < o.y + o.h + pad && y + h + pad > o.y; })) continue;
          placed.push({ x: x, y: y, w: w, h: h });
          pins += $.g({ op: $.fadeIn(t, q.at + 0.1, 0.3) }, $.rect(x, y, w, h, { r: h / 2, fill: c.surface, stroke: c.line, sw: 1.5 * k }), $.text(q.name, Object.assign({}, lf, { x: x + w / 2, y: midY($, lf, y + h / 2), anchor: "middle", fill: c.fg })));
          break;
        }
      });
      return s + M.part("labels", { at: tin + 0.7, in: "none", out: "fade" }, pins);
    },
  });
}
