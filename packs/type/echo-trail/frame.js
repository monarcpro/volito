function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.3);
  let s = litGround(M, $, t, { rings: false });
  const word = $.case(String(p.text || "")), f = fitFont($, word, "display", Math.min(H * 0.3, 300 * k), A.w * 0.88, { ls: -0.03 }), sub = String(p.sub || ""), cy = H / 2 - (sub ? 30 * k : 0), ww = $.measure(word, f);
  const dir = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] }[p.from] || [-1, 0], travel = (dir[0] ? W : H) * 0.9 + ww * 0.5;
  // Where the word is at time u: thrown in on a curve, a little past its mark, and back.
  const at = function (u) {
    const g = $.spring(Math.max(0, u - tin), 1.7, 5.2), e = 1 - Math.min(1.06, g), bow = Math.sin(Math.min(1, Math.max(0, (u - tin) / 0.9)) * Math.PI) * 70 * k;
    return { x: W / 2 + dir[0] * travel * e + (dir[1] ? bow : 0), y: cy + dir[1] * travel * e + (dir[0] ? -bow : 0), r: e * -10 * (dir[0] || dir[1]) };
  };
  if (t < tin) return s;
  const draw = function (q, fill) { return '<g transform="translate(' + $.fx(q.x) + " " + $.fx(q.y) + ") rotate(" + $.fx(q.r) + ')">' + $.text(word, Object.assign({}, f, { x: 0, y: midY($, f, 0), anchor: "middle", fill: fill, within: { x: -1e5, y: -1e5, w: 2e5, h: 2e5 } })) + "</g>"; };
  const seen = function (q) { return q.x > -ww && q.x < W + ww && q.y > -f.size && q.y < H + f.size; };
  const smear = p.look === "smear", n = smear ? 26 : Math.round(p.ghosts), step = smear ? 0.011 : 0.055, now = at(t);
  let echoes = "";
  for (let i = n; i >= 1; i--) {
    const q = at(t - i * step);
    // A ghost is the word tinted toward the ground, never faded: it may still be off the frame.
    if (!seen(q) || (Math.abs(q.x - now.x) < 0.5 && Math.abs(q.y - now.y) < 0.5)) continue;
    echoes += draw(q, $.mix(c.bg, smear ? c.accent : i % 2 ? c.accent : c.accent2, smear ? 0.2 + 0.5 * (1 - i / n) : 0.85 * (1 - i / (n + 1))));
  }
  s += M.part("echoes", { at: tin, in: "none", out: "fade", vary: false }, echoes) + M.part("word", { at: tin, in: "none", out: "fade", vary: false }, seen(now) ? draw(now, c.fg) : "");
  if (sub) { const sf = fitFont($, sub, "text", 40 * k, A.w * 0.9, { weight: 500 }); s += M.text("sub", Object.assign({ at: tin + 1.0, in: "rise", distance: 18, dur: 0.5, out: "fade" }, sf, { x: W / 2, y: cy + f.size * 0.56, anchor: "middle", fill: c.mute }), sub); }
  return s;
}
