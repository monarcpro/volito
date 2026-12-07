function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function headTop($, M, txt, at, size) { if (!String(txt || "").trim()) return { m: "", h: 0 }; var A = safeArea($), lay = setHeadline($, txt, { x: $.W / 2, y: A.y, maxW: A.w * 0.92, size: (size || 80) * $.k, lines: 2 }); return { m: drawHeadline($, M, "headline", lay, at, {}), h: lay.h + 44 * $.k }; }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), tF = Math.max(tin + 0.3, $.beat("flood", p.floodAt)), regs = (p.regions || []).slice(0, 6);
  var s = ground($, M, { light: [0.5, 0.5], depth: "grid" });
  var pw = Math.min(A.w * 0.94, A.h * 0.9 * 1.5), ph = pw / 1.5; if (ph > A.h * 0.9) { ph = A.h * 0.9; pw = ph * 1.5; } if (pw > A.w * 0.94) { pw = A.w * 0.94; ph = Math.min(A.h * 0.9, pw / (A.tall ? 0.9 : 1.2)); }
  var px = W / 2 - pw / 2, py = H / 2 - ph / 2, r = Math.min(26 * k, $.style.radius), X = function (v) { return px + (pw * v) / 100; }, Y = function (v) { return py + (ph * v) / 100; };
  var pic;
  if ($.media && $.media.image) pic = $.image("image", px, py, pw, ph, { r: r, fit: "cover" });
  else {
    // A desk by a window: enough of a picture to read as one.
    var gid = $.uid("sg");
    $.def('<linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B3A55"/><stop offset="0.7" stop-color="#3D4A66"/><stop offset="1" stop-color="#1F2738"/></linearGradient>');
    pic = '<rect x="' + $.fx(px) + '" y="' + $.fx(py) + '" width="' + $.fx(pw) + '" height="' + $.fx(ph) + '" fill="url(#' + gid + ')"/>';
    pic += $.rect(X(36), Y(6), pw * 0.3, ph * 0.3, { r: 6 * k, fill: "#7C93B8" }) + $.line(X(51), Y(6), X(51), Y(36), { stroke: "#2B3A55", sw: 5 * k }) + $.rect(px, Y(72), pw, ph * 0.28, { fill: "#6B4A36" }) + $.rect(px, Y(72), pw, ph * 0.03, { fill: "#8A6148" });
    pic += $.rect(X(34), Y(40), pw * 0.32, ph * 0.26, { r: 8 * k, fill: "#1A1F2B" }) + $.rect(X(35.2), Y(41.6), pw * 0.296, ph * 0.21, { r: 4 * k, fill: "#3F6FD8" }) + '<polygon points="' + $.fx(X(30)) + "," + $.fx(Y(72)) + " " + $.fx(X(70)) + "," + $.fx(Y(72)) + " " + $.fx(X(66)) + "," + $.fx(Y(66)) + " " + $.fx(X(34)) + "," + $.fx(Y(66)) + '" fill="#9AA3B2"/>';
    pic += $.rect(X(75), Y(56), pw * 0.09, ph * 0.16, { r: 6 * k, fill: "#E8E2D6" }) + $.path("M" + $.fx(X(84)) + " " + $.fx(Y(60)) + "q" + $.fx(pw * 0.03) + " " + $.fx(ph * 0.04) + " 0 " + $.fx(ph * 0.08), { stroke: "#E8E2D6", sw: 6 * k });
    pic += $.rect(X(11.5), Y(56), pw * 0.09, ph * 0.16, { r: 5 * k, fill: "#B8674A" }) + '<ellipse cx="' + $.fx(X(16)) + '" cy="' + $.fx(Y(40)) + '" rx="' + $.fx(pw * 0.065) + '" ry="' + $.fx(ph * 0.17) + '" fill="#3E8E5A"/><ellipse cx="' + $.fx(X(12)) + '" cy="' + $.fx(Y(44)) + '" rx="' + $.fx(pw * 0.035) + '" ry="' + $.fx(ph * 0.1) + '" fill="#2F7147"/>';
    pic += $.line(X(83), Y(44), X(83), Y(72), { stroke: "#C9CED8", sw: 6 * k }) + '<polygon points="' + $.fx(X(77)) + "," + $.fx(Y(26)) + " " + $.fx(X(89)) + "," + $.fx(Y(26)) + " " + $.fx(X(86)) + "," + $.fx(Y(10)) + " " + $.fx(X(80)) + "," + $.fx(Y(10)) + '" fill="#F2C14E"/>';
    pic = $.clip(px, py, pw, ph, r, pic);
  }
  s += M.part("picture", { at: tin, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: { x: px, y: py, w: pw, h: ph } }, $.rect(px, py, pw, ph, { r: r, fill: "#111318", shadow: "lg" }) + pic);
  // The HUD flickers on for two frames, then the masks flood region by region in eight steps.
  var q = $.step(t, 24), flick = t >= tF && t < tF + 0.17 ? (Math.floor((q - tF) * 24) % 2 ? 0.25 : 1) : 1, cols = [c.accent, c.accent2, "#F59E0B", "#EC4899", "#22C55E", "#06B6D4"], masks = "";
  var lf = Object.assign({}, $.font("mono"), { size: 24 * k, weight: 700, ls: 0.06 });
  regs.forEach(function (rg, i) {
    var at = tF + 0.15 + i * 0.32; if (t < at) return;
    var x = X(Math.max(0, Math.min(98, Number(rg.x) || 0))), y = Y(Math.max(0, Math.min(98, Number(rg.y) || 0))), w = Math.min(px + pw - x, (pw * (Number(rg.w) || 10)) / 100), h = Math.min(py + ph - y, (ph * (Number(rg.h) || 10)) / 100), col = cols[i % 6];
    var steps = 8, fill = Math.min(steps, Math.floor((q - at) * 24) + 1) / steps;
    masks += $.rect(x, y, w, h * fill, { r: 6 * k, fill: $.rgba(col, 0.36) });
    if (fill >= 1) {
      var L = Math.min(w, h) * 0.2, b = function (bx, by, dx, dy) { return $.path("M" + $.fx(bx) + " " + $.fx(by + dy * L) + "V" + $.fx(by) + "H" + $.fx(bx + dx * L), { stroke: col, sw: 4 * k, fill: "none" }); };
      masks += b(x, y, 1, 1) + b(x + w, y, -1, 1) + b(x, y + h, 1, -1) + b(x + w, y + h, -1, -1);
      var label = String(rg.label || "").toUpperCase() + "  " + (0.99 - ((i * 37) % 9) / 100).toFixed(2), lw = $.measure(label, lf) + lf.size * 0.06 * label.length + 26 * k, lh = lf.size * 1.9, ly = y - lh - 6 * k < py ? y + 6 * k : y - lh - 6 * k, lx = Math.min(x, px + pw - lw);
      masks += $.rect(lx, ly, lw, lh, { r: 5 * k, fill: col }) + $.text(label, Object.assign({}, lf, { x: lx + 13 * k, y: midY($, lf, ly + lh / 2), fill: $.on(col) }));
    }
    $.bump(t, at);
  });
  s += M.part("masks", { "in": "none", out: "none", vary: false }, '<g opacity="' + $.fx(flick) + '">' + masks + "</g>");
  return s;
}
