function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tin = $.beat("in", 0.1), D = $.dur, SW = Math.min(W, H * 1.6), SH = SW / 1.6;
  // Shots: where on the screen the lens looks (fractions), how close, how it leans, the cast of the grade, where it is sharp.
  const all = [[0.34, 0.36, 1.25, -9, 5, "#FFB36B", 0.3], [0.7, 0.42, 2.1, 7, -4, "#6BB6FF", 0.74], [0.42, 0.7, 1.7, -5, -7, "#C58BFF", 0.4], [0.5, 0.5, 1.05, 4, 3, "#7BFFC9", 0.5]], n = Math.max(1, Math.min(4, Math.round(p.shots))), each = (D - tin) / n;
  const i = Math.min(n - 1, Math.max(0, Math.floor((t - tin) / each))), g = n > 1 ? $.E.inOut3($.seg(t, tin + (i + 1) * each - 0.9, tin + (i + 1) * each)) : 0, a = all[i], b = all[Math.min(n - 1, i + 1)], L = function (q) { return $.lerp(a[q], b[q], g); };
  const drift = Math.sin(t * 0.4) * 0.012, fx0 = L(0) + drift, fy0 = L(1), z = L(2) * (Math.max(W / SW, H / SH)) * (1 + 0.04 * Math.sin(t * 0.5)), skew = L(3), rot = L(4), foc = L(6);
  const tf = "translate(" + $.fx(W / 2) + " " + $.fx(H / 2) + ") rotate(" + $.fx(rot) + ") skewX(" + $.fx(skew) + ") scale(" + n5(z) + ") translate(" + $.fx(-SW * fx0) + " " + $.fx(-SH * fy0) + ")";
  const ui = $.rect(-SW * 0.025, -SW * 0.025, SW * 1.05, SH + SW * 0.05, { r: SW * 0.02, fill: "#0A0B0E" }) + $.rect(0, 0, SW, SH, { fill: c.surface }) + screenIn($, t, "screenshot", { x: 0, y: 0, w: SW, h: SH }, {}).m;
  // The display's own pixels: a fine dark grid with a breath of colour in it, drawn on the screen so it grows as the lens closes in.
  const px = $.uid("fs"), cs = Math.max(3, Math.round(SW / 320));
  $.def('<pattern id="' + px + '" width="' + cs + '" height="' + cs + '" patternUnits="userSpaceOnUse"><rect width="' + cs + '" height="' + cs + '" fill="#000" opacity="0.5"/><rect x="' + cs * 0.08 + '" y="' + cs * 0.08 + '" width="' + cs * 0.24 + '" height="' + cs * 0.8 + '" fill="#FF5A5A"/><rect x="' + cs * 0.38 + '" y="' + cs * 0.08 + '" width="' + cs * 0.24 + '" height="' + cs * 0.8 + '" fill="#5AFF7A"/><rect x="' + cs * 0.68 + '" y="' + cs * 0.08 + '" width="' + cs * 0.24 + '" height="' + cs * 0.8 + '" fill="#5A8BFF"/></pattern>');
  const grid = Number(p.pixels) > 0 ? $.rect(0, 0, SW, SH, { fill: "url(#" + px + ")", op: Math.min(0.5, 0.13 * Number(p.pixels) * Math.max(0.6, z)) }) : "";
  let s = $.rect(0, 0, W, H, { fill: "#050608" }) + '<g transform="' + tf + '">' + ui + grid + "</g>";
  // Away from the plane of focus the picture softens: a blurred copy, shown more the further across the frame from where the lens is sharp.
  if (Number(p.blur) > 0) {
    const bl = $.uid("fs"), mk = $.uid("fs"), gr = $.uid("fs");
    $.def('<filter id="' + bl + '" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="' + $.fx(9 * k * Number(p.blur)) + '"/></filter><linearGradient id="' + gr + '" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="' + $.fx(Math.min(1, foc * 1.5)) + '"/><stop offset="' + $.fx(foc) + '" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="' + $.fx(Math.min(1, (1 - foc) * 1.5)) + '"/></linearGradient><mask id="' + mk + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><rect width="' + W + '" height="' + H + '" fill="url(#' + gr + ')"/></mask>');
    s += '<g mask="url(#' + mk + ')"><g filter="url(#' + bl + ')">' + $.rect(0, 0, W, H, { fill: "#050608" }) + '<g transform="' + tf + '">' + ui + "</g></g></g>";
  }
  // The grade of the shot, the fall-off of the lens, a little glare.
  s += $.rect(0, 0, W, H, { fill: $.mix(a[5], b[5], g), op: 0.1 }) + $.rect(0, 0, W, H, { fill: $.gradient([[0, "#FFFFFF", 0.1], [0.5, "#FFFFFF", 0]], { angle: 120 + rot * 2 }) }) + $.vignette({ a: 0.6, inner: 0.35 });
  s = M.part("screen", { at: tin, in: "fade", dur: 0.5, out: "none", vary: false }, s);
  if (p.caption) { const cf = fitFont($, String(p.caption), "mono", 30 * k, W * 0.8, { ls: 0.1 }); s += M.text("caption", Object.assign({ at: tin + 0.6, in: "fade", dur: 0.5, out: "fade" }, cf, { x: W / 2, y: H - safeArea($).y - cf.size * 1.4, anchor: "middle", fill: "#E8ECF2" }), String(p.caption).toUpperCase()); }
  return s;
}
