function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function cardBox($, x, y, w, h) { return $.rect(x, y, w, h, { r: Math.min(26 * $.k, $.style.radius), fill: $.c.surface, stroke: $.c.line, sw: 1.5 * $.k, shadow: "lg" }); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), lines = listOf(p.lines, 6), cps = p.speed;
  var s = ground($, M, { light: [0.5, 0.5], depth: "none" });
  // A fixed rhythm: each letter takes its turn, spaces and line ends take longer.
  var plan = [], at = tin + 1.0;
  lines.forEach(function (ln, li) { Array.from(ln).forEach(function (ch, ci) { at += (ch === " " ? 1.9 : 0.7 + 0.6 * $.hash(li * 31 + ci * 7.3)) / cps; plan.push({ li: li, at: at }); }); at += 0.42; });
  var shown = lines.map(function () { return 0; }), last = 0, lastAt = tin + 1.0;
  plan.forEach(function (q) { if (t >= q.at) { shown[q.li]++; last = q.li; lastAt = q.at; } });
  var paper = "#FBF7EC", ink = "#1E1B16", gold = "#8F5B00", inner = '<rect width="390" height="844" fill="' + paper + '"/>';
  inner += $.text("9:41", { x: 34, y: 18, size: 15, weight: 700, fill: ink }) + $.icon("arrowLeft", 18, 67, 26, { color: gold, sw: 2.6 }) + textMid($, "Notes", { x: 48, cy: 80, size: 18, weight: 600, fill: gold }) + textMid($, "Done", { x: 366, cy: 80, size: 18, weight: 700, fill: gold, anchor: "end" });
  var tw = $.wrap(String(p.title || ""), 342, { size: 34, weight: 800 }).slice(0, 2), y = 124;
  tw.forEach(function (ln, i) { inner += $.text(ln, { x: 24, y: y + i * 42, size: 34, weight: 800, fill: ink }); });
  y += tw.length * 42 + 24;
  var cx = 24, cy = y, f = { size: 24, weight: 500 };
  lines.forEach(function (ln, li) {
    var part = Array.from(ln).slice(0, shown[li]).join(""), wr = $.wrap(part, 342, f);
    if (!wr.length) wr = [""];
    wr.forEach(function (w, j) { inner += $.text(w, Object.assign({}, f, { x: 24, y: y + j * 36, fill: ink })); if (li === last) { cx = 24 + $.measure(w, f); cy = y + j * 36; } });
    y += Math.max(1, $.wrap(ln, 342, f).length) * 36 + 14;
  });
  var typing = t - lastAt < 0.25;
  if (t > tin + 0.7 && (typing || Math.floor(t * 2.2) % 2 === 0)) inner += '<rect x="' + $.fx(cx + 2) + '" y="' + $.fx(cy - 1) + '" width="2.5" height="31" fill="' + gold + '"/>';
  var m, bx, by, bw, bh;
  if (p.device === "page") { bw = Math.min(A.w * 0.9, A.h * 0.94 * 0.62); bh = Math.min(A.h * 0.94, bw / 0.62); bx = W / 2 - bw / 2; by = H / 2 - bh / 2; var sc = bw / 390, id = $.uid("np"); $.def('<clipPath id="' + id + '"><rect x="0" y="0" width="390" height="' + $.fx(bh / sc) + '" rx="22"/></clipPath>'); m = $.rect(bx, by, bw, bh, { r: 22 * sc, fill: paper, shadow: "lg" }) + '<g transform="translate(' + $.fx(bx) + " " + $.fx(by) + ") scale(" + n5(sc) + ')"><g clip-path="url(#' + id + ')">' + inner + "</g></g>"; }
  else { bh = A.h * 0.96; var ps = phoneSize(bh); bw = ps.w; bx = W / 2 - bw / 2; by = H / 2 - bh / 2; m = phone($, bx, by, bw, inner, { screen: paper }); }
  s += M.part("note", { at: tin, "in": "rise", distance: 70, dur: 0.8, ease: "expo", out: "none", box: { x: bx, y: by, w: bw, h: bh } }, m);
  $.typed(t, tin + 1.0, lines.join(" "), cps * 0.8);
  return s;
}
