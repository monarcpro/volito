function ground($, M, o) { return M.part("stage", { "in": "none", out: "none", vary: false }, stage($, o)); }
function frame(t, $) {
  var p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t);
  var tin = $.beat("in", 0.2), tall = p.device === "phone", side = A.wide && tall;
  var s = ground($, M, { light: side ? [0.68, 0.5] : [0.5, 0.58], depth: "rings" });
  var txt = String(p.headline || "").trim(), kick = String(p.kicker || "").trim();
  // The words: beside a phone on a wide frame, else above the device.
  var tw = side ? A.w * 0.44 : A.w * 0.9, tx = side ? A.x : W / 2, anchor = side ? "start" : "middle";
  var lay = txt ? setHeadline($, txt, { x: tx, y: 0, maxW: tw, size: (side ? 104 : 84) * k, lines: side ? 3 : 2, anchor: anchor }) : null;
  var hk = kick ? 30 * k * 2.3 : 0, th = (lay ? lay.h : 0) + hk, gap = lay || kick ? 46 * k : 0;
  var dh, dw, dx, dy, ty;
  if (side) { dh = A.h * 0.94; dw = phoneSize(dh).w; dx = A.x + A.w * 0.5 + (A.w * 0.5 - dw) / 2; dy = H / 2 - dh / 2; ty = H / 2 - th / 2; }
  else {
    var availH = A.h - th - gap;
    if (tall) { dh = availH; dw = phoneSize(dh).w; }
    else if (p.device === "tablet") { dw = Math.min(A.w * 0.86, availH * 1.36); dh = dw / 1.36; }
    else { var ratio = A.tall ? 0.95 : A.wide ? 1.62 : 1.25; dw = Math.min(A.w * (A.wide ? 0.74 : 0.96), availH * ratio); dh = Math.min(availH, dw / ratio); }
    ty = A.y + (A.h - th - gap - dh) / 2; dx = W / 2 - dw / 2; dy = ty + th + gap;
  }
  if (kick) { var eb = eyebrow($, kick, tx, ty, { anchor: anchor }); s += M.part("kicker", { at: tin, "in": "fade", dur: 0.5, out: "none", box: { x: eb.x, y: ty, w: eb.w, h: eb.h } }, eb.m); }
  if (lay) { lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += ty + hk; }); }); s += drawHeadline($, M, "headline", lay, tin + 0.15, {}); }
  // The screen, and the second one crossing in.
  var sw = $.E.inOut3($.seg(t, p.swapAt, p.swapAt + 0.5)), hasSecond = !!($.media && $.media.second), m;
  var fl = Math.sin((t - tin) * 0.9) * 7 * k;
  if (tall) {
    var inner = $.media && $.media.screenshot ? $.image("screenshot", 0, 0, 390, 844, { fit: "cover" }) : appScreen($, "home", { t: t, from: tin + 0.8 });
    if (hasSecond && sw > 0) inner += '<g opacity="' + $.fx(sw) + '">' + $.image("second", 0, 0, 390, 844, { fit: "cover" }) + "</g>";
    m = phone($, dx, dy, dw, inner);
  } else if (p.device === "tablet") {
    var bz = dw * 0.024, b = { x: dx + bz, y: dy + bz, w: dw - bz * 2, h: dh - bz * 2 };
    m = $.rect(dx, dy, dw, dh, { r: dw * 0.045, fill: "#0E0F12", stroke: "#3A3D45", sw: 3 * k, shadow: "lg" }) + $.clip(b.x, b.y, b.w, b.h, dw * 0.03, $.rect(b.x, b.y, b.w, b.h, { fill: c.surface }) + screenIn($, t, "screenshot", b, { from: tin + 0.8 }).m + (hasSecond && sw > 0 ? '<g opacity="' + $.fx(sw) + '">' + $.image("second", b.x, b.y, b.w, b.h, { fit: "cover" }) + "</g>" : ""));
  } else {
    var win = windowUI($, dx, dy, dw, dh, p.device === "browser" ? { url: p.url } : { title: p.url });
    m = win.m + $.clip(win.body.x, win.body.y, win.body.w, win.body.h, 0, screenIn($, t, "screenshot", win.body, { from: tin + 0.8 }).m + (hasSecond && sw > 0 ? '<g opacity="' + $.fx(sw) + '">' + $.image("second", win.body.x, win.body.y, win.body.w, win.body.h, { fit: "cover" }) + "</g>" : ""));
  }
  s += M.part("device", { at: tin + 0.25, "in": "rise", distance: 90, dur: 0.9, ease: "expo", out: "none", box: { x: dx, y: dy, w: dw, h: dh } }, '<g transform="translate(0 ' + $.fx(fl) + ')">' + m + "</g>");
  return s;
}
