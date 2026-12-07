function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3);
  let s = litGround(M, $, t);
  const words = (p.words || []).map(function (w) { return $.case(String(w && typeof w === "object" ? w[Object.keys(w)[0]] : w)); }).filter(Boolean);
  if (!words.length) return s;
  const lead = $.case(p.lead), maxW = A.w * (A.wide ? 0.8 : 0.94);
  const disp = Object.assign({}, $.font("display"), { ls: -0.03 }), ref = Object.assign({}, disp, { size: 100 });
  const longest = words.slice().sort(function (m, n) { return $.measure(n, ref) - $.measure(m, ref); })[0];
  const fw = fitFont($, longest, "display", Math.min(A.h * 0.3, 240 * k), maxW, { ls: -0.035 });
  const fl = fitFont($, lead, "display", fw.size * 0.46, maxW, { ls: -0.02 });
  const gap = fw.size * 0.3, total = (lead ? capSize($, fl) + gap : 0) + capSize($, fw), y0 = H / 2 - total / 2;
  if (lead) s += M.text("lead", Object.assign({ at: tin, "in": "rise", dur: 0.6, distance: 26, out: "fade" }, fl, { x: W / 2, y: capTopY($, fl, y0), anchor: "middle", fill: c.mute }), lead);
  const yw = capTopY($, fw, y0 + (lead ? capSize($, fl) + gap : 0));
  // Each word holds, then melts into the next over the morph time; the last one stays.
  const morph = 0.7, step = p.hold + morph, t0 = tin + 0.25, tt = Math.max(0, t - t0);
  const i = Math.min(words.length - 1, Math.floor(tt / step)), u = i >= words.length - 1 ? 0 : $.clamp((tt - i * step - p.hold) / morph);
  const fill = accentInk($), blurMax = fw.size * 0.085;
  // One filter for both words: the blur lets the shapes run together, the alpha threshold makes the run a solid edge again.
  const b = Math.sin(Math.PI * u) * blurMax, fid = $.uid("gm"), pad = fw.size * 0.5;
  let m = $.text(words[i], Object.assign({}, fw, { x: W / 2, y: yw, anchor: "middle", fill: fill, op: 1 - $.E.inOut3(u) }));
  if (u > 0) m += $.text(words[i + 1], Object.assign({}, fw, { x: W / 2, y: yw, anchor: "middle", fill: fill, op: $.E.inOut3(u) }));
  if (b > 0.4) {
    $.def('<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="' + $.fx(W / 2 - maxW / 2 - pad) + '" y="' + $.fx(yw - pad) + '" width="' + $.fx(maxW + pad * 2) + '" height="' + $.fx(fw.size + pad * 2) + '"><feGaussianBlur stdDeviation="' + $.fx(b) + '"/><feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"/></filter>');
    m = '<g filter="url(#' + fid + ')">' + m + "</g>";
  }
  const wBox = $.measure(longest, fw);
  return s + M.part("word", { at: tin + 0.1, "in": "rise", dur: 0.6, distance: 34, out: "fade", box: { x: W / 2 - wBox / 2, y: yw, w: wBox, h: fw.size } }, m);
}
function sound($) {
  const n = Math.min(6, ($.data.words || []).length), tin = $.beat("in", 0.3), cues = [];
  for (let i = 0; i < n - 1; i++) cues.push({ at: tin + 0.25 + i * ($.data.hold + 0.7) + $.data.hold, kind: "swell", dur: 0.7, level: 0.7 });
  return { cues: cues, auto: true };
}
