function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t);
  var tin = $.beat("in", 0.1), u = unit($, 0.05), R = u * 1.9, label = String(p.label || ""), cx = W / 2, cy = H / 2 - (label ? u * 0.75 : 0);
  // The mark as points round a closed curve; its length is measured so the dash can be set in px.
  var pts = [], N = 96, i;
  for (i = 0; i <= N; i++) {
    var a = (i / N) * Math.PI * 2, x, y;
    if (p.shape === "knot") { x = (Math.sin(a) + 2 * Math.sin(2 * a)) / 3; y = -(Math.cos(a) - 2 * Math.cos(2 * a)) / 3; }
    else if (p.shape === "hexagon") { var seg = Math.floor(((a / (Math.PI * 2)) * 6) % 6), f0 = ((a / (Math.PI * 2)) * 6) % 1, a0 = (seg / 6) * Math.PI * 2 - Math.PI / 2, a1 = ((seg + 1) / 6) * Math.PI * 2 - Math.PI / 2; x = Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * f0; y = Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * f0; }
    else { var e4 = 4, ca = Math.cos(a), sa = Math.sin(a); x = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / e4) * 0.86; y = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / e4) * 0.86; }
    pts.push([cx + x * R, cy + y * R]);
  }
  var d = "", L = 0;
  for (i = 0; i < pts.length; i++) { d += (i ? "L" : "M") + n2(pts[i][0]) + " " + n2(pts[i][1]); if (i) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); }
  var tt = Math.max(0, t - tin) * p.speed, head = (tt * 0.55) % 1, len = 0.26 + 0.2 * Math.sin(tt * 2.1), sw = R * 0.13;
  var track = '<path d="' + d + 'Z" fill="none" stroke="' + $.rgba(c.fg, 0.14) + '" stroke-width="' + n2(sw) + '" stroke-linejoin="round"/>';
  var dash = '<path d="' + d + 'Z" fill="none" stroke="' + c.accent + '" stroke-width="' + n2(sw) + '" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="' + n2(L * len) + " " + n2(L * (1 - len)) + '" stroke-dashoffset="' + n2(-L * head) + '"/>';
  // On a card, so the line and its words read on any footage.
  var lf = { size: u * 0.6, weight: 600 }, pad = u * 1.1, lw = label ? $.measure(label + "...", lf) : 0, cw = Math.max(R * 2 + pad * 2, lw + pad * 2), chh = pad * 2 + R * 2 + (label ? u * 0.9 + capSize($, lf) : 0);
  var card = uiBox($, cx - cw / 2, cy - R - pad, cw, chh, Math.min(u * 0.8, Math.max(10 * k, $.style.radius)), c.surface, "lg");
  var s = M.part("loader", { at: tin, "in": "pop", dur: 0.5, out: "fade", box: { x: cx - cw / 2, y: cy - R - pad, w: cw, h: chh } }, card + track + dash);
  if (label) { var dots = ".".repeat(1 + (Math.floor(tt * 2) % 3)), lx = cx - lw / 2; s += M.part("label", { at: tin + 0.2, "in": "fade", dur: 0.4, out: "fade" }, $.text(label, Object.assign({}, lf, { x: lx, y: capTopY($, lf, cy + R + u * 0.9), fill: c.fg })) + $.text(dots, Object.assign({}, lf, { x: lx + $.measure(label, lf), y: capTopY($, lf, cy + R + u * 0.9), fill: c.mute }))); }
  return s;
}
