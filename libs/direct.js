// Volito Direct — the director's kit. A library graphic is a finished shot; this is what a shot is made with, so
// a scene someone writes is staged as freely as one that ships: a lit ground, a camera that frames any box and
// travels between framings, boxes to lay a frame out in, any value keyed over time on any ease, any element
// posed, moved along a path or carried from one place to another, headlines and copy set by measurement, and
// the furniture of a product on screen (a window, a pointer, a field, a bubble, a timeline).
//
//   function frame(t, $) {
//     const D = direct($, t);
//     const [left, right] = D.cols(D.safe, [5, 7], 64 * D.k);
//     const head = D.headline("Say the edit. *It is cut.*", { box: left, align: "left" });
//     const win = D.window(right, { title: "Untitled" });
//     const cam = D.camera([{ box: D.frame }, { at: 2.4, box: win.box, pad: 0.04, dur: 1.1 }]);
//     return D.stage({ light: [0.7, 0.3] }) + cam.wrap(head.draw({ at: 0.2 }), D.pose({ y: [[0.3, 80], [1, 0, "expo"]], op: [[0.3, 0], [0.6, 1]] }, win.m));
//   }
//
// One global, `direct`; everything else is on what it returns. Pure functions of t and of the brand.
function direct($, t) {
  var W = $.W, H = $.H, k = $.k, c = $.c, brand = $.style && $.style.motion;
  var M = motion($, t);
  var D = { W: W, H: H, k: k, t: t, dur: $.dur, M: M };
  var n5 = function (v) { return String(Math.round(v * 1e5) / 1e5); };
  var join = function (args, from) { var s = ""; for (var i = from; i < args.length; i++) { var a = args[i]; s += Array.isArray(a) ? a.join("") : a == null || a === false ? "" : String(a); } return s; };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var bare = !!($.data && $.data.__bare);
  // A directed scene draws under cameras and poses: where a line of text is drawn is not where it is seen, so the
  // runtime's from-where-it-is-drawn check is stood down and the layout audit (which reads the finished frame) judges.
  if (typeof $.space === "function") $.space({ x: -1e7, y: -1e7, w: 2e7, h: 2e7 });

  // ———————————————————————————————————————————————————————————— time

  /** A time as given: seconds into the scene, or (negative) back from its end. */
  var timeOf = function (v) { v = Number(v); return v < 0 ? $.dur + v : v; };
  D.time = timeOf;

  /** Eased progress 0–1 through [a, b]: any ease the kit knows ("out", "inOut", "expo", "back", "bouncy", "spring(2.4, 7)", "cubic(.2,.8,.2,1)", "steps(6)"). */
  D.p = function (a, b, ease) {
    a = timeOf(a); b = timeOf(b);
    if (t <= a) return 0;
    return mmProgress(t - a, Math.max(0.001, b - a), mmEase(ease || "out", brand));
  };

  var mixVal = function (a, b, e) {
    if (typeof a === "number" && typeof b === "number") return a + (b - a) * e;
    if (Array.isArray(a) && Array.isArray(b)) return a.map(function (v, i) { return b[i] === undefined ? v : mixVal(v, b[i], e); });
    if (typeof a === "string" && typeof b === "string" && a.charAt(0) === "#" && b.charAt(0) === "#") return $.mix(a, b, clamp(e, 0, 1));
    if (a && b && typeof a === "object" && typeof b === "object") { var o = {}; for (var key in b) o[key] = a[key] === undefined ? b[key] : mixVal(a[key], b[key], e); return o; }
    return e < 0.5 ? a : b;
  };
  var keyList = function (keys) {
    var list = [];
    for (var i = 0; i < keys.length; i++) {
      var q = keys[i];
      if (Array.isArray(q)) list.push({ t: timeOf(q[0]), v: q[1], ease: q[2] });
      else if (q && typeof q === "object") list.push({ t: timeOf(q.t === undefined ? q.at : q.t), v: q.v === undefined ? q.value : q.v, ease: q.ease });
    }
    return list.filter(function (q) { return isFinite(q.t); }).sort(function (a, b) { return a.t - b.t; });
  };
  /**
   * A value over time, from keys [[time, value, ease], …]: a number, a list of numbers (a point, a box as
   * [x, y, w, h]), an object of numbers (a box) or a "#hex" colour. A key's ease is how the value arrives at it
   * ("inOut" unless given); a spring overshoots and settles. Before the first key it is the first value, after
   * the last the last. Times are scene seconds; negative counts back from the end.
   */
  D.tween = function (keys, ease, at) {
    var tt = at === undefined ? t : at;
    var list = keyList(keys || []);
    if (!list.length) return 0;
    if (tt <= list[0].t) return list[0].v;
    for (var i = list.length - 1; i >= 1; i--) {
      var a = list[i - 1], b = list[i];
      if (tt < a.t) continue;
      var es = mmEase(b.ease || ease || "inOut", brand), span = Math.max(0.001, b.t - a.t);
      // A spring keeps settling past its key (only the last one: a later key takes over from where it is).
      if (tt >= b.t && !(es.spring && i === list.length - 1)) return b.v;
      return mixVal(a.v, b.v, mmProgress(tt - a.t, span, es));
    }
    return list[list.length - 1].v;
  };
  var val = function (x, d, ease) { return x === undefined || x === null ? d : typeof x === "number" ? x : Array.isArray(x) ? D.tween(x, ease) : d; };

  /** The delay of item i of n: each (0.06 s) apart, from "start" | "end" | "center" | "edges" | "random". */
  D.stagger = function (i, n, o) {
    o = typeof o === "number" ? { each: o } : o || {};
    var each = o.total && n > 1 ? o.total / (n - 1) : o.each === undefined ? 0.06 : o.each, from = o.from || "start", mid = (n - 1) / 2, r = i;
    if (from === "end") r = n - 1 - i;
    else if (from === "center") r = Math.abs(i - mid);
    else if (from === "edges") r = mid - Math.abs(i - mid);
    else if (from === "random") r = Math.floor(mmHash(i * 1.31 + (o.seed || 1) * 7.7) * n);
    return r * each;
  };

  /**
   * Named moments laid end to end: D.seq({ title: 1.2, type: 1.8, send: 0.6, answer: 2.4 }, 0.2) → { title: 0.2,
   * type: 1.4, send: 3.2, answer: 3.8, end: 6.2, len: { … } }. A film retimes one with the scene's "beats".
   */
  D.seq = function (steps, start) {
    var out = { len: {} }, at = start || 0;
    var names = Array.isArray(steps) ? steps.map(function (s) { return s[0]; }) : Object.keys(steps);
    names.forEach(function (name, i) {
      var len = Array.isArray(steps) ? steps[i][1] : steps[name];
      var b = $.beat(name, NaN);
      if (isFinite(b)) at = b;
      out[name] = at; out.len[name] = len;
      at += len;
    });
    out.end = at;
    return out;
  };

  /** A sine between -1 and 1 that repeats every `period` s: for things that never sit quite still. */
  D.wave = function (period, phase) { return Math.sin(((t / (period || 3)) + (phase || 0)) * 2 * Math.PI); };

  // ———————————————————————————————————————————————————————————— boxes

  D.frame = { x: 0, y: 0, w: W, h: H };
  var sa = safeArea($);
  /** The title-safe box (clear of the platforms' buttons on 9:16); .wide, .tall and .square say the frame's shape. */
  D.safe = { x: sa.x, y: sa.y, w: sa.w, h: sa.h };
  D.wide = sa.wide; D.tall = sa.tall; D.square = sa.square;

  D.box = function (x, y, w, h) { return { x: x, y: y, w: w, h: h }; };
  /** A box from % of the frame: D.pct(50, 10, 44, 80). */
  D.pct = function (x, y, w, h) { return { x: (W * x) / 100, y: (H * y) / 100, w: (W * w) / 100, h: (H * h) / 100 }; };
  /** A box shrunk by m on every side (or mx and my). */
  D.inset = function (b, mx, my) { if (my === undefined) my = mx; return { x: b.x + mx, y: b.y + my, w: Math.max(0, b.w - 2 * mx), h: Math.max(0, b.h - 2 * my) }; };
  var cut = function (b, parts, gap, across) {
    var list = typeof parts === "number" ? Array.from({ length: parts }, function () { return 1; }) : parts, sum = 0, out = [], i;
    gap = gap || 0;
    for (i = 0; i < list.length; i++) sum += list[i];
    var room = (across ? b.w : b.h) - gap * (list.length - 1), at = across ? b.x : b.y;
    for (i = 0; i < list.length; i++) {
      var size = (room * list[i]) / sum;
      out.push(across ? { x: at, y: b.y, w: size, h: b.h } : { x: b.x, y: at, w: b.w, h: size });
      at += size + gap;
    }
    return out;
  };
  /** A box cut into columns by weight: D.cols(b, [5, 7], gap) → two boxes, 5/12 and 7/12 wide. A number is that many equal ones. */
  D.cols = function (b, parts, gap) { return cut(b, parts, gap, true); };
  /** A box cut into rows by weight. */
  D.rows = function (b, parts, gap) { return cut(b, parts, gap, false); };
  /** A grid of equal cells, row by row. */
  D.grid = function (b, nc, nr, gap, gapY) {
    var out = [];
    cut(b, nr, gapY === undefined ? gap : gapY, false).forEach(function (row) { cut(row, nc, gap, true).forEach(function (cell) { out.push(cell); }); });
    return out;
  };
  /** A w × h box set inside b: ax, ay 0–1 say where (0.5, 0.5 is the middle). */
  D.place = function (b, w, h, ax, ay) { return { x: b.x + (b.w - w) * (ax === undefined ? 0.5 : ax), y: b.y + (b.h - h) * (ay === undefined ? 0.5 : ay), w: w, h: h }; };
  /** The biggest box of a shape (ratio = w / h) that fits inside b ("contain") or the smallest that covers it ("cover"). */
  D.fit = function (b, ratio, mode, ax, ay) {
    var wide = b.w / b.h > ratio, w, h;
    if ((mode === "cover") !== wide) { h = b.h; w = h * ratio; } else { w = b.w; h = w / ratio; }
    return D.place(b, w, h, ax, ay);
  };
  D.center = function (b) { return [b.x + b.w / 2, b.y + b.h / 2]; };
  /** The box round several boxes. */
  D.union = function () {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (var i = 0; i < arguments.length; i++) { var b = arguments[i]; if (!b) continue; x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };
  /** A box p of the way from a to b. */
  D.lerpBox = function (a, b, p) { return { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p, w: a.w + (b.w - a.w) * p, h: a.h + (b.h - a.h) * p }; };

  var pivotOf = function (o) {
    if (isFinite(o.ox) && isFinite(o.oy)) return [o.ox, o.oy];
    var b = o.box;
    if (!b) return [W / 2, H / 2];
    var g = String(o.origin || "center"), x = b.x + b.w / 2, y = b.y + b.h / 2;
    if (/left/.test(g)) x = b.x;
    if (/right/.test(g)) x = b.x + b.w;
    if (/top/.test(g)) y = b.y;
    if (/bottom/.test(g)) y = b.y + b.h;
    return [x, y];
  };

  // ———————————————————————————————————————————————————————————— elements in motion

  var blurFilter = function (std) {
    if (!D._fid) D._fid = $.uid("dfb");
    var q = Math.round(Math.min(80, std) * 2) / 2, id = D._fid + "_" + String(q).replace(".", "_");
    if (!D._defs) D._defs = {};
    if (!D._defs[id]) { D._defs[id] = 1; $.def('<filter id="' + id + '" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="' + q + '"/></filter>'); }
    return id;
  };
  /** The first change in a track: when it starts and by how much. */
  var firstMove = function (x) {
    if (!Array.isArray(x)) return null;
    var list = keyList(x);
    for (var i = 1; i < list.length; i++) if (typeof list[i].v === "number" && typeof list[i - 1].v === "number" && Math.abs(list[i].v - list[i - 1].v) > 1e-6) return { at: list[i - 1].t, by: list[i].v - list[i - 1].v };
    return null;
  };
  /**
   * Any markup, posed: x, y (px), s, sx, sy (scale), r (degrees), skx, op (opacity), blur (px) — each a number or
   * keys [[time, value, ease], …]. It turns and scales about ox, oy, or about its box (origin "center" | "top-left"
   * …), or the middle of the frame. clip is a box (or keys of boxes) it is seen through, clipR its corner radius.
   * The sound design hears its first move (sound: false for silence, or "pop" | "whoosh" | "fade").
   */
  D.pose = function (o) {
    o = o || {};
    var kids = join(arguments, 1);
    if (!kids) return "";
    var e = o.ease;
    var x = val(o.x, 0, e), y = val(o.y, 0, e), s = val(o.s, 1, e), sx = val(o.sx, 1, e) * s, sy = val(o.sy, 1, e) * s, r = val(o.r, 0, e), skx = val(o.skx, 0, e), op = clamp(val(o.op, 1, e), 0, 1), bl = Math.max(0, val(o.blur, 0, e));
    if (o.sound !== false) {
      var mx = firstMove(o.x), my = firstMove(o.y), ms = firstMove(o.s), mo = firstMove(o.op), kind = o.sound;
      if ((mx || my) && kind !== "pop" && kind !== "fade") $.enter(t, Math.min(mx ? mx.at : Infinity, my ? my.at : Infinity), { dx: mx ? Math.abs(mx.by) : 0, dy: my ? Math.abs(my.by) : 0 });
      else if ((ms && kind !== "fade") || kind === "pop") $.pop(t, ms ? ms.at : mo ? mo.at : 0);
      else if (mo && mo.by > 0) $.fadeIn(t, mo.at);
    }
    if (op <= 0.002 || Math.abs(sx) < 1e-4 || Math.abs(sy) < 1e-4) return "";
    var pv = pivotOf(o), tf = "";
    if (x || y) tf += "translate(" + n5(x) + " " + n5(y) + ") ";
    if (r || skx || sx !== 1 || sy !== 1) {
      tf += "translate(" + n5(pv[0]) + " " + n5(pv[1]) + ") ";
      if (r) tf += "rotate(" + n5(r) + ") ";
      if (skx) tf += "skewX(" + n5(skx) + ") ";
      if (sx !== 1 || sy !== 1) tf += "scale(" + n5(sx) + " " + n5(sy) + ") ";
      tf += "translate(" + n5(-pv[0]) + " " + n5(-pv[1]) + ")";
    }
    var m = tf ? '<g transform="' + tf.trim() + '">' + kids + "</g>" : kids;
    if (bl > 0.3) m = '<g filter="url(#' + blurFilter(bl) + ')">' + m + "</g>";
    if (o.clip) {
      // A box, a box as [x, y, w, h], or keys of either.
      var keyed = Array.isArray(o.clip) && o.clip.length > 0 && typeof o.clip[0] === "object";
      var cb = keyed ? D.tween(o.clip, e) : o.clip;
      if (Array.isArray(cb)) cb = { x: cb[0], y: cb[1], w: cb[2], h: cb[3] };
      if (!(cb.w > 0.01 && cb.h > 0.01)) return "";
      m = $.clip(cb.x, cb.y, cb.w, cb.h, val(o.clipR, 0, e), m);
    }
    return op < 0.999 ? '<g opacity="' + n5(op) + '">' + m + "</g>" : m;
  };

  /**
   * Markup drawn at box `from`, carried p of the way to box `to`: a card that grows into the window, a logo that
   * travels to its corner. It keeps its shape (fitted inside `to`); o.stretch lets it take the box's shape.
   */
  D.morph = function (from, to, p, markup, o) {
    o = o || {};
    if (!markup) return "";
    var b = D.lerpBox(from, to, p), sx = b.w / Math.max(1e-6, from.w), sy = b.h / Math.max(1e-6, from.h), dx = b.x, dy = b.y;
    if (!o.stretch) { var s = Math.min(sx, sy); dx += (b.w - from.w * s) / 2; dy += (b.h - from.h * s) / 2; sx = sy = s; }
    return '<g transform="translate(' + n5(dx) + " " + n5(dy) + ") scale(" + n5(sx) + " " + n5(sy) + ") translate(" + n5(-from.x) + " " + n5(-from.y) + ')">' + markup + "</g>";
  };

  /** A smooth curve through points, as path data (for $.path, to draw a route on). */
  D.curve = function (pts, close) { return $.smooth(pts, !!close); };
  /**
   * The place p (0–1) of the way along a route through points, by distance: [x, y, angle°]. o.smooth (true) rounds
   * the corners. Anything can ride it: D.pose({ x: q[0], y: q[1], r: q[2] }, …).
   */
  D.along = function (pts, p, o) {
    o = o || {};
    var line = pts;
    if (o.smooth !== false && pts.length > 2) {
      line = [];
      for (var i = 0; i < pts.length - 1; i++) {
        var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
        for (var j = 0; j < 12; j++) {
          var u = j / 12, u2 = u * u, u3 = u2 * u;
          line.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * u + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u3), 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3)]);
        }
      }
      line.push(pts[pts.length - 1]);
    }
    var total = 0, segs = [], n;
    for (n = 1; n < line.length; n++) { var d = Math.hypot(line[n][0] - line[n - 1][0], line[n][1] - line[n - 1][1]); segs.push(d); total += d; }
    if (!segs.length) return [line[0] ? line[0][0] : 0, line[0] ? line[0][1] : 0, 0];
    var want = clamp(p, 0, 1) * total;
    for (n = 0; n < segs.length; n++) {
      if (want <= segs[n] || n === segs.length - 1) {
        var f = segs[n] ? want / segs[n] : 0, a = line[n], b = line[n + 1];
        return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI];
      }
      want -= segs[n];
    }
    return [line[line.length - 1][0], line[line.length - 1][1], 0];
  };

  /** A named part on the motion kit (every move, mood and seed, and a film's "motion" for this scene, reach it). */
  D.part = function () { return M.part.apply(M, arguments); };
  /** Text as a named part: the kit's M.text (split by lines, words or letters, any move). */
  D.text = function () { return M.text.apply(M, arguments); };

  // ———————————————————————————————————————————————————————————— the camera

  /**
   * A camera over everything it wraps. shots: [{ box, pad }, { at: 2.4, box, pad: 0.05, dur: 1.1, ease: "inOut" },
   * { at: 6, zoom: 1, center: [x, y] }] — the first is where it starts; each later one starts moving at `at` and
   * arrives `dur` (0.9 s) later. A shot frames a box (pad is the margin round it, as a share of the box) or names a
   * zoom and a centre. drift (0.01 = 1 % a second) keeps a held shot creeping in; roll is degrees.
   * Returns { z, cx, cy, view, wrap(…markup), layer(depth, …markup), point([x, y]), box(b) }: wrap draws what the
   * camera sees, layer the same from further back (depth 0 = fixed to the lens … 1 = with the subject), and
   * point / box say where a place in the scene is on screen (for a label or a pointer drawn outside the camera).
   */
  D.camera = function (shots, o) {
    o = o || {};
    var views = (shots || []).map(function (sh) {
      var z, cx, cy;
      if (sh.box) {
        var pad = sh.pad === undefined ? 0.06 : sh.pad;
        z = Math.min(W / Math.max(1, sh.box.w * (1 + 2 * pad)), H / Math.max(1, sh.box.h * (1 + 2 * pad))) * (sh.zoom || 1);
        cx = sh.box.x + sh.box.w / 2; cy = sh.box.y + sh.box.h / 2;
      } else { z = sh.zoom || 1; cx = sh.center ? sh.center[0] : W / 2; cy = sh.center ? sh.center[1] : H / 2; }
      if (sh.maxZoom) z = Math.min(z, sh.maxZoom);
      return { at: timeOf(sh.at || 0), dur: sh.dur === undefined ? 0.9 : Math.max(0.01, sh.dur), ease: sh.ease || "inOut", z: z, cx: cx, cy: cy, roll: sh.roll || 0, drift: sh.drift || 0 };
    }).sort(function (a, b) { return a.at - b.at; });
    if (!views.length) views = [{ at: 0, dur: 0.01, ease: "inOut", z: 1, cx: W / 2, cy: H / 2, roll: 0, drift: 0 }];
    var viewAt = function (i, time) {
      var v = views[i], target = { z: v.z * (1 + v.drift * Math.max(0, time - (i ? v.at : 0))), cx: v.cx, cy: v.cy, roll: v.roll };
      if (i === 0) return target;
      var es = mmEase(v.ease, brand), e = mmProgress(time - v.at, v.dur, es);
      if (time >= v.at + v.dur && !es.spring) return target;
      var from = viewAt(i - 1, v.at);
      return { z: Math.exp(Math.log(from.z) + (Math.log(target.z) - Math.log(from.z)) * e), cx: from.cx + (target.cx - from.cx) * e, cy: from.cy + (target.cy - from.cy) * e, roll: from.roll + (target.roll - from.roll) * e };
    };
    var cur = 0;
    for (var i = 1; i < views.length; i++) if (t >= views[i].at) cur = i;
    var v = viewAt(cur, t);
    // Every move is heard as it starts: further and closer are both travel.
    if (o.sound !== false) for (var j = 1; j < views.length; j++) {
      var a = viewAt(j - 1, views[j].at), b = views[j], travel = Math.hypot((b.cx - a.cx) * a.z, (b.cy - a.cy) * a.z) + Math.abs(Math.log(b.z / a.z)) * 400 * k;
      if (travel > 30 * k) $.enter(t, b.at, { dx: Math.min(700, travel), dy: 0 });
    }
    var tfOf = function (q) { return "translate(" + n5(W / 2) + " " + n5(H / 2) + ") " + (q.roll ? "rotate(" + n5(q.roll) + ") " : "") + "scale(" + n5(q.z) + ") translate(" + n5(-q.cx) + " " + n5(-q.cy) + ")"; };
    var still = Math.abs(v.z - 1) < 1e-6 && Math.abs(v.cx - W / 2) < 1e-4 && Math.abs(v.cy - H / 2) < 1e-4 && !v.roll;
    var cam = { z: v.z, cx: v.cx, cy: v.cy, roll: v.roll };
    cam.view = { x: v.cx - W / 2 / v.z, y: v.cy - H / 2 / v.z, w: W / v.z, h: H / v.z };
    cam.wrap = function () { var kids = join(arguments, 0); return !kids ? "" : still ? kids : '<g transform="' + tfOf(v) + '">' + kids + "</g>"; };
    cam.layer = function (depth) {
      var kids = join(arguments, 1), d = clamp(depth, 0, 1);
      if (!kids) return "";
      var q = { z: Math.exp(Math.log(v.z) * d), cx: W / 2 + (v.cx - W / 2) * d, cy: H / 2 + (v.cy - H / 2) * d, roll: v.roll * d };
      return '<g transform="' + tfOf(q) + '">' + kids + "</g>";
    };
    cam.point = function (p) {
      var x = (p[0] - v.cx) * v.z, y = (p[1] - v.cy) * v.z, a = (v.roll * Math.PI) / 180;
      return [W / 2 + x * Math.cos(a) - y * Math.sin(a), H / 2 + x * Math.sin(a) + y * Math.cos(a)];
    };
    cam.box = function (b) { var p = cam.point([b.x, b.y]); return { x: p[0], y: p[1], w: b.w * v.z, h: b.h * v.z }; };
    return cam;
  };

  // ———————————————————————————————————————————————————————————— the ground

  var radial = function (cx, cy, r, stops) {
    var id = $.uid("dst"), m = '<radialGradient id="' + id + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(cx) + '" cy="' + $.fx(cy) + '" r="' + $.fx(r) + '">';
    for (var i = 0; i < stops.length; i++) m += '<stop offset="' + stops[i][0] + '" stop-color="' + stops[i][1] + '" stop-opacity="' + $.fx(stops[i][2]) + '"/>';
    $.def(m + "</radialGradient>");
    return '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#' + id + ')"/>';
  };
  /**
   * The scene's ground, lit: the brand's ground, one soft light, a dimmer one from the far corner, a quiet layer
   * of depth and darker edges. o: light [x, y] as fractions of the frame (it may be keyed: [[0, [0.3, 0.4]], [4,
   * [0.7, 0.3]]]), tone (the light's colour: the accent), strength (1), reach (0.62 of the long side), depth
   * "rings" | "grid" | "beams" | "arcs" | "none", rim false for no second light, vignette (1). A scene placed in a
   * film "bare" draws none of it.
   */
  D.stage = function (o) {
    if (bare) return "";
    o = o || {};
    var day = $.style.mode === "light";
    var lp = o.light ? (Array.isArray(o.light[0]) ? D.tween(o.light) : o.light) : [0.5, 0.42];
    var lx = lp[0] * W, ly = lp[1] * H, tone = o.tone || c.accent, st = o.strength === undefined ? 1 : o.strength;
    var R = Math.max(W, H) * (o.reach || 0.62);
    var s = $.panel(0, { box: { x: 0, y: 0, w: W, h: H }, glow: false, grid: false });
    if (day) s += radial(lx, ly, R, [[0, tone, 0.2 * st], [0.5, tone, 0.07 * st], [1, tone, 0]]) + radial(lx, ly, R * 0.5, [[0, "#FFFFFF", 0.85 * st], [1, "#FFFFFF", 0]]);
    else s += radial(lx, ly, R, [[0, tone, 0.42 * st], [0.4, tone, 0.16 * st], [1, tone, 0]]);
    if (o.rim !== false) s += radial(lx > W / 2 ? -W * 0.05 : W * 1.05, ly > H / 2 ? -H * 0.1 : H * 1.1, R * 0.75, [[0, typeof o.rim === "string" ? o.rim : tone, (day ? 0.1 : 0.2) * st], [1, typeof o.rim === "string" ? o.rim : tone, 0]]);
    var depth = o.depth || "rings", ink = $.rgba(c.fg, day ? 0.07 : 0.075), i;
    if (depth === "rings") {
      for (i = 1; i <= 6; i++) s += '<circle cx="' + $.fx(lx) + '" cy="' + $.fx(ly) + '" r="' + $.fx(R * 0.17 * i) + '" fill="none" stroke="' + $.rgba(c.fg, (day ? 0.075 : 0.085) * (1 - i / 8)) + '" stroke-width="' + $.fx(1.5 * k) + '"/>';
    } else if (depth === "grid") {
      var hy = H * (o.horizon || 0.6), vx = W / 2;
      for (i = 0; i <= 14; i++) { var bx = W * (-0.6 + (2.2 * i) / 14); s += '<line x1="' + $.fx(vx + (bx - vx) * 0.04) + '" y1="' + $.fx(hy + (H - hy) * 0.04) + '" x2="' + $.fx(bx) + '" y2="' + H + '" stroke="' + ink + '" stroke-width="' + $.fx(1.5 * k) + '"/>'; }
      for (i = 1; i <= 9; i++) { var q = Math.pow(i / 9, 1.9), y = hy + (H - hy) * q; s += '<line x1="0" y1="' + $.fx(y) + '" x2="' + W + '" y2="' + $.fx(y) + '" stroke="' + $.rgba(c.fg, (day ? 0.08 : 0.09) * (0.25 + 0.75 * q)) + '" stroke-width="' + $.fx(1.5 * k) + '"/>'; }
    } else if (depth === "beams") {
      var bid = $.uid("dbm");
      $.def('<linearGradient id="' + bid + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + c.fg + '" stop-opacity="0"/><stop offset="0.5" stop-color="' + c.fg + '" stop-opacity="' + (day ? 0.05 : 0.06) + '"/><stop offset="1" stop-color="' + c.fg + '" stop-opacity="0"/></linearGradient>');
      var L = Math.hypot(W, H);
      for (i = 0; i < 3; i++) s += '<rect x="' + $.fx(lx - L * 0.09 + (i - 1) * L * 0.24) + '" y="' + $.fx(-L * 0.3) + '" width="' + $.fx(L * (0.1 + 0.05 * i)) + '" height="' + $.fx(L * 1.6) + '" fill="url(#' + bid + ')" transform="rotate(24 ' + $.fx(lx) + " " + $.fx(ly) + ')"/>';
    } else if (depth === "arcs") {
      var m = Math.min(W, H);
      s += '<circle cx="' + $.fx(W * 0.94) + '" cy="' + $.fx(H * 0.06) + '" r="' + $.fx(m * 0.42) + '" fill="none" stroke="' + $.rgba(c.accent, day ? 0.22 : 0.3) + '" stroke-width="' + $.fx(2 * k) + '"/>';
      s += '<circle cx="' + $.fx(W * 0.94) + '" cy="' + $.fx(H * 0.06) + '" r="' + $.fx(m * 0.3) + '" fill="none" stroke="' + ink + '" stroke-width="' + $.fx(1.5 * k) + '"/>';
      s += '<circle cx="' + $.fx(W * 0.04) + '" cy="' + $.fx(H * 0.98) + '" r="' + $.fx(m * 0.5) + '" fill="none" stroke="' + $.rgba(c.accent2, day ? 0.2 : 0.22) + '" stroke-width="' + $.fx(2 * k) + '"/>';
    }
    var vg = o.vignette === undefined ? 1 : o.vignette;
    if (vg > 0) {
      var vid = $.uid("dvg");
      $.def('<radialGradient id="' + vid + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(W / 2) + '" cy="' + $.fx(H / 2) + '" r="' + $.fx(Math.hypot(W, H) * 0.56) + '"><stop offset="0.5" stop-color="' + (day ? c.ink : "#000000") + '" stop-opacity="0"/><stop offset="1" stop-color="' + (day ? c.ink : "#000000") + '" stop-opacity="' + $.fx((day ? 0.09 : 0.5) * vg) + '"/></radialGradient>');
      s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#' + vid + ')"/>';
    }
    return M.part("ground", { "in": "none", out: "none", vary: false }, s);
  };

  // ———————————————————————————————————————————————————————————— type

  var alignX = function (b, align) { return align === "center" ? b.x + b.w / 2 : align === "right" ? b.x + b.w : b.x; };
  var alignY = function (b, h, valign) { return valign === "top" ? b.y : valign === "bottom" ? b.y + b.h - h : b.y + (b.h - h) / 2; };

  /**
   * A headline set by measurement: the biggest size (≤ o.size, 120) that keeps it to o.lines (2) lines inside its
   * width, a run marked *like this* in the brand's accent. Give it a box (align "left" | "center" | "right",
   * valign "top" | "middle" | "bottom") or x, y and anchor. Returns { lines, size, box, word(text) → that word's
   * box, draw({ at, in, stagger, dur, distance, ease, name }) → markup, word by word, end(at) → when the last word
   * has landed, m → the markup with no motion }.
   */
  D.headline = function (str, o) {
    o = o || {};
    var disp = $.font(o.role || "display"), acc = $.font("accent") || disp, b = o.box;
    var none = acc.family === "Playfair Display" && disp.family !== "Playfair Display";
    var same = none || (acc.family === disp.family && !!acc.italic === !!disp.italic && acc.weight === disp.weight);
    var bump = acc.family === disp.family ? 1 : 1.1;
    var words = [], accent = false, tight = false;
    String(str == null ? "" : str).split(/(\*)/).forEach(function (run) {
      if (run === "*") { accent = !accent; return; }
      if (!run) return;
      var first = true, startsTight = !/^\s/.test(run);
      run.split(/\s+/).filter(Boolean).forEach(function (w) { words.push({ text: w, accent: accent, glue: first && tight && startsTight && words.length > 0 }); first = false; });
      tight = !/\s$/.test(run);
    });
    var lh = o.lh || 1.04, maxLines = o.lines || (b ? 4 : 2), maxW = o.maxW || (b ? b.w : W * 0.86), maxH = b ? b.h : Infinity;
    var accentInk = o.accent || readable($, c.accent, $.mix(c.bg, c.accent, 0.4), 3.4);
    var build = function (size) {
      var base = Object.assign({}, disp, { size: size, ls: o.ls === undefined ? -0.035 : o.ls });
      if (o.weight) base.weight = o.weight;
      var af = same ? Object.assign({}, base) : Object.assign({}, acc, { size: size * bump, ls: -0.01 });
      var space = size * 0.24, lines = [], cur = null;
      words.forEach(function (w) {
        var text = w.accent ? w.text : $.case(w.text), font = w.accent ? af : base, ww = $.measure(text, font);
        if (!cur || (!w.glue && cur.w + space + ww > maxW)) { cur = { w: 0, words: [] }; lines.push(cur); }
        var x = cur.words.length ? cur.w + (w.glue ? size * 0.02 : space) : 0;
        cur.words.push({ text: text, x: x, w: ww, font: font, fill: w.accent ? accentInk : (o.fill || c.fg), accent: w.accent });
        cur.w = x + ww;
      });
      return { lines: lines, size: size };
    };
    var size = o.size || 120 * k, min = o.min || size * 0.34, lay = build(size);
    var hOf = function (l) { return l.size * (1 + (l.lines.length - 1) * lh); };
    var fits = function (l) { return l.lines.length <= maxLines && hOf(l) <= maxH && l.lines.every(function (ln) { return ln.w <= maxW; }); };
    while (!fits(lay) && size > min) { size *= 0.95; lay = build(size); }
    var align = o.align || (o.anchor === "start" ? "left" : o.anchor === "end" ? "right" : "center");
    var h = hOf(lay), x0 = b ? alignX(b, align) : o.x === undefined ? W / 2 : o.x, y0 = b ? alignY(b, h, o.valign) : o.y || 0, w = 0, left = Infinity;
    lay.lines.forEach(function (ln, i) {
      var lx = align === "center" ? x0 - ln.w / 2 : align === "right" ? x0 - ln.w : x0;
      ln.y = y0 + i * size * lh; ln.x = lx;
      ln.words.forEach(function (wd) { wd.x += lx; wd.y = ln.y; wd.box = { x: wd.x, y: wd.y, w: wd.w, h: size }; });
      w = Math.max(w, ln.w); left = Math.min(left, lx);
    });
    if (!isFinite(left)) left = x0;
    var out = { lines: lay.lines, size: size, w: w, h: h, x: left, y: y0, box: { x: left, y: y0, w: w, h: h } };
    var each = function (fn) { var i = 0; out.lines.forEach(function (ln) { ln.words.forEach(function (wd) { fn(wd, i++); }); }); return i; };
    out.count = each(function () {});
    out.word = function (text) {
      var bare2 = function (v) { return String(v).toLowerCase().replace(/[\s.,;:!?*"'()\[\]]/g, ""); }, want = bare2(text), hit = null;
      each(function (wd) { if (!hit && bare2(wd.text) === want) hit = wd.box; });
      return hit;
    };
    var glyphs = function (wd) { return $.text(wd.text, Object.assign({}, wd.font, { x: wd.x, y: wd.y, fill: wd.fill })); };
    out.m = ""; each(function (wd) { out.m += glyphs(wd); });
    out.draw = function (mo) {
      mo = mo || {};
      var s = "", at = mo.at || 0, st = mo.stagger === undefined ? 0.07 : mo.stagger;
      each(function (wd, i) { s += M.part(mo.name || "headline", { at: at + i * st, "in": mo["in"] || "rise", dur: mo.dur || 0.55, distance: mo.distance || 28, ease: mo.ease || "out", out: mo.out, outAt: mo.outAt, box: wd.box }, glyphs(wd)); });
      return s;
    };
    out.end = function (at, stagger) { return (at || 0) + Math.max(0, out.count - 1) * (stagger === undefined ? 0.07 : stagger) + 0.55; };
    return out;
  };

  /** A small label: a square in the accent, then tracked capitals in the mono face. o: box + align, or x, y, anchor; size, color, fill. Returns { m, box, w, h }. */
  D.label = function (str, o) {
    o = o || {};
    var size = o.size || 30 * k, f = Object.assign({}, $.font("mono"), { size: size, ls: 0.14, upper: true });
    var text = String(str || ""), tw = $.measure(text.toUpperCase(), f) + f.ls * size * text.length, sq = size * 0.5, gap = size * 0.55, w = sq + gap + tw;
    var align = o.align || (o.anchor === "start" ? "left" : o.anchor === "end" ? "right" : o.box ? "left" : "center");
    var x = o.box ? alignX(o.box, align) : o.x === undefined ? W / 2 : o.x, y = o.box ? alignY(o.box, size, o.valign || "top") : o.y || 0;
    var left = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
    var mid = y + size * (0.8 - faceMetrics($, f.family).cap / 2);
    var m = (o.dot === false ? "" : $.rect(left, mid - sq / 2, sq, sq, { r: sq * 0.2, fill: o.color || c.accent })) + $.text(text, Object.assign({}, f, { x: left + (o.dot === false ? 0 : sq + gap), y: y, fill: o.fill || c.mute }));
    return { m: m, w: w, h: size, x: left, y: y, box: { x: left, y: y, w: w, h: size } };
  };

  /**
   * Running text set in a box: the brand's text face, wrapped to the box (or maxW), aligned. o: box, align,
   * valign, size, weight, lh, lines (most it may take), fill, role. Returns { lines, box, font, m, draw({ at, in,
   * split, stagger, name }) }.
   */
  D.copy = function (str, o) {
    o = o || {};
    var b = o.box, font = Object.assign({}, $.font(o.role || "text"), { size: o.size || 40 * k, lh: o.lh || 1.32 });
    if (o.weight) font.weight = o.weight;
    var maxW = o.maxW || (b ? b.w : W * 0.6), lines = $.wrap(String(str == null ? "" : str), maxW, font);
    if (o.lines && lines.length > o.lines) { lines = lines.slice(0, o.lines); lines[o.lines - 1] = lines[o.lines - 1].replace(/[\s.,;:]+$/, "") + "…"; }
    var align = o.align || "left", h = font.size * (1 + (lines.length - 1) * font.lh), w = widest($, lines, font);
    var x = b ? alignX(b, align) : o.x || 0, y = b ? alignY(b, h, o.valign || "top") : o.y || 0;
    var anchor = align === "center" ? "middle" : align === "right" ? "end" : "start", left = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
    var opts = Object.assign({}, font, { x: x, y: y, anchor: anchor, fill: o.fill || c.mute });
    return {
      lines: lines, font: font, w: w, h: h, box: { x: left, y: y, w: w, h: h }, m: $.text(lines.join("\n"), opts),
      draw: function (mo) { mo = mo || {}; return M.text(mo.name || "copy", Object.assign({ at: mo.at || 0, "in": mo["in"] || "rise", split: mo.split || "lines", stagger: mo.stagger, distance: mo.distance || 18, dur: mo.dur, ease: mo.ease || "out", out: mo.out, outAt: mo.outAt }, opts), lines.join("\n")); }
    };
  };

  /** A number that counts from o.from (0) to `to` over [at, at + dur]: "1,284", with o.dec decimals, o.prefix, o.suffix. */
  D.count = function (to, at, dur, o) {
    o = o || {};
    return $.counter(t, timeOf(at), timeOf(at) + (dur === undefined ? 1.2 : dur), to, { from: o.from || 0, dec: o.dec || 0, prefix: o.prefix || "", suffix: o.suffix || "", "short": !!o["short"] });
  };

  /** The part of `str` typed by now, from `at`, cps (22) characters a second; D.typedEnd(str, at, cps) is when it is all there. */
  D.typed = function (str, at, cps) { return $.typed(t, timeOf(at), String(str), cps || 22); };
  D.typedEnd = function (str, at, cps) { return timeOf(at) + String(str).length / (cps || 22); };
  /** A caret after text that ends at x, on a line of height h whose top is y: it blinks once the typing stops. */
  D.caret = function (x, y, h, o) {
    o = o || {};
    var on = o.solid || Math.floor(t * 2.2) % 2 === 0;
    return on ? $.rect(x + h * 0.08, y + h * 0.08, Math.max(2, h * 0.07), h * 0.9, { fill: o.color || c.accent }) : "";
  };

  // ———————————————————————————————————————————————————————————— furniture

  /**
   * An app window in box b: the brand's card with a title bar (three dots, and an address or a title).
   * o: url, title, r, fill, shadow, dots (false for none), bar (its height). Returns { m, body, bar, box, r }: draw
   * the screen inside body (D.clip keeps it there).
   */
  D.window = function (b, o) {
    o = o || {};
    var bar = o.bar || Math.max(52 * k, Math.min(64 * k, b.h * 0.075)), r = o.r === undefined ? Math.min(22 * k, $.style.radius) : o.r;
    var m = $.rect(b.x, b.y, b.w, b.h, { r: r, fill: o.fill || c.surface, stroke: o.stroke || c.line, sw: 1.5 * k, shadow: o.shadow === undefined ? "lg" : o.shadow });
    if (o.dots !== false) for (var i = 0; i < 3; i++) m += $.circle(b.x + bar * 0.62 + i * bar * 0.42, b.y + bar / 2, bar * 0.13, { fill: $.rgba(c.fg, 0.2) });
    var label = o.url || o.title;
    if (label) {
      var fs = Math.max(26 * k, bar * 0.42), f = Object.assign({}, $.font(o.url ? "mono" : "text"), { size: fs }), tw = Math.min(b.w * 0.6, $.measure(label, f) + fs * 2.4);
      if (o.url) m += $.rect(b.x + b.w / 2 - tw / 2, b.y + bar * 0.14, tw, bar * 0.72, { r: bar * 0.36, fill: $.rgba(c.fg, 0.07) });
      m += $.text(label, Object.assign({}, f, { x: b.x + b.w / 2, y: midY($, f, b.y + bar / 2), anchor: "middle", fill: c.mute }));
    }
    m += $.line(b.x, b.y + bar, b.x + b.w, b.y + bar, { stroke: o.stroke || c.line, sw: 1.5 * k });
    return { m: m, bar: bar, r: r, box: b, body: { x: b.x, y: b.y + bar, w: b.w, h: b.h - bar } };
  };

  /** A card in the brand's surface: o: r, fill, stroke, sw, shadow ("sm" | "md" | "lg" | "glow" | false), glass (true for a see-through one). */
  D.card = function (b, o) {
    o = o || {};
    var r = o.r === undefined ? Math.min(26 * k, $.style.radius) : o.r;
    return $.rect(b.x, b.y, b.w, b.h, { r: r, fill: o.fill || (o.glass ? $.rgba(c.fg, 0.06) : c.surface), stroke: o.stroke === undefined ? c.line : o.stroke || "none", sw: (o.sw || 1.5) * k, shadow: o.shadow === undefined ? "md" : o.shadow || undefined });
  };

  /** Markup seen only inside a box (r rounds its corners). */
  D.clip = function (b, r) { return $.clip(b.x, b.y, b.w, b.h, r || 0, join(arguments, 2)); };

  /** A picture the scene was given (an image prop, or --image name=path), covering box b. o: r, fit "cover" | "contain". */
  D.image = function (name, b, o) {
    o = o || {};
    if (!($.media && $.media[name])) return "";
    return $.image(name, b.x, b.y, b.w, b.h, { r: o.r || 0, fit: o.fit || "cover" });
  };

  /** A tick that draws itself from `at`, centred on (cx, cy), `size` px across. */
  D.tick = function (at, cx, cy, size, color) {
    var p = $.E.out3($.seg(t, at, at + 0.28));
    if (p <= 0) return "";
    return $.path("M" + $.fx(cx - size * 0.42) + " " + $.fx(cy + size * 0.02) + "L" + $.fx(cx - size * 0.12) + " " + $.fx(cy + size * 0.3) + "L" + $.fx(cx + size * 0.44) + " " + $.fx(cy - size * 0.3), { stroke: color || c.green, sw: size * 0.17, draw: p });
  };
  /** A round badge: an empty ring before `at`, filled with a tick drawing in it after. */
  D.tickBadge = function (at, cx, cy, r, color) {
    var col = color || c.accent, p = clamp($.spring(t - at, 2.4, 8), 0, 1.15);
    var s = $.circle(cx, cy, r, { stroke: $.rgba(c.fg, 0.22), sw: Math.max(1.5, r * 0.12), fill: "none" });
    if (t >= at) s += '<g transform="' + $.tf({ s: p, ox: cx, oy: cy }) + '">' + $.circle(cx, cy, r, { fill: col }) + "</g>" + D.tick(at + 0.06, cx, cy, r * 1.05, $.on(col));
    return s;
  };

  /** The creator's logo (an image the scene was given) fitted in box b, or a monogram tile with the name's first letter. */
  D.logo = function (name, b, o) {
    o = o || {};
    var size = Math.min(b.w, b.h), cx = b.x + b.w / 2, cy = b.y + b.h / 2, prop = o.image || "logo";
    if ($.media && $.media[prop]) return $.image(prop, cx - size / 2, cy - size / 2, size, size, { fit: "contain" });
    var fill = o.fill || c.accent, ch = Array.from(String(name || "V").trim())[0] || "V", f = Object.assign({}, $.font("display"), { size: size * 0.6 });
    return $.rect(cx - size / 2, cy - size / 2, size, size, { r: size * 0.26, fill: fill, shadow: o.shadow === undefined ? "md" : o.shadow }) + $.text(ch.toUpperCase(), Object.assign({}, f, { x: cx, y: midY($, f, cy), anchor: "middle", fill: $.on(fill) }));
  };

  var glide = function (t0, t1, a, b, bend) {
    var u = $.E.inOut3($.seg(t, t0, t1)), bd = bend === undefined ? 0.16 : bend;
    var mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * bd, my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * bd;
    return [(1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * mx + u * u * b[0], (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * my + u * u * b[1]];
  };
  var pointOf = function (to) { return Array.isArray(to) ? to : [to.x + to.w * 0.6, to.y + to.h * 0.62]; };
  /**
   * A pointer that travels and presses. stops: [{ at: 0.8, to: [x, y] }, { at: 2.1, to: buttonBox, press: true },
   * { at: 3.4, to: [x, y], dur: 0.6 }] — it appears at the first stop's time and place, and reaches each later one
   * AT its time, having left `dur` (0.8 s) before on a hand's bowed path (bend). A box is aimed at where a hand
   * would press it. o: scale (2.5), hideAt. Returns { m, x, y, pressAt: [times] }.
   */
  D.cursor = function (stops, o) {
    o = o || {};
    var pts = (stops || []).map(function (s) { return { at: timeOf(s.at || 0), p: pointOf(s.to), dur: s.dur === undefined ? 0.8 : s.dur, press: !!s.press, bend: s.bend }; }).sort(function (a, b) { return a.at - b.at; });
    if (!pts.length) return { m: "", x: 0, y: 0, pressAt: [] };
    var pos = pts[0].p, press = null, presses = [];
    for (var i = 1; i < pts.length; i++) {
      var q = pts[i], start = Math.max(pts[i - 1].at, q.at - q.dur);
      if (t >= start) pos = glide(start, q.at, pts[i - 1].p, q.p, q.bend === undefined ? (i % 2 ? -0.14 : 0.14) : q.bend);
    }
    pts.forEach(function (q) { if (q.press) { presses.push(q.at); if (t >= q.at - 0.02) press = q.at; } });
    var seen = $.seg(t, pts[0].at, pts[0].at + 0.2) * (o.hideAt === undefined ? 1 : 1 - $.seg(t, timeOf(o.hideAt), timeOf(o.hideAt) + 0.2));
    var pr = press == null ? 0 : $.bump(t, press, 0.06, 0.2), rp = press == null ? -1 : $.seg(t, press, press + 0.5);
    var m = seen <= 0.002 ? "" : $.g({ op: seen }, $.cursor(pos[0], pos[1], { press: pr, ripple: rp > 0 && rp < 1 ? rp : -1, scale: (o.scale || 2.5) * k }));
    return { m: m, x: pos[0], y: pos[1], pressAt: presses };
  };

  // ———————————————————————————————————————————————————————————— a product's screen, piece by piece

  var ui = {};
  /** A rectangle with a radius for each corner (top-left, top-right, bottom-right, bottom-left), as path data. */
  var roundPath = function (x, y, w, h, r) {
    var f = $.fx;
    return "M" + f(x + r[0]) + " " + f(y) + "H" + f(x + w - r[1]) + "A" + f(r[1]) + " " + f(r[1]) + " 0 0 1 " + f(x + w) + " " + f(y + r[1]) + "V" + f(y + h - r[2]) + "A" + f(r[2]) + " " + f(r[2]) + " 0 0 1 " + f(x + w - r[2]) + " " + f(y + h) + "H" + f(x + r[3]) + "A" + f(r[3]) + " " + f(r[3]) + " 0 0 1 " + f(x) + " " + f(y + h - r[3]) + "V" + f(y + r[0]) + "A" + f(r[0]) + " " + f(r[0]) + " 0 0 1 " + f(x + r[0]) + " " + f(y) + "Z";
  };
  var textFont = function (size, weight, role) { var f = Object.assign({}, $.font(role || "text"), { size: size }); if (weight) f.weight = weight; return f; };
  /**
   * A chat bubble sized to its words. o: x, y (its top-left; with side "right", x is its right edge), maxW, size,
   * side "left" | "right", fill, color, tail (false for none), typed (a time: the words type on from then), cps.
   * Returns { m, box, lines, end } — end is when its typing finishes.
   */
  ui.bubble = function (str, o) {
    o = o || {};
    var size = o.size || 34 * k, f = textFont(size, o.weight || 500), pad = size * 0.72, maxW = (o.maxW || W * 0.4) - pad * 2;
    var full = String(str == null ? "" : str), lines = $.wrap(full, maxW, f), lh = 1.3;
    var w = widest($, lines, f) + pad * 2, h = size * (1 + (lines.length - 1) * lh) + pad * 1.7, right = o.side === "right";
    var x = right ? (o.x || 0) - w : o.x || 0, y = o.y || 0, fill = o.fill || (right ? c.accent : $.rgba(c.fg, 0.08)), ink = o.color || (right ? $.on(c.accent) : c.fg);
    // One corner is tighter than the others: the side the words come from.
    var r = Math.min(h / 2, size * 0.7), tight = o.tail === false ? r : r * 0.28;
    var m = $.path(roundPath(x, y, w, h, [r, r, right ? tight : r, right ? r : tight]), { fill: fill, stroke: right || o.fill ? "none" : c.line, sw: 1.5 * k });
    var end = 0;
    if (o.typed !== undefined && o.typed !== null) {
      var cps = o.cps || 34, n = Math.max(0, Math.floor((t - timeOf(o.typed)) * cps)), used = 0;
      end = timeOf(o.typed) + full.length / cps;
      $.typed(t, timeOf(o.typed), full, cps);
      lines.forEach(function (ln, i) { var take = Math.max(0, Math.min(ln.length, n - used)); used += ln.length + 1; if (take > 0) m += $.text(ln.slice(0, take), Object.assign({}, f, { x: x + pad, y: y + pad * 0.85 + i * size * lh, fill: ink })); });
    } else lines.forEach(function (ln, i) { m += $.text(ln, Object.assign({}, f, { x: x + pad, y: y + pad * 0.85 + i * size * lh, fill: ink })); });
    return { m: m, box: { x: x, y: y, w: w, h: h }, lines: lines, end: end };
  };
  /**
   * A field someone types in. o: placeholder, text, typed (a time: `text` types on from then), cps, size, icon (at
   * its left), send (true for a round send button at its right, pressed at o.pressAt), fill, focus (true rings it
   * in the accent), wrap (true: the words wrap inside a field tall enough for them, where a one-line field
   * scrolls). Returns { m, box, button, end }.
   */
  ui.field = function (b, o) {
    o = o || {};
    var size = o.size || Math.min(36 * k, b.h * 0.42), f = textFont(size, 500), pad = Math.max(size * 0.7, b.h * 0.28), r = o.r === undefined ? Math.min(b.h / 2, 20 * k) : o.r;
    var m = $.rect(b.x, b.y, b.w, b.h, { r: r, fill: o.fill || $.rgba(c.fg, 0.06), stroke: o.focus ? c.accent : c.line, sw: (o.focus ? 2.5 : 1.5) * k });
    var x = b.x + pad, cy = b.y + b.h / 2, btn = null, end = 0;
    if (o.icon) { m += $.icon(o.icon, x, cy - size * 0.55, size * 1.1, { color: c.mute, sw: 2 }); x += size * 1.6; }
    if (o.send) {
      var br = Math.min(b.h * 0.34, size * 1.05), pr = o.pressAt == null ? 0 : $.bump(t, timeOf(o.pressAt), 0.06, 0.2);
      btn = { x: b.x + b.w - b.h * 0.5 - br, y: cy - br, w: br * 2, h: br * 2 };
      m += '<g transform="' + $.tf({ s: 1 - 0.1 * pr, ox: btn.x + br, oy: cy }) + '">' + $.circle(btn.x + br, cy, br, { fill: c.accent }) + $.icon("arrowUp", btn.x + br * 0.45, cy - br * 0.55, br * 1.1, { color: $.on(c.accent), sw: 2.6 }) + "</g>";
    }
    var room = (btn ? btn.x - pad * 0.6 : b.x + b.w - pad) - x, text = String(o.text || "");
    if (o.typed !== undefined && o.typed !== null) { end = timeOf(o.typed) + text.length / (o.cps || 22); text = $.typed(t, timeOf(o.typed), text, o.cps || 22); }
    if (text && o.wrap) {
      // A field that takes several lines: the words wrap as they are typed, the block centred in the field.
      var ls = $.wrap(text, room, f), lh = size * 1.3, y0 = cy - (ls.length * lh) / 2;
      ls.forEach(function (ln, i) { m += textMid($, ln, Object.assign({}, f, { x: x, cy: y0 + lh * (i + 0.5), fill: c.fg })); });
      if (o.typed !== undefined && t < end + 0.6 && t >= timeOf(o.typed)) m += D.caret(x + $.measure(ls[ls.length - 1], f), y0 + lh * (ls.length - 0.5) - size * 0.55, size * 1.1, { solid: t < end + 0.1 });
    } else if (text) {
      // Text longer than the field scrolls: its end stays in view.
      var shown = text;
      while (shown.length > 1 && $.measure(shown, f) > room) shown = shown.slice(1);
      m += textMid($, shown, Object.assign({}, f, { x: x, cy: cy, fill: c.fg }));
      if (o.typed !== undefined && t < end + 0.6 && t >= timeOf(o.typed)) m += D.caret(x + $.measure(shown, f), cy - size * 0.55, size * 1.1, { solid: t < end + 0.1 });
    } else if (o.placeholder) m += textMid($, String(o.placeholder), Object.assign({}, f, { x: x, cy: cy, fill: c.mute }));
    return { m: m, box: b, button: btn, end: end };
  };
  /** Grey bars standing for lines of text nobody needs to read: n lines in box b, the last one short. */
  ui.skeleton = function (b, n, o) {
    o = o || {};
    var m = "", lh = b.h / Math.max(1, n), bh = Math.min(lh * 0.46, 16 * k);
    for (var i = 0; i < n; i++) m += $.rect(b.x, b.y + i * lh + (lh - bh) / 2, b.w * (i === n - 1 && n > 1 ? 0.56 : 1 - 0.12 * mmHash(i * 3.1 + (o.seed || 1))), bh, { r: bh / 2, fill: $.rgba(c.fg, o.a || 0.1) });
    return m;
  };
  /** A progress bar: p 0–1 of box b filled. o: fill, bg. */
  ui.progress = function (b, p, o) {
    o = o || {};
    return $.rect(b.x, b.y, b.w, b.h, { r: b.h / 2, fill: o.bg || $.rgba(c.fg, 0.1) }) + (p > 0.002 ? $.rect(b.x, b.y, Math.max(b.h, b.w * clamp(p, 0, 1)), b.h, { r: b.h / 2, fill: o.fill || c.accent }) : "");
  };
  /** A switch in box b, on from `at` (null = off, true = on). */
  ui.toggle = function (b, at, o) {
    o = o || {};
    var p = at === true ? 1 : at == null || at === false ? 0 : clamp($.spring(t - timeOf(at), 2.6, 7.5), 0, 1.08), r = b.h / 2, kx = b.x + r + (b.w - b.h) * Math.min(1, Math.max(0, p));
    if (typeof at === "number") $.pop(t, timeOf(at));
    return $.rect(b.x, b.y, b.w, b.h, { r: r, fill: $.mix($.mix(c.bg, c.fg, 0.22), o.fill || c.accent, clamp(p, 0, 1)) }) + $.circle(kx, b.y + r, r * 0.78, { fill: "#FFFFFF", shadow: "sm" });
  };
  /** A row of tabs across box b: labels, the active one (an index) in the brand's ink with a bar under it. o: size. Returns { m, boxes }. */
  ui.tabs = function (b, labels, active, o) {
    o = o || {};
    var size = o.size || Math.min(30 * k, b.h * 0.42), f = textFont(size, 600), x = b.x, m = "", boxes = [];
    labels.forEach(function (label, i) {
      var w = $.measure(String(label), f), on = i === active;
      boxes.push({ x: x, y: b.y, w: w, h: b.h });
      m += textMid($, String(label), Object.assign({}, f, { x: x, cy: b.y + b.h / 2, fill: on ? c.fg : c.mute }));
      if (on) m += $.rect(x, b.y + b.h - 4 * k, w, 4 * k, { r: 2 * k, fill: c.accent });
      x += w + size * 1.5;
    });
    return { m: m + $.line(b.x, b.y + b.h, b.x + b.w, b.y + b.h, { stroke: c.line, sw: 1.5 * k }), boxes: boxes };
  };
  /** A key cap: "⌘", "K", "Enter". (x, y) is its top-left; returns { m, w, h }. */
  ui.key = function (label, x, y, o) {
    o = o || {};
    var size = o.size || 30 * k, f = textFont(size, 600, "mono"), h = size * 1.9, w = Math.max(h, $.measure(String(label), f) + size * 1.2);
    return { m: $.rect(x, y + 4 * k, w, h, { r: size * 0.36, fill: $.rgba(c.fg, 0.16) }) + $.rect(x, y, w, h, { r: size * 0.36, fill: c.surface, stroke: c.line, sw: 1.5 * k }) + textMid($, String(label), Object.assign({}, f, { x: x + w / 2, cy: y + h / 2, anchor: "middle", fill: c.fg })), w: w, h: h + 4 * k };
  };
  /** A note that slides in: a card with an icon (or a tick that draws at o.tickAt), a line and a second line. o: icon, detail, size, tickAt, color. Returns { m, box }. */
  ui.toast = function (str, x, y, o) {
    o = o || {};
    var size = o.size || 32 * k, nf = textFont(size, 700), df = textFont(size * 0.78, 500), r = size * 0.7, detail = String(o.detail || "");
    var w = Math.max($.measure(String(str), nf), detail ? $.measure(detail, df) : 0) + r * 2 + size * 2.4, h = size * (detail ? 3.4 : 2.5), col = o.color || c.green;
    var m = $.rect(x, y, w, h, { r: Math.min(h * 0.3, 24 * k), fill: c.surface, stroke: $.rgba(col, 0.55), sw: 2 * k, shadow: "lg" });
    var cx = x + size * 0.9 + r, cy = y + h / 2, tx = x + size * 1.5 + r * 2;
    if (o.icon) m += $.circle(cx, cy, r, { fill: $.rgba(col, 0.18) }) + $.icon(o.icon, cx - r * 0.6, cy - r * 0.6, r * 1.2, { color: col, sw: 2.2 });
    else m += D.tickBadge(o.tickAt === undefined ? -1 : timeOf(o.tickAt), cx, cy, r, col);
    if (detail) { var ys = stackY($, [nf, df], size * 0.4, cy); m += $.text(String(str), Object.assign({}, nf, { x: tx, y: ys[0], fill: c.fg })) + $.text(detail, Object.assign({}, df, { x: tx, y: ys[1], fill: c.mute })); }
    else m += textMid($, String(str), Object.assign({}, nf, { x: tx, cy: cy, fill: c.fg }));
    return { m: m, box: { x: x, y: y, w: w, h: h } };
  };
  /** Sound drawn as bars across box b: n of them, from a seed; p (0–1) of them in `fill`, the rest dim; live (true) makes them move. */
  ui.wave = function (b, o) {
    o = o || {};
    var n = o.n || Math.max(8, Math.round(b.w / (9 * k))), step = b.w / n, bw = Math.max(1.5, step * 0.52), m = "", p = o.p === undefined ? 1 : o.p;
    for (var i = 0; i < n; i++) {
      var a = 0.22 + 0.78 * Math.abs(Math.sin(i * 0.63 + (o.seed || 1) * 2.1) * Math.cos(i * 0.21 + (o.seed || 1)));
      if (o.live) a *= 0.6 + 0.4 * Math.sin(t * 7 + i * 0.9);
      var h = Math.max(bw, b.h * a);
      m += $.rect(b.x + i * step + (step - bw) / 2, b.y + (b.h - h) / 2, bw, h, { r: bw / 2, fill: i / n < p ? o.fill || c.accent : $.rgba(c.fg, 0.2) });
    }
    return m;
  };
  /**
   * An editing timeline in box b: a ruler, then tracks of clips. tracks: [{ label, clips: [{ from, to, label, color,
   * kind: "video" | "audio" | "text", image (a picture of the scene's, shown in the clip), at (the time it lands;
   * omitted = there from the start) }] }], times in the
   * timeline's own seconds over o.length. o: length, playhead (a timeline second, may be keyed), head (false hides the
   * label column), size. Returns { m, lanes: [boxes], clip(track, i) → its box, x(sec) → px }.
   */
  ui.timeline = function (b, tracks, o) {
    o = o || {};
    var size = o.size || Math.min(24 * k, b.h * 0.08), f = textFont(size, 600, "mono"), head = o.head === false ? 0 : Math.max(size * 3.2, b.w * 0.07), ruler = size * 1.7;
    var len = o.length || 30, n = Math.max(1, tracks.length), gap = Math.max(4 * k, b.h * 0.02), lane = (b.h - ruler - gap * n) / n, x0 = b.x + head, tw = b.w - head;
    var xOf = function (sec) { return x0 + (tw * sec) / len; };
    var m = $.rect(b.x, b.y, b.w, b.h, { r: Math.min(14 * k, $.style.radius), fill: $.rgba(c.fg, 0.035), stroke: c.line, sw: 1.5 * k });
    for (var s = 0; s <= len; s += len > 40 ? 10 : 5) m += $.line(xOf(s), b.y + ruler * 0.55, xOf(s), b.y + ruler, { stroke: $.rgba(c.fg, 0.22), sw: 1.5 * k }) + (s < len ? $.text(s + "s", Object.assign({}, f, { size: size * 0.78, x: xOf(s) + 5 * k, y: b.y + ruler * 0.12, fill: c.mute })) : "");
    var lanes = [], boxes = [];
    // A clip carries its name only when the whole name fits in it: half a word reads as a mistake.
    var fitsIn = function (label, cb) { return !!label && $.measure(String(label), Object.assign({}, f, { size: Math.min(size, cb.h * 0.5) })) + 18 * k <= cb.w; };
    tracks.forEach(function (tr, i) {
      var y = b.y + ruler + gap * (i + 0.5) + lane * i, lb = { x: x0, y: y, w: tw, h: lane };
      lanes.push(lb); boxes.push([]);
      m += $.rect(x0, y, tw, lane, { r: 6 * k, fill: $.rgba(c.fg, 0.04) });
      if (head) m += textMid($, String(tr.label || ""), Object.assign({}, f, { x: b.x + head * 0.5, cy: y + lane / 2, anchor: "middle", fill: c.mute }));
      (tr.clips || []).forEach(function (cl, j) {
        var cb = { x: xOf(cl.from) + 1.5 * k, y: y + 2 * k, w: Math.max(4 * k, xOf(cl.to) - xOf(cl.from) - 3 * k), h: lane - 4 * k }, col = cl.color || (cl.kind === "audio" ? c.accent2 : cl.kind === "text" ? c.fg : c.accent);
        boxes[i].push(cb);
        var p = cl.at === undefined ? 1 : clamp($.spring(t - timeOf(cl.at), 2.6, 8), 0, 1.06);
        if (cl.at !== undefined) $.pop(t, timeOf(cl.at));
        if (p <= 0.002) return;
        var inner = $.rect(cb.x, cb.y, cb.w, cb.h, { r: 6 * k, fill: $.rgba(col, cl.kind === "text" ? 0.16 : 0.26), stroke: $.rgba(col, 0.9), sw: 1.5 * k });
        // A clip of footage shows its picture, its name on a shade at the left.
        if (cl.image && $.media && $.media[cl.image]) {
          inner = $.image(cl.image, cb.x, cb.y, cb.w, cb.h, { r: 6 * k, fit: "cover" }) + $.rect(cb.x, cb.y, cb.w, cb.h, { r: 6 * k, fill: $.rgba("#000000", 0.28), stroke: $.rgba(col, 0.9), sw: 1.5 * k });
          if (fitsIn(cl.label, cb)) inner += textMid($, String(cl.label), Object.assign({}, f, { size: Math.min(size, cb.h * 0.5), x: cb.x + 9 * k, cy: cb.y + cb.h / 2, fill: "#FFFFFF" }));
        } else if (cl.kind === "audio") inner += ui.wave({ x: cb.x + 6 * k, y: cb.y + cb.h * 0.16, w: cb.w - 12 * k, h: cb.h * 0.68 }, { seed: i * 7 + j, fill: $.rgba(col, 0.85) });
        else if (fitsIn(cl.label, cb)) inner += textMid($, String(cl.label), Object.assign({}, f, { size: Math.min(size, cb.h * 0.5), x: cb.x + 9 * k, cy: cb.y + cb.h / 2, fill: cl.kind === "text" ? c.fg : readable($, col, c.bg, 4.5) }));
        m += p >= 0.999 ? inner : '<g transform="' + $.tf({ sx: p, ox: cb.x, oy: cb.y + cb.h / 2 }) + '" opacity="' + n5(Math.min(1, p * 2)) + '">' + inner + "</g>";
      });
    });
    if (o.playhead !== undefined && o.playhead !== null) {
      var px = xOf(clamp(val(o.playhead, 0), 0, len));
      m += $.line(px, b.y + ruler * 0.3, px, b.y + b.h - gap * 0.5, { stroke: c.fg, sw: 2.5 * k }) + '<path d="M' + n5(px - 9 * k) + " " + n5(b.y + ruler * 0.2) + "h" + n5(18 * k) + "v" + n5(9 * k) + "l" + n5(-9 * k) + " " + n5(10 * k) + "l" + n5(-9 * k) + " " + n5(-10 * k) + 'z" fill="' + c.fg + '"/>';
    }
    return { m: m, lanes: lanes, clip: function (i, j) { return boxes[i] && boxes[i][j]; }, x: xOf, ruler: ruler };
  };
  D.ui = ui;

  // ———————————————————————————————————————————————————————————— scenes: a long piece in one program

  var n4 = function (v) { return String(Math.round(v * 1e4) / 1e4); };
  var eIO = function (p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; };
  var eO = function (p) { return 1 - Math.pow(1 - p, 3); };
  var grp = function (inner, attrs) { return inner ? (attrs ? "<g " + attrs + ">" + inner + "</g>" : inner) : ""; };
  var hexOr = function (col, d) { return col === "accent" ? c.accent : col && /^#[0-9a-f]{3,8}$/i.test(col) ? col : d; };

  /** Every transition D.scenes and D.mix know by name. */
  D.cuts = ["cut", "fade", "flash", "wipe", "push", "slide", "iris", "zoom", "diagonal", "clock", "diamond", "blinds", "doors", "grid", "halftone", "uncover", "zoom-out", "swap", "spin", "flip", "cube", "fall", "elastic", "whip", "split", "shatter", "through", "blur", "zoom-blur", "light-leak", "dissolve", "burn", "glitch", "chromatic", "warp", "ripple", "swirl", "thermal", "lens"];

  /**
   * Two pictures part-way through a transition: a is the one going, b the one coming, p runs 0–1. how is a name
   * (D.cuts) or { kind, direction: "left" | "right" | "up" | "down", color: "#hex" | "accent", at: [x, y] }.
   * D.scenes calls this between scenes; call it yourself to change one thing into another inside a scene.
   */
  D.mix = function (how, p, a, b) {
    var tr = typeof how === "string" ? { kind: how } : how || {};
    p = clamp(p, 0, 1);
    a = a || ""; b = b || "";
    var kind = tr.kind || "fade", e = eIO(p), dir = tr.direction || "left";
    var sx = dir === "left" ? -1 : dir === "right" ? 1 : 0, sy = dir === "up" ? -1 : dir === "down" ? 1 : 0;
    var c0 = n4(W / 2) + " " + n4(H / 2);
    var about = function (z) { return 'transform="translate(' + c0 + ") scale(" + n4(z) + ") translate(" + n4(-W / 2) + " " + n4(-H / 2) + ')"'; };
    var move = function (x, y) { return 'transform="translate(' + n4(x) + " " + n4(y) + ')"'; };
    var full = 'x="0" y="0" width="' + W + '" height="' + H + '"';
    var black = "<rect " + full + ' fill="#000000"/>';
    var shade = function (op) { return "<rect " + full + ' fill="#000000" opacity="' + n4(op) + '"/>'; };
    var uid = $.uid("cut");
    var clipB = function (shape) { $.def('<clipPath id="' + uid + '">' + (shape || '<rect width="0" height="0"/>') + "</clipPath>"); return a + grp(b, 'clip-path="url(#' + uid + ')"'); };
    var px = tr.at ? tr.at[0] : W / 2, py = tr.at ? tr.at[1] : H / 2;
    var filt = function (inner) { $.def('<filter id="' + uid + '" filterUnits="userSpaceOnUse" ' + full + ' color-interpolation-filters="sRGB">' + inner + "</filter>"); return 'filter="url(#' + uid + ')"'; };
    var dx = (sx || (sy ? 0 : -1)) * W, dy = sy * H, i, n, k;
    switch (kind) {
      case "cut":
        return p < 1 ? a : b;
      case "fade":
        return a + grp(b, 'opacity="' + n4(p) + '"');
      case "flash": {
        // Up to full colour at the middle, the cut under it, then away.
        k = p < 0.5 ? eO(p * 2) : 1 - eIO((p - 0.5) * 2);
        return (p < 0.5 ? a : b) + "<rect " + full + ' fill="' + hexOr(tr.color, "#FFFFFF") + '" opacity="' + n4(k) + '"/>';
      }
      case "wipe": {
        var w = W * e, h = H * e, r = sx < 0 ? [W - w, 0, w, H] : sx > 0 ? [0, 0, w, H] : sy < 0 ? [0, H - h, W, h] : [0, 0, W, h];
        return clipB('<rect x="' + n4(r[0]) + '" y="' + n4(r[1]) + '" width="' + n4(r[2]) + '" height="' + n4(r[3]) + '"/>');
      }
      case "push":
        return grp(a, move(dx * e, dy * e)) + grp(b, move(dx * e - dx, dy * e - dy));
      case "slide":
        k = eO(p);
        return a + shade(0.35 * k) + grp(b, move(dx * k - dx, dy * k - dy));
      case "iris": {
        var far = Math.max(Math.hypot(px, py), Math.hypot(W - px, py), Math.hypot(px, H - py), Math.hypot(W - px, H - py));
        return clipB('<circle cx="' + n4(px) + '" cy="' + n4(py) + '" r="' + n4(far * e) + '"/>');
      }
      case "zoom": {
        // A cross zoom: the old picture rushes at the camera under the new one, which starts close, fades in over it
        // and settles back. The old one is drawn whole, with no opacity of its own, and goes once the new one covers
        // it: a faded, scaled-up group that holds layers of its own is what the renderer cannot take.
        var za = 1 + 0.9 * e * e, zb = 1 + 0.22 * (1 - eO(p)), ob = eO(Math.min(1, p * 1.6));
        return (ob < 1 ? grp(a, about(za)) : "") + grp(b, ob < 1 ? about(zb) + ' opacity="' + n4(ob) + '"' : about(zb));
      }
      // ---------------------------------------------------------------- reveals through a growing shape
      case "diagonal": {
        var d = e * (W + H * 0.6), lean = H * 0.6;
        return clipB('<polygon points="' + (sx > 0 ? "0,0 " + n4(d) + ",0 " + n4(d - lean) + "," + H + " 0," + H : W + ",0 " + n4(W - d) + ",0 " + n4(W - d + lean) + "," + H + " " + W + "," + H) + '"/>');
      }
      case "clock": {
        var R = Math.hypot(W, H), pts = n4(px) + "," + n4(py), sweep = e * Math.PI * 2;
        for (i = 0; i <= 48; i++) { var an = -Math.PI / 2 + (sweep * i) / 48; pts += " " + n4(px + Math.cos(an) * R) + "," + n4(py + Math.sin(an) * R); }
        return clipB('<polygon points="' + pts + '"/>');
      }
      case "diamond": {
        var rr = (W + H) * e;
        return clipB('<polygon points="' + n4(px) + "," + n4(py - rr) + " " + n4(px + rr) + "," + n4(py) + " " + n4(px) + "," + n4(py + rr) + " " + n4(px - rr) + "," + n4(py) + '"/>');
      }
      case "blinds": {
        // Slats across (or down, for an up / down direction), each opening a touch after the one before.
        var rects = "";
        n = 9;
        for (i = 0; i < n; i++) {
          k = clamp(e * 1.35 - (i / n) * 0.35, 0, 1);
          rects += sy !== 0 ? '<rect x="' + n4((W / n) * i) + '" y="0" width="' + n4((W / n) * k + 0.5) + '" height="' + H + '"/>' : '<rect x="0" y="' + n4((H / n) * i) + '" width="' + W + '" height="' + n4((H / n) * k + 0.5) + '"/>';
        }
        return clipB(rects);
      }
      case "doors":
        return clipB(sy !== 0 ? '<rect x="0" y="' + n4(H / 2 - (H * e) / 2) + '" width="' + W + '" height="' + n4(H * e) + '"/>' : '<rect x="' + n4(W / 2 - (W * e) / 2) + '" y="0" width="' + n4(W * e) + '" height="' + H + '"/>');
      case "grid":
      case "halftone": {
        // Cells in a diagonal wave from the side it travels from: tiles that grow to fill their cell, or dots that
        // grow past it until they join.
        var dots = kind === "halftone", cols = dots ? 22 : 10, cell = W / cols, rows = Math.ceil(H / cell), farN = cols + rows, shapes = "";
        for (var ry = 0; ry < rows; ry++) for (var cx2 = 0; cx2 < cols; cx2++) {
          var order = (sx > 0 ? cx2 : cols - 1 - cx2) + (sy > 0 ? ry : sy < 0 ? rows - 1 - ry : ry * 0.6);
          k = clamp(e * 1.5 - (order / farN) * 0.5, 0, 1);
          if (k <= 0) continue;
          var x = cx2 * cell, y = ry * cell;
          shapes += dots ? '<circle cx="' + n4(x + cell / 2) + '" cy="' + n4(y + cell / 2) + '" r="' + n4(cell * 0.75 * k) + '"/>' : '<rect x="' + n4(x + (cell / 2) * (1 - k)) + '" y="' + n4(y + (cell / 2) * (1 - k)) + '" width="' + n4(cell * k + 0.6) + '" height="' + n4(cell * k + 0.6) + '"/>';
        }
        return clipB(shapes);
      }
      // ---------------------------------------------------------------- moves
      case "uncover":
        return b + shade(0.3 * (1 - e)) + grp(a, move(dx * e, dy * e));
      case "zoom-out": {
        // The old picture shrinks back on black as the new one, a little large, comes up over it.
        var oz = eO(clamp((p - 0.25) / 0.6, 0, 1));
        return black + (oz < 1 ? grp(a, about(1 - 0.5 * e)) : "") + grp(b, about(1.12 - 0.12 * eO(p)) + ' opacity="' + n4(oz) + '"');
      }
      case "swap": {
        // One shrinks to a point in the middle; the other grows out of it. They never overlap.
        var f1 = p < 0.5;
        k = f1 ? 1 - eIO(p * 2) : eO((p - 0.5) * 2);
        return black + grp(f1 ? a : b, about(0.55 + 0.45 * k) + ' opacity="' + n4(k) + '"');
      }
      case "spin": {
        var f2 = p < 0.5;
        k = f2 ? eIO(p * 2) : 1 - eO((p - 0.5) * 2);
        return black + grp(f2 ? a : b, 'transform="translate(' + c0 + ") rotate(" + n4((f2 ? 1 : -1) * 70 * k) + ") scale(" + n4(1 - 0.6 * k) + ") translate(" + n4(-W / 2) + " " + n4(-H / 2) + ')" opacity="' + n4(1 - k) + '"');
      }
      case "flip": {
        // A card turning about its upright axis: the width closes to an edge, then opens on the other face.
        var f3 = p < 0.5, leanF = Math.sin(Math.PI * p) * 6 * (f3 ? 1 : -1);
        k = Math.max(0.004, Math.abs(Math.cos(Math.PI * p)));
        return black + grp((f3 ? a : b) + shade(0.5 * (1 - k)), 'transform="translate(' + c0 + ") skewY(" + n4(leanF) + ") scale(" + n4(k) + " 1) translate(" + n4(-W / 2) + " " + n4(-H / 2) + ')"');
      }
      case "cube": {
        // Two faces of a cube: the old one narrows toward the side it leaves by, the new one widens from the other.
        var left = sx <= 0, wa = Math.max(0.004, 1 - e), wb = Math.max(0.004, e);
        var fa = left ? 'transform="scale(' + n4(wa) + ' 1)"' : 'transform="translate(' + n4(W * (1 - wa)) + " 0) scale(" + n4(wa) + ' 1)"';
        var fb = left ? 'transform="translate(' + n4(W * wa) + " 0) scale(" + n4(wb) + ' 1)"' : 'transform="scale(' + n4(wb) + ' 1)"';
        return black + grp(a + shade(0.55 * e), fa) + grp(b + shade(0.55 * (1 - e)), fb);
      }
      case "fall":
        // It swings on its top-left corner, then gravity has it.
        return grp(b, about(0.94 + 0.06 * eO(p))) + grp(a, 'transform="translate(0 ' + n4(H * 1.25 * p * p) + ") rotate(" + n4(26 * eO(p)) + ')"');
      case "elastic": {
        // A pull against resistance, a held breath, then it lets go.
        var strain = p < 0.5 ? 0.12 * eO(p / 0.5) : 0.12 + 1.02 * Math.pow((p - 0.5) / 0.5, 3);
        var settle = p < 0.5 ? 0.93 : 0.93 + 0.07 * eO((p - 0.5) / 0.5) + 0.03 * Math.sin(Math.PI * Math.min(1, (p - 0.5) / 0.5));
        return grp(b, about(settle)) + shade(p < 0.5 ? 0.35 : 0.35 * (1 - (p - 0.5) / 0.5)) + grp(a, move(dx * strain, dy * strain));
      }
      case "whip": {
        // Both pictures on one strip, thrown past with a streak that is longest at the middle of the move.
        var streak = Math.sin(Math.PI * p), pair = grp(a, move(dx * e, dy * e)) + grp(b, move(dx * e - dx, dy * e - dy));
        if (streak <= 0.02) return pair;
        $.def('<filter id="' + uid + '" filterUnits="userSpaceOnUse" ' + full + '><feGaussianBlur stdDeviation="' + (sy ? "0 " + n4(H * 0.07 * streak) : n4(W * 0.07 * streak) + " 0") + '"/></filter>');
        return black + '<g filter="url(#' + uid + ')">' + pair + "</g>";
      }
      case "split": {
        // The old picture parts along its middle; the new one grows in the gap.
        var up = sx === 0, off = (up ? H : W) * 0.5 * e;
        $.def(up ? '<clipPath id="' + uid + 'a"><rect x="0" y="0" width="' + W + '" height="' + n4(H / 2) + '"/></clipPath><clipPath id="' + uid + 'b"><rect x="0" y="' + n4(H / 2) + '" width="' + W + '" height="' + n4(H / 2) + '"/></clipPath>' : '<clipPath id="' + uid + 'a"><rect x="0" y="0" width="' + n4(W / 2) + '" height="' + H + '"/></clipPath><clipPath id="' + uid + 'b"><rect x="' + n4(W / 2) + '" y="0" width="' + n4(W / 2) + '" height="' + H + '"/></clipPath>');
        var mv = function (sign) { return up ? move(0, sign * off) : move(sign * off, 0); };
        return grp(b, about(0.9 + 0.1 * e)) + grp(grp(a, 'clip-path="url(#' + uid + 'a)"'), mv(-1)) + grp(grp(a, 'clip-path="url(#' + uid + 'b)"'), mv(1));
      }
      case "shatter": {
        // Strips of the old picture, each let go a moment after its neighbour and turning as it drops.
        var strips = "";
        n = 6;
        for (i = 0; i < n; i++) {
          k = clamp(p * 1.5 - (i / n) * 0.5, 0, 1);
          if (k >= 1) continue;
          var x0 = (W / n) * i;
          $.def('<clipPath id="' + uid + "s" + i + '"><rect x="' + n4(x0) + '" y="0" width="' + n4(W / n + 0.6) + '" height="' + H + '"/></clipPath>');
          strips += grp(grp(a, 'clip-path="url(#' + uid + "s" + i + ')"'), 'transform="translate(0 ' + n4(k * k * H * 1.3) + ") rotate(" + n4((i % 2 ? 1 : -1) * 18 * k) + " " + n4(x0 + W / n / 2) + " " + n4(H / 2) + ')"');
        }
        return grp(b, about(0.95 + 0.05 * eO(p))) + strips;
      }
      // ---------------------------------------------------------------- light and focus
      case "through": {
        var f4 = p < 0.5;
        k = f4 ? 1 - p * 2 : (p - 0.5) * 2;
        return black + (f4 ? grp(a, 'opacity="' + n4(k) + '"') : grp(b, about(0.95 + 0.05 * eO(k)) + ' opacity="' + n4(k) + '"'));
      }
      case "blur":
      case "zoom-blur": {
        // Focus goes and comes back; the pictures change places while nothing is sharp.
        var std = Math.sin(Math.PI * p) * W * 0.022, obl = eIO(clamp((p - 0.3) / 0.4, 0, 1)), zbl = kind === "zoom-blur";
        var both = (obl < 1 ? grp(a, zbl ? about(1 + 0.35 * e) : "") : "") + grp(b, (zbl ? about(1.2 - 0.2 * eO(p)) + " " : "") + 'opacity="' + n4(obl) + '"');
        if (std <= 0.4) return both;
        $.def('<filter id="' + uid + '" filterUnits="userSpaceOnUse" ' + full + '><feGaussianBlur stdDeviation="' + n4(std) + '"/></filter>');
        return black + '<g filter="url(#' + uid + ')">' + both + "</g>";
      }
      case "light-leak": {
        // Warm light crosses the frame from one side; the pictures change under its brightest part.
        var col = hexOr(tr.color, "#FF8A3D"), lx = (sx > 0 ? -0.4 + 1.8 * p : 1.4 - 1.8 * p) * W;
        k = Math.sin(Math.PI * p);
        $.def('<radialGradient id="' + uid + '" gradientUnits="userSpaceOnUse" cx="' + n4(lx) + '" cy="' + n4(H * 0.4) + '" r="' + n4(Math.max(W, H) * 0.75) + '"><stop offset="0" stop-color="#FFF3D6" stop-opacity="' + n4(k) + '"/><stop offset="0.35" stop-color="' + col + '" stop-opacity="' + n4(0.85 * k) + '"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></radialGradient>');
        return a + grp(b, 'opacity="' + n4(eIO(clamp((p - 0.3) / 0.4, 0, 1))) + '"') + "<rect " + full + ' fill="url(#' + uid + ')" style="mix-blend-mode:screen"/>';
      }
      // ---------------------------------------------------------------- noise and distortion
      case "dissolve":
      case "burn": {
        // Noise decides where the new picture has arrived: above a threshold that falls with time it shows. A burn
        // uses larger noise and draws a hot edge just ahead of the new picture.
        var burn = kind === "burn", fq = (burn ? 0.0035 : 0.02) * (1080 / Math.min(W, H)), bias = -11.5 + 13.5 * p, hot = hexOr(tr.color, "#FF7A1A");
        var mask = function (v, out) { return '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  14 0 0 0 ' + n4(v) + '" result="' + out + '"/>'; };
        var glow = burn ? mask(bias + 1.3, "m2") + '<feFlood flood-color="' + hot + '" result="f"/><feComposite in="f" in2="m2" operator="in" result="g1"/>' + mask(bias + 0.45, "m3") + '<feFlood flood-color="#1A0D05" result="f2"/><feComposite in="f2" in2="m3" operator="in" result="g2"/><feMerge><feMergeNode in="g1"/><feMergeNode in="g2"/><feMergeNode in="c"/></feMerge>' : "";
        return a + grp(b, filt('<feTurbulence type="fractalNoise" baseFrequency="' + n4(fq) + '" numOctaves="' + (burn ? 4 : 2) + '" seed="7" result="n"/>' + mask(bias, "m") + '<feComposite in="SourceGraphic" in2="m" operator="in" result="c"/>' + glow));
      }
      case "glitch": {
        // The picture is re-cut twelve times a second into bands of the two; more of them are the new one each time.
        var q = Math.floor(p * 12), rnd = function (j) { var v = Math.sin(j * 127.1 + q * 311.7) * 43758.5453; return v - Math.floor(v); };
        var bands = "", bars = "", gy = 0, gi = 0;
        while (gy < H) {
          var gh = H * (0.03 + 0.12 * rnd(gi + 1));
          if (rnd(gi + 31) < e * 1.15) bands += '<rect x="0" y="' + n4(gy) + '" width="' + W + '" height="' + n4(gh + 0.6) + '"/>';
          if (rnd(gi + 57) > 0.72 && p > 0.04 && p < 0.96) bars += '<rect x="' + n4(W * rnd(gi + 7) * 0.7) + '" y="' + n4(gy) + '" width="' + n4(W * (0.1 + 0.3 * rnd(gi + 9))) + '" height="' + n4(Math.max(2, gh * 0.14)) + '" fill="' + (gi % 2 ? "#FF2D6F" : "#22E1FF") + '" opacity="0.8"/>';
          gy += gh; gi++;
        }
        var jolt = p > 0.04 && p < 0.96 ? (rnd(99) - 0.5) * W * 0.03 : 0;
        $.def('<clipPath id="' + uid + '">' + (bands || '<rect width="0" height="0"/>') + "</clipPath>");
        return grp(a, move(jolt, 0)) + grp(b, 'clip-path="url(#' + uid + ')"') + bars;
      }
      case "chromatic": {
        // The three colour channels slide apart, widest at the middle, where the pictures change places.
        var cd = Math.sin(Math.PI * p) * W * 0.035, f5 = p < 0.5;
        if (cd <= 0.5) return f5 ? a : b;
        var chan = function (row, out) { return '<feColorMatrix in="SourceGraphic" type="matrix" values="' + (row === 0 ? "1 0 0 0 0" : "0 0 0 0 0") + "  " + (row === 1 ? "0 1 0 0 0" : "0 0 0 0 0") + "  " + (row === 2 ? "0 0 1 0 0" : "0 0 0 0 0") + '  0 0 0 1 0" result="' + out + '"/>'; };
        return black + grp(f5 ? a : b, filt(chan(0, "r") + '<feOffset in="r" dx="' + n4(cd) + '" dy="0" result="ro"/>' + chan(1, "gn") + chan(2, "bl") + '<feOffset in="bl" dx="' + n4(-cd) + '" dy="0" result="bo"/><feBlend in="ro" in2="gn" mode="screen" result="rg"/><feBlend in="rg" in2="bo" mode="screen"/>'));
      }
      case "warp":
      case "ripple":
      case "thermal":
      case "swirl":
      case "lens": {
        // The picture is pushed about by noise, hardest at the middle; the pictures change places there, where
        // nothing holds still enough to see the cut. A swirl also turns it; a lens pulls it into a point and back.
        var amt = Math.sin(Math.PI * p), f6 = p < 0.5, u = 1080 / Math.min(W, H);
        var fx = (kind === "ripple" ? 0.0012 : kind === "thermal" ? 0.018 : 0.0022) * u, fy = (kind === "ripple" ? 0.02 : kind === "thermal" ? 0.004 : 0.0022) * u;
        var sc = (kind === "thermal" ? 0.035 : kind === "ripple" ? 0.09 : kind === "lens" ? 0.12 : 0.2) * Math.min(W, H) * amt;
        k = f6 ? eIO(p * 2) : 1 - eO((p - 0.5) * 2);
        var pose = kind === "swirl" ? 'transform="translate(' + n4(px) + " " + n4(py) + ") rotate(" + n4((f6 ? 1 : -1) * 55 * k) + ") scale(" + n4(1 + 0.45 * k) + ") translate(" + n4(-px) + " " + n4(-py) + ')"' : kind === "lens" ? 'transform="translate(' + n4(px) + " " + n4(py) + ") scale(" + n4(Math.max(0.02, 1 - 0.98 * k)) + ") translate(" + n4(-px) + " " + n4(-py) + ')"' : "";
        var one = pose ? grp(f6 ? a : b, pose) : f6 ? a : b;
        if (sc <= 0.6) return one;
        return black + "<g " + filt('<feTurbulence type="' + (kind === "warp" || kind === "swirl" || kind === "lens" ? "fractalNoise" : "turbulence") + '" baseFrequency="' + n4(fx) + " " + n4(fy) + '" numOctaves="2" seed="' + (kind === "thermal" ? 3 + (Math.floor(p * 30) % 5) : 5) + '" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="' + n4(sc) + '" xChannelSelector="R" yChannelSelector="G"/>') + ">" + one + "</g>";
      }
      default:
        if (typeof $.warn === "function") $.warn('"' + kind + '" is not a transition: ' + D.cuts.join(", "));
        return a + grp(b, 'opacity="' + n4(p) + '"');
    }
  };

  /** How long each kind takes when a scene does not say. */
  var mixLength = function (kind) { return kind === "cut" ? 0 : kind === "flash" ? 0.4 : kind === "through" || kind === "whip" ? 0.6 : 0.5; };
  var soft = { fade: 1, through: 1, dissolve: 1, blur: 1, "light-leak": 1 };

  /**
   * A long piece as ONE program: its scenes in order on the program's time, each a frame function of its own.
   *
   *   function frame(t, $) {
   *     const D = direct($, t);
   *     return D.scenes([
   *       { id: "hook", dur: 5.4, draw: hook },
   *       { id: "ask", dur: 10, draw: ask, in: "zoom" },
   *       { id: "close", dur: 7, draw: close, in: { kind: "through", dur: 0.8 } },
   *     ]);
   *   }
   *   function hook(t, $) { const D = direct($, t); … return D.stage() + …; }   // t and $.dur are the scene's own
   *
   * A scene: { id, dur (s), draw(t, $) → markup, in: how it comes in }. `in` is a name (D.cuts: fade, push, zoom,
   * whip, through … 38 and a plain cut), { kind, dur, direction, color, at: [x, y] }, or your own function
   * (p, going, coming) → markup. It plays over the scene's first moments while the one before holds its last frame,
   * so every scene keeps its whole length and the piece is as long as its scenes together. o.in is the transition
   * for scenes that name none ("cut").
   *
   * Inside a scene everything is on the scene's clock: t starts at 0, $.dur is its length, negative times count
   * back from its end, parts hold to the cut (no exits) unless the scene says exit: true, $.beat("type") reads
   * the beat "ask.type" first, and what its motion sounds like is heard at the right moment of the piece.
   * $.scene is { id, index, count, start, dur, coming (0–1 while it comes in), going (true while it is held under
   * the next one) }. What you draw outside D.scenes stays through every cut: a ground, a mark in a corner.
   */
  D.scenes = function (list, o) {
    o = o || {};
    var plan = [], at = 0;
    (list || []).forEach(function (s, i) {
      if (!s || typeof s.draw !== "function") return;
      var len = Math.max(0.1, Number(s.dur) > 0 ? Number(s.dur) : 4);
      var how = i === 0 || plan.length === 0 ? "cut" : s["in"] !== undefined ? s["in"] : s.transition !== undefined ? s.transition : o["in"] !== undefined ? o["in"] : "cut";
      var fn = typeof how === "function" ? how : null, tr = fn ? { kind: "custom" } : typeof how === "string" ? { kind: how } : how || { kind: "cut" };
      var kind = tr.kind || "fade";
      var mix = kind === "cut" ? 0 : Math.min(len, Math.max(0.05, Number(tr.dur) > 0 ? Number(tr.dur) : fn ? 0.6 : mixLength(kind)));
      plan.push({ id: String(s.id || "s" + (i + 1)).replace(/[^A-Za-z0-9_-]+/g, "-"), start: Math.round(at * 1000) / 1000, dur: len, draw: s.draw, tr: tr, fn: fn, kind: kind, mix: mix, exit: !!s.exit, index: plan.length });
      at += len;
    });
    var total = Math.round(at * 1000) / 1000;
    if (!plan.length) return "";
    // The tools read the piece's scenes from the frame: its length, what to audit, what a sheet shows.
    var mark = '<g data-volito-scenes="' + plan.map(function (s) { return s.id + "@" + n4(s.start) + "+" + n4(s.dur) + "~" + s.kind + ":" + n4(s.mix); }).join(";") + '"></g>';
    if (typeof $.warn === "function" && isFinite($.dur) && Math.abs($.dur - total) > 0.06)
      $.warn("its scenes run " + n4(total) + " s and the graphic is " + n4($.dur) + " s long: give it --duration " + n4(total) + ' (or "duration": ' + n4(total) + " in its spec), or leave the length out and it is read from the scenes");
    var env = function (s, local, coming, going) {
      var s$ = Object.create($);
      s$.dur = s.dur;
      s$.scene = { id: s.id, index: s.index, count: plan.length, start: s.start, dur: s.dur, coming: coming, going: going };
      s$.beat = function (name, fallback) {
        var own = $.beat(s.id + "." + name, NaN);
        if (isFinite(own)) return own;
        if (name === "out" && !s.exit) return s.dur + 600;
        return arguments.length > 1 ? $.beat(name, fallback) : $.beat(name);
      };
      // Spoken words are on the piece's clock; a scene reads them on its own.
      s$.at = function () { return $.at.apply($, arguments) - s.start; };
      s$.atOr = function (word, fallback) { var v = $.atOr(word, NaN); return isFinite(v) ? v - s.start : fallback; };
      s$.words = ($.words || []).map(function (w) { return { w: w.w, s: w.s - s.start, e: w.e - s.start }; });
      s$.sync = function (rows, from) { return $.sync(rows, (from || 0) + s.start).map(function (r) { var q = Object.assign({}, r); if (typeof q.at === "number") q.at -= s.start; return q; }); };
      return s$;
    };
    var shift = typeof $.shift === "function" ? $.shift : function () { return 0; };
    var drawn = function (s, local, coming, going) {
      var was = shift(s.start), m;
      try { m = s.draw(local, env(s, local, coming, going)); } finally { shift(was); }
      return m == null || m === false ? "" : String(m);
    };
    // The scene on screen: the last one that has started (the piece's final frame belongs to its last scene).
    var cur = 0;
    for (var i = 1; i < plan.length; i++) if (t >= plan[i].start - 1e-9) cur = i;
    var sc = plan[cur], local = clamp(t - sc.start, 0, sc.dur);
    // Every cut is heard as it starts: a move for the ones that travel, a breath for the ones that fade.
    if (o.sound !== false) for (var j = 1; j < plan.length; j++) {
      var q = plan[j];
      if (q.mix <= 0) continue;
      if (soft[q.kind]) $.fadeIn(t, q.start, q.mix);
      else if (q.kind === "flash") $.pop(t, q.start);
      else $.enter(t, q.start, { dx: Math.min(700, W * 0.5), dy: 0 });
    }
    if (cur === 0 || sc.mix <= 0 || local >= sc.mix) return mark + drawn(sc, local, 1, false);
    var p = clamp(local / sc.mix, 0, 1), prev = plan[cur - 1];
    var going = drawn(prev, prev.dur, 1, true), coming = drawn(sc, local, p, false);
    return mark + (sc.fn ? String(sc.fn(p, going, coming, { from: prev.id, to: sc.id }) || "") : D.mix(sc.tr, p, going, coming));
  };

  return D;
}
