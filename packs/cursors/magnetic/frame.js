function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.15);
  const icons = ["search", "image", "link", "star", "send"], n = icons.length, pick = Math.max(0, Math.min(n - 1, Math.round(p.press) - 1));
  const b = (A.tall ? 124 : 120) * k, gap = 18 * k, pad = 20 * k, tw = n * b + (n - 1) * gap + pad * 2, th = b + pad * 2;
  const tx = W / 2 - tw / 2, ty = p.position === "top" ? A.y + 40 * k : p.position === "bottom" ? A.y + A.h - th - 40 * k : H / 2 - th / 2;
  const centre = function (i) { return [tx + pad + i * (b + gap) + b / 2, ty + pad + b / 2]; };
  // The visit: every button in turn, a dwell on each, the press on one of them.
  const t0 = tin + 0.7, step = 0.5, tEnd = t0 + n * step, start = [tx - 150 * k, ty + th + 110 * k], end = [tx + tw + 170 * k, ty - 90 * k];
  let pos, held = -1, pull = 0;
  if (t < t0) pos = glide($, t, tin + 0.1, t0, start, centre(0), 0.2);
  else if (t < tEnd) { const i = Math.min(n - 1, Math.floor((t - t0) / step)), u = (t - t0 - i * step) / step; held = i; pull = u < 0.62 ? 1 : 1 - (u - 0.62) / 0.38; const cA = centre(i), cB = centre(Math.min(n - 1, i + 1)), mv = $.E.inOut3($.clamp((u - 0.62) / 0.38)); pos = i === n - 1 ? cA : [cA[0] + (cB[0] - cA[0]) * mv, cA[1]]; if (i === n - 1) pull = 1; }
  else pos = glide($, t, tEnd, tEnd + 0.7, centre(n - 1), end, 0.2);
  const tPress = t0 + pick * step + 0.3, pr = $.bump(t, tPress, 0.06, 0.18);
  let bar = $.rect(tx, ty, tw, th, { r: th * 0.3, fill: c.surface, stroke: c.line, sw: 1.5 * k, shadow: "lg" });
  for (let i = 0; i < n; i++) {
    const cc = centre(i), on = t > tPress + 0.06 && i === pick, near = i === held ? pull : 0;
    // The icon leans toward the pointer while it is held.
    const lean = near * 5 * k, dx = i === held ? Math.max(-1, Math.min(1, (pos[0] - cc[0]) / (b * 0.5))) * lean : 0;
    if (on) bar += $.rect(cc[0] - b / 2, cc[1] - b / 2, b, b, { r: b * 0.28, fill: c.accent });
    bar += $.icon(icons[i], cc[0] - b * 0.2 + dx, cc[1] - b * 0.2, b * 0.4, { color: on ? $.on(c.accent) : near > 0.3 ? c.fg : c.mute, sw: 2.2 });
  }
  let s = M.part("toolbar", { at: tin, "in": "rise", distance: 30, dur: 0.5, out: "fade", box: { x: tx, y: ty, w: tw, h: th } }, bar);
  // The pointer: a dot that spreads into the plate of the button holding it.
  const dotR = 15 * k, e = held >= 0 ? $.E.out3(pull) : 0, pw = dotR * 2 + (b - dotR * 2) * e, hc = held >= 0 ? centre(held) : pos;
  const px = pos[0] + (hc[0] - pos[0]) * e * 0.85, py = pos[1] + (hc[1] - pos[1]) * e * 0.85, sc = 1 - 0.08 * pr;
  s += M.part("cursor", { at: tin + 0.1, "in": "fade", dur: 0.2, out: "fade" }, '<g transform="' + $.tf({ s: sc, ox: px, oy: py }) + '">' + $.rect(px - pw / 2, py - pw / 2, pw, pw, { r: dotR + (b * 0.28 - dotR) * e, fill: $.rgba(c.fg, 0.16 + 0.1 * (1 - e)), stroke: $.rgba(c.fg, 0.5), sw: 2 * k }) + "</g>" + clickRings($, t, tPress, centre(pick)[0], centre(pick)[1], c.accent, 44 * k));
  if (t >= tPress) $.pop(t, tPress);
  return s;
}
