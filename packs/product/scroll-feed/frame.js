function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), line = String(p.line || "").trim(), tL = Math.max(tin + 0.3, $.beat("line", p.lineAt));
  var s = ground($, M, { light: [0.5, 0.5], depth: "none", strength: 0.7 });
  var cw = Math.min(A.w * (A.wide ? 0.34 : 0.78), 620 * k), x = W / 2 - cw / 2, gap = 26 * k;
  // Seven kinds of post, of different heights; the column repeats exactly, so the scroll loops.
  var kinds = [0.9, 0.52, 1.2, 0.44, 0.78, 1.05, 0.6], hs = kinds.map(function (r) { return cw * r; }), total = hs.reduce(function (a, b) { return a + b + gap; }, 0);
  var calm = line ? $.E.inOut3($.seg(t, tL, tL + 0.6)) : 0, scroll = (t - tin) * 520 * k * p.speed + Math.sin(t * 2.3) * 40 * k, post = function (i, y, op) {
    var h = hs[i], pad = cw * 0.06, m = $.rect(x, y, cw, h, { r: Math.min(22 * k, $.style.radius), fill: c.surface, stroke: c.line, sw: 1.5 * k, op: op });
    m += $.circle(x + pad + cw * 0.05, y + pad + cw * 0.05, cw * 0.05, { fill: $.rgba(c.fg, 0.22 * op) }) + $.rect(x + pad + cw * 0.13, y + pad + cw * 0.018, cw * 0.3, cw * 0.028, { r: cw * 0.014, fill: $.rgba(c.fg, 0.4 * op) }) + $.rect(x + pad + cw * 0.13, y + pad + cw * 0.062, cw * 0.18, cw * 0.022, { r: cw * 0.011, fill: $.rgba(c.fg, 0.2 * op) });
    var by = y + pad + cw * 0.14, bh = h - pad * 2 - cw * 0.14 - cw * 0.08;
    if (bh > cw * 0.2) m += $.rect(x + pad, by, cw - pad * 2, bh, { r: cw * 0.03, fill: $.rgba(i % 3 === 0 ? c.accent : i % 3 === 1 ? c.accent2 : c.fg, (i % 3 === 2 ? 0.1 : 0.26) * op) });
    else for (var j = 0; j < 2; j++) m += $.rect(x + pad, by + j * cw * 0.05, (cw - pad * 2) * (j ? 0.62 : 0.92), cw * 0.026, { r: cw * 0.013, fill: $.rgba(c.fg, 0.24 * op) });
    m += $.icon("heart", x + pad, y + h - pad - cw * 0.045, cw * 0.05, { color: $.rgba(c.fg, 0.5 * op), sw: 2 }) + $.icon("msg", x + pad + cw * 0.1, y + h - pad - cw * 0.045, cw * 0.05, { color: $.rgba(c.fg, 0.5 * op), sw: 2 }) + $.icon("share", x + cw - pad - cw * 0.05, y + h - pad - cw * 0.045, cw * 0.05, { color: $.rgba(c.fg, 0.5 * op), sw: 2 });
    return m;
  };
  var feed = "", y0 = -(((scroll % total) + total) % total);
  for (var rep = 0; rep < 4; rep++) { var yy = y0 + rep * total; for (var i = 0; i < kinds.length; i++) { if (yy + hs[i] > -40 && yy < H + 40) { feed += '<g transform="translate(0 ' + $.fx(34 * k * p.speed) + ')">' + post(i, yy, 0.25) + "</g>" + post(i, yy, 1); } yy += hs[i] + gap; } }
  s += M.part("feed", { at: tin, "in": "fade", dur: 0.4, out: "none", vary: false, box: { x: x, y: 0, w: cw, h: H } }, '<g opacity="' + $.fx(1 - 0.72 * calm) + '">' + feed + "</g>");
  // The frame's top and bottom fade the column out, so it reads as passing through.
  var gid = $.uid("sf");
  $.def('<linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c.bg + '" stop-opacity="1"/><stop offset="0.16" stop-color="' + c.bg + '" stop-opacity="0"/><stop offset="0.84" stop-color="' + c.bg + '" stop-opacity="0"/><stop offset="1" stop-color="' + c.bg + '" stop-opacity="1"/></linearGradient>');
  s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#' + gid + ')"/>';
  if (line) { var lay = setHeadline($, line, { x: W / 2, y: 0, maxW: A.w * 0.9, size: 120 * k, lines: 3 }); lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += H / 2 - lay.h / 2; }); }); s += drawHeadline($, M, "line", lay, tL + 0.2, {}); }
  return s;
}
