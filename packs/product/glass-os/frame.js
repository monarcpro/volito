function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.2), desk = p.device === "desktop", head = String(p.headline || ""), beside = A.wide && head;
  let s = stageOn($, M, { light: [beside ? 0.66 : 0.5, 0.46], depth: "none" });
  const icons = ["mail", "calendar", "chat", "chart", "search", "camera", "mic", "map", "bell", "dollar", "play", "heart"], tones = [c.accent, c.accent2, c.green];
  // A screen W0 × H0 in its own units: wallpaper, then glass over it.
  const screen = function (W0, H0, u) {
    const wall = function (lift) { return $.rect(0, 0, W0, H0, { fill: "#0A0B12" }) + $.circle(W0 * 0.25, H0 * 0.3 + Math.sin(t * 0.4) * 20 * u, W0 * 0.7, { fill: $.gradient([[0, $.mix(c.accent, "#FFFFFF", lift), 0.95], [1, c.accent, 0]], { radial: true }) }) + $.circle(W0 * 0.85, H0 * 0.62 + Math.cos(t * 0.33) * 20 * u, W0 * 0.7, { fill: $.gradient([[0, $.mix(c.accent2, "#FFFFFF", lift), 0.9], [1, c.accent2, 0]], { radial: true }) }) + $.circle(W0 * 0.4, H0 * 1.0, W0 * 0.55, { fill: $.gradient([[0, $.mix(c.green, "#FFFFFF", lift), 0.7], [1, c.green, 0]], { radial: true }) }); };
    const glass = function (x, y, w, h, r, inner) {
      const id = $.uid("go");
      $.def('<clipPath id="' + id + '"><rect x="' + $.fx(x) + '" y="' + $.fx(y) + '" width="' + $.fx(w) + '" height="' + $.fx(h) + '" rx="' + $.fx(r) + '"/></clipPath>');
      return '<g clip-path="url(#' + id + ')"><g transform="translate(' + $.fx(-10 * u) + ' 0)">' + wall(0.4) + "</g>" + $.rect(x, y, w, h, { fill: "#FFFFFF", op: 0.16 }) + "</g>" + $.rect(x, y, w, h, { r: r, stroke: "rgba(255,255,255,0.55)", sw: 1.4 * u }) + (inner || "");
    };
    let m = wall(0);
    if (desk) {
      // A menu bar, a window with a frosted sidebar, a dock.
      m += glass(0, 0, W0, 30 * u, 0, $.text(String(p.title || "App"), { family: $.font("text").family, weight: 700, size: 15 * u, x: 46 * u, y: 7 * u, fill: "#FFFFFF" }) + $.circle(20 * u, 15 * u, 7 * u, { fill: "#FFFFFF" }));
      const wx = W0 * 0.14, wy = H0 * 0.14, ww = W0 * 0.72, wh = H0 * 0.62, a = $.E.out3($.seg(t, tin + 0.5, tin + 1.1));
      m += $.g({ op: a, transform: $.tf({ s: 0.94 + 0.06 * a, ox: W0 / 2, oy: H0 / 2 }) }, $.rect(wx, wy + 12 * u, ww, wh, { r: 16 * u, fill: "#000000", op: 0.25 }), $.rect(wx, wy, ww, wh, { r: 16 * u, fill: "#F6F7FA" }), glass(wx, wy, ww * 0.26, wh, 16 * u, ""),
        [0, 1, 2].map(function (i) { return $.circle(wx + (18 + i * 18) * u, wy + 18 * u, 5.5 * u, { fill: ["#FF5F57", "#FEBC2E", "#28C840"][i] }); }).join(""),
        [0, 1, 2, 3, 4].map(function (i) { return $.rect(wx + 16 * u, wy + (52 + i * 30) * u, ww * 0.26 - 32 * u, 20 * u, { r: 6 * u, fill: "#FFFFFF", op: i === 1 ? 0.5 : 0.16 }); }).join(""),
        $.text(String(p.title || ""), { family: $.font("display").family, weight: $.font("display").weight, size: 26 * u, x: wx + ww * 0.26 + 26 * u, y: wy + 30 * u, fill: "#14161C" }), $.text(String(p.line || ""), { family: $.font("text").family, weight: 500, size: 15 * u, x: wx + ww * 0.26 + 26 * u, y: wy + 68 * u, fill: "#5B6272" }),
        [0, 1, 2].map(function (i) { return $.rect(wx + ww * 0.26 + 26 * u + i * ((ww * 0.74 - 52 * u) / 3), wy + 110 * u, (ww * 0.74 - 52 * u) / 3 - 12 * u, wh - 140 * u, { r: 12 * u, fill: tones[i], op: 0.9 }); }).join(""));
      const dw = 8 * 52 * u + 20 * u, dx = (W0 - dw) / 2, dy = H0 - 66 * u;
      m += glass(dx, dy, dw, 56 * u, 18 * u, icons.slice(0, 8).map(function (ic, i) { return $.rect(dx + 14 * u + i * 52 * u, dy + 8 * u, 40 * u, 40 * u, { r: 11 * u, fill: tones[i % 3] }) + $.icon(ic, dx + 14 * u + i * 52 * u + 9 * u, dy + 17 * u, 22 * u, { color: $.on(tones[i % 3]), sw: 2 }); }).join(""));
    } else {
      // Rows of glass icons, a dock, and a notification dropping from the top.
      const cs = 68 * u, gx = (W0 - 4 * cs) / 5;
      for (let i = 0; i < 12; i++) { const x = gx + (i % 4) * (cs + gx), y = 170 * u + Math.floor(i / 4) * (cs + 44 * u), a = $.E.out3($.seg(t, tin + 0.3 + i * 0.04, tin + 0.7 + i * 0.04)); m += $.g({ op: a, transform: $.tf({ s: 0.7 + 0.3 * a, ox: x + cs / 2, oy: y + cs / 2 }) }, glass(x, y, cs, cs, 19 * u, $.icon(icons[i], x + 17 * u, y + 17 * u, 34 * u, { color: "#FFFFFF", sw: 2.2 }))); }
      m += glass(18 * u, H0 - 118 * u, W0 - 36 * u, 96 * u, 34 * u, [0, 1, 2, 3].map(function (i) { const x = 18 * u + gx - 4 * u + i * (cs + gx - 4 * u); return $.rect(x, H0 - 104 * u, cs, cs, { r: 19 * u, fill: tones[i % 3] }) + $.icon(icons[i + 4], x + 17 * u, H0 - 87 * u, 34 * u, { color: $.on(tones[i % 3]), sw: 2.2 }); }).join(""));
      m += $.text("9:41", { family: $.font("text").family, weight: 700, size: 17 * u, x: 34 * u, y: 20 * u, fill: "#FFFFFF" });
      const at = tin + 1.4, g = t <= at ? 0 : Math.min(1.06, $.spring(t - at, 2, 6));
      if (g > 0) m += $.g({ transform: $.tf({ y: (g - 1) * 150 * u }) }, glass(14 * u, 58 * u, W0 - 28 * u, 84 * u, 26 * u, $.rect(28 * u, 72 * u, 52 * u, 52 * u, { r: 14 * u, fill: c.accent }) + $.icon("calendar", 41 * u, 85 * u, 26 * u, { color: $.on(c.accent), sw: 2.2 }) + $.text(String(p.title || ""), { family: $.font("text").family, weight: 700, size: 17 * u, x: 94 * u, y: 76 * u, fill: "#FFFFFF" }) + $.text(String(p.line || ""), { family: $.font("text").family, weight: 500, size: 15 * u, x: 94 * u, y: 100 * u, fill: "rgba(255,255,255,0.78)" })));
    }
    return m;
  };
  // The device, with a camera easing in on it.
  const push = 1 + 0.05 * $.E.inOut2($.seg(t, tin, $.dur)), dcx = beside ? A.x + A.w * 0.7 : W / 2, dcy = H / 2 + (head && !beside ? 60 * k : 0);
  let dev;
  if (desk) {
    const dw = Math.min(beside ? A.w * 0.56 : A.w * 0.96, (A.h * (head && !beside ? 0.7 : 0.86)) * 1.6), dh = dw / 1.6, x = dcx - dw / 2, y = dcy - dh / 2 - 20 * k, u = dw / 1000, id = $.uid("gd");
    $.def('<clipPath id="' + id + '"><rect x="0" y="0" width="1000" height="625" rx="14"/></clipPath>');
    dev = $.rect(x - 14 * k, y - 14 * k, dw + 28 * k, dh + 28 * k, { r: 26 * k, fill: "#15171C", shadow: "lg" }) + '<g transform="translate(' + $.fx(x) + " " + $.fx(y) + ") scale(" + $.fx(u) + ')"><g clip-path="url(#' + id + ')">' + screen(1000, 625, 1) + "</g></g>" + $.rect(dcx - dw * 0.62, y + dh + 14 * k, dw * 1.24, 22 * k, { r: 11 * k, fill: "#2A2D35" }) + $.rect(dcx - dw * 0.1, y + dh + 14 * k, dw * 0.2, 8 * k, { r: 4 * k, fill: "#15171C" });
  } else {
    const ps = phoneSize(Math.min(A.h * (head && !beside ? 0.78 : 0.96), (beside ? A.w * 0.4 : A.w * 0.8) * 2.06));
    dev = phone($, dcx - ps.w / 2, dcy - ps.h / 2, ps.w, screen(390, 844, 1), { screen: "#0A0B12" });
  }
  s += M.part("device", { at: tin, in: "rise", distance: 60, dur: 0.8, out: "fade", box: { x: dcx - 300 * k, y: dcy - 300 * k, w: 600 * k, h: 600 * k } }, $.g({ transform: $.tf({ s: push, ox: dcx, oy: dcy }) }, dev));
  if (head) { const lay = setHeadline($, head, beside ? { x: A.x, y: H / 2 - 80 * k, maxW: A.w * 0.4, size: 96 * k, lines: 3, anchor: "start" } : { x: W / 2, y: A.y, maxW: A.w * 0.92, size: 76 * k, lines: 2 }); s += drawHeadline($, M, "headline", lay, tin + 0.5, {}); }
  return s;
}
