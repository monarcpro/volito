function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.15);
  const ph = Math.min(A.h * (A.tall ? 0.78 : 0.94), A.w * 1.7), sz = phoneFrameSize(ph), pw = sz.w, px = W / 2 - pw / 2, py = H / 2 - ph / 2;
  // Timings: the pull, the wait armed, the release into the spinner, the snap back.
  const t0 = tin + 0.9, tArm = t0 + 0.9, tRel = tArm + 0.35, tDone = tRel + 0.95, tBack = tDone + 0.35;
  const drag = t < t0 ? 0 : t < tRel ? $.E.out3($.seg(t, t0, tArm)) * 300 : 0;
  // Rubber band: the list follows less and less of the finger.
  let off = drag > 0 ? 150 * (1 - Math.exp(-drag / 170)) * 1.25 : 0;
  if (t >= tRel) off = t < tDone ? 150 * (1 - Math.exp(-300 / 170)) * 1.25 + (64 - 150 * (1 - Math.exp(-300 / 170)) * 1.25) * $.E.out3($.seg(t, tRel, tRel + 0.25)) : 64 * (1 - $.E.out3($.seg(t, tDone, tBack)));
  const armed = off > 96 || (t >= tArm && t < tRel), loading = t >= tRel && t < tDone;
  const rows = [String(p.fresh || "")].concat((p.rows || []).map(function (r) { return String(r && typeof r === "object" ? r[Object.keys(r)[0]] : r); })).slice(0, 7);
  const showFresh = t >= tDone, list = showFresh ? rows : rows.slice(1), rh = 86, top = 128;
  let inner = '<rect width="390" height="844" fill="' + c.surface + '"/>';
  // The indicator in the gap the pull opens.
  const iy = top + off / 2 - 4;
  if (off > 6) {
    if (loading) { const a0 = (t - tRel) * 420; inner += '<g transform="rotate(' + $.fx(a0) + " 195 " + $.fx(iy) + ')"><circle cx="195" cy="' + $.fx(iy) + '" r="15" fill="none" stroke="' + c.accent + '" stroke-width="4" stroke-linecap="round" stroke-dasharray="62 32"/></g>'; }
    else { const q = Math.min(1, off / 96); inner += '<g opacity="' + $.fx(q) + '" transform="rotate(' + (armed ? 180 : 0) + " 195 " + $.fx(iy) + ')">' + $.icon("arrowDown", 195 - 14, iy - 14, 28, { color: armed ? c.accent : c.mute, sw: 2.6 }) + "</g>"; }
  }
  let body = "";
  list.forEach(function (label, i) {
    const y = top + off + i * rh, isNew = showFresh && i === 0, e = isNew ? $.E.out3($.seg(t, tDone, tDone + 0.4)) : 1;
    body += '<g opacity="' + $.fx(e) + '">' + (isNew ? '<rect x="12" y="' + $.fx(y + 6) + '" width="366" height="' + (rh - 12) + '" rx="16" fill="' + $.rgba(c.accent, 0.14) + '"/>' : "");
    body += '<circle cx="48" cy="' + $.fx(y + rh / 2) + '" r="20" fill="' + (isNew ? c.accent : $.rgba(c.fg, 0.1)) + '"/>' + $.text(label, { x: 84, y: y + rh / 2 - 21, size: 17, weight: 600, fill: c.fg }) + $.text(isNew ? "Just now" : (i + (showFresh ? 0 : 1)) * 2 + "h ago", { x: 84, y: y + rh / 2 + 4, size: 13.5, weight: 500, fill: c.mute }) + "</g>";
    if (!isNew) body += '<line x1="84" y1="' + $.fx(y + rh) + '" x2="378" y2="' + $.fx(y + rh) + '" stroke="' + c.line + '" stroke-width="1"/>';
  });
  inner += '<g clip-path="url(#' + (function () { const id = $.uid("pl"); $.def('<clipPath id="' + id + '"><rect x="0" y="' + top + '" width="390" height="' + (844 - top) + '"/></clipPath>'); return id; })() + ')">' + body + "</g>";
  inner += '<rect width="390" height="' + top + '" fill="' + c.surface + '"/>' + $.text(String(p.title || ""), { x: 24, y: 72, size: 32, weight: 800, fill: c.fg }) + '<line x1="0" y1="' + top + '" x2="390" y2="' + top + '" stroke="' + c.line + '" stroke-width="1"/>';
  let s = M.part("phone", { at: tin, "in": "rise", distance: 60, dur: 0.6, out: "fade", box: { x: px, y: py, w: pw, h: ph } }, phoneFrame($, px, py, pw, inner));
  // The touch: down on the list, drags, lets go.
  const ty0 = py + sz.bez + (top + 150) * sz.s, tyNow = ty0 + (t < tRel ? drag * sz.s : 300 * sz.s), down = $.seg(t, t0 - 0.2, t0) * (1 - $.seg(t, tRel, tRel + 0.15));
  if (down > 0) s += M.part("touch", { "in": "none", out: "fade" }, $.circle(W / 2, tyNow, 34 * k * (1.25 - 0.25 * down), { fill: $.rgba(c.fg, 0.22 * down), stroke: $.rgba(c.fg, 0.55 * down), sw: 3 * k }));
  if (t >= tRel) $.pop(t, tRel);
  if (t >= tDone) $.bump(t, tDone);
  return s;
}
