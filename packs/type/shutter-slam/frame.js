function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.3), tOut = $.beat("out", -0.5);
  let s = litGround(M, $, t);
  const word = $.case(p.text), f = fitFont($, word, "display", Math.min(A.h * 0.36, 340 * k), A.w * (A.wide ? 0.78 : 0.9), { ls: -0.04 });
  const cx = W / 2, cy = H / 2, B = p.beat, i = Math.max(0, Math.min(5, Math.floor((t - tin) / B))), u = $.clamp((t - tin - i * B) / (B * 0.62));
  // One curve for every beat: a hard start that lands with nothing left over. v is its speed, for the blur.
  const e = 1 - Math.pow(1 - u, 4), v = 4 * Math.pow(1 - u, 3);
  let tx = 0, ty = 0, sx = 1, sy = 1, rot = 0, bx = 0, by = 0;
  if (i === 0) { tx = -W * 0.9 * (1 - e); bx = v * 30; }
  else if (i === 1) { ty = -H * 0.8 * (1 - e); by = v * 26; }
  else if (i === 2) { sx = sy = 1 + 0.9 * (1 - e) * (u < 0.001 ? 0 : 1); bx = by = v * 5; }
  else if (i === 3) { sy = Math.cos(Math.PI * 2 * e); by = v * 14; }
  else if (i === 4) { sx = Math.cos(Math.PI * 2 * e); bx = v * 14; }
  else { rot = 360 * e; bx = by = v * 7; }
  if (t < tin) return s;
  const op = 1 - $.seg(t, tOut, tOut + 0.3);
  let m = '<g transform="translate(' + $.fx(tx) + " " + $.fx(ty) + ") translate(" + $.fx(cx) + " " + $.fx(cy) + ") rotate(" + $.fx(rot) + ") scale(" + $.fx(Math.abs(sx) < 0.02 ? 0.02 : sx) + " " + $.fx(Math.abs(sy) < 0.02 ? 0.02 : sy) + ") translate(" + $.fx(-cx) + " " + $.fx(-cy) + ')">' + textMid($, word, Object.assign({}, f, { x: cx, cy: cy, anchor: "middle", fill: i % 2 ? accentInk($) : c.fg })) + "</g>";
  if (bx * k > 0.6 || by * k > 0.6) { const id = $.uid("ss"); $.def('<filter id="' + id + '" filterUnits="userSpaceOnUse" x="' + $.fx(-W) + '" y="' + $.fx(-H) + '" width="' + $.fx(W * 3) + '" height="' + $.fx(H * 3) + '"><feGaussianBlur stdDeviation="' + $.fx(bx * k) + " " + $.fx(by * k) + '"/></filter>'); m = '<g filter="url(#' + id + ')">' + m + "</g>"; }
  for (let j = 0; j <= i; j++) $.pop(t, tin + j * B);
  return s + '<g opacity="' + $.fx(op) + '">' + m + "</g>";
}
function sound($) {
  const tin = $.beat("in", 0.3), B = $.data.beat, cues = [];
  for (let i = 0; i < 6; i++) cues.push({ at: tin + i * B, kind: i === 2 ? "hit" : "whoosh", dur: 0.3, level: i === 2 ? 1 : 0.8, pan: i === 0 ? -0.5 : i === 4 ? 0.4 : 0 }, { at: tin + i * B + B * 0.5, kind: "tick", level: 0.6 });
  return { cues: cues };
}
