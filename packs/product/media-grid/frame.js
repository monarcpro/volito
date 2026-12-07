function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), cap = String(p.caption || ""), cf = Object.assign({}, $.font("mono"), { size: 28 * k, weight: 700, ls: 0.08 });
  var s = M.part("stage", { "in": "none", out: "none", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  var ch = cap ? cf.size * 2.6 : 0, gx = A.x, gy = A.y, gw = A.w, gh = A.h - ch, g = 20 * k, tall = A.tall, cells = [];
  var grid = function (cols, rows) { var cw = (gw - g * (cols - 1)) / cols, rh = (gh - g * (rows - 1)) / rows; for (var r = 0; r < rows; r++) for (var i = 0; i < cols; i++) cells.push([gx + i * (cw + g), gy + r * (rh + g), cw, rh]); };
  if (p.layout === "2-up") tall ? grid(1, 2) : grid(2, 1);
  else if (p.layout === "3-up") tall ? grid(1, 3) : grid(3, 1);
  else if (p.layout === "4-up") grid(2, 2);
  else if (p.layout === "3x2") tall ? grid(2, 3) : grid(3, 2);
  else if (tall) { var hh = gh * 0.58; cells.push([gx, gy, gw, hh]); var w2 = (gw - g) / 2; cells.push([gx, gy + hh + g, w2, gh - hh - g], [gx + w2 + g, gy + hh + g, w2, gh - hh - g]); }
  else { var hw = gw * 0.62, h2 = (gh - g) / 2; cells.push([gx, gy, hw, gh], [gx + hw + g, gy, gw - hw - g, h2], [gx + hw + g, gy + h2 + g, gw - hw - g, h2]); }
  var tints = [c.accent, c.accent2, c.fg, c.accent2, c.accent, c.fg], icons = ["image", "mountain", "camera", "video", "user", "waves"];
  cells.forEach(function (q, i) {
    var at = tin + 0.15 + i * 0.12, name = "image" + (i + 1), r = Math.min(30 * k, $.style.radius), settle = 1.12 - 0.12 * $.E.out3($.seg(t, at, at + 1.6)) + 0.03 * $.seg(t, at + 1.6, $.dur), inner;
    if ($.media && $.media[name]) inner = $.image(name, q[0], q[1], q[2], q[3], { fit: "cover" });
    else { var gid = $.uid("mg"); $.def('<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + $.mix(c.surface, tints[i % 6], 0.42) + '"/><stop offset="1" stop-color="' + $.mix(c.surface, tints[(i + 1) % 6], 0.16) + '"/></linearGradient>'); var is = Math.min(q[2], q[3]) * 0.2; inner = '<rect x="' + $.fx(q[0]) + '" y="' + $.fx(q[1]) + '" width="' + $.fx(q[2]) + '" height="' + $.fx(q[3]) + '" fill="url(#' + gid + ')"/>' + $.icon(icons[i % 6], q[0] + q[2] / 2 - is / 2, q[1] + q[3] / 2 - is / 2, is, { color: $.rgba(c.fg, 0.4), sw: 2 }); }
    s += M.part("frames", { at: at, "in": "pop", dur: 0.6, ease: "expo", out: "none", box: { x: q[0], y: q[1], w: q[2], h: q[3] } }, $.clip(q[0], q[1], q[2], q[3], r, '<g transform="' + $.tf({ s: settle, ox: q[0] + q[2] / 2, oy: q[1] + q[3] / 2 }) + '">' + inner + "</g>") + $.rect(q[0], q[1], q[2], q[3], { r: r, fill: "none", stroke: c.line, sw: 1.5 * k }));
  });
  if (cap) s += M.text("caption", Object.assign({ at: tin + 0.9, "in": "fade", dur: 0.6, out: "none" }, fitFont($, cap.toUpperCase(), "mono", cf.size, A.w, { weight: 700, ls: 0.08 }), { x: W / 2, y: midY($, cf, gy + gh + ch * 0.62), anchor: "middle", fill: c.mute }), cap.toUpperCase());
  return s;
}
