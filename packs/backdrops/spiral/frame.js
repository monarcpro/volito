function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#FFFFFF", b: "#FFFFFF", bg: "#000000" });
  // Each arm is a band between two spirals: r grows by a fixed ratio every turn, so the arms widen outward.
  const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) * 0.56, arms = Math.round(p.arms), turns = 3.2 * p.tightness, grow = Math.log(R / (10 * k)) / (turns * 6.283), N = 120, rot = tt * 0.5;
  let d = "";
  for (let a = 0; a < arms; a++) {
    const base = (a / arms) * 6.283 + rot, half = (Math.PI / arms) * 0.5;
    let fwd = "", back = "";
    for (let i = 0; i <= N; i++) { const th = (i / N) * turns * 6.283, r = 10 * k * Math.exp(grow * th); fwd += (i ? "L" : "M") + $.fx(cx + Math.cos(th + base - half) * r) + " " + $.fx(cy + Math.sin(th + base - half) * r); }
    for (let i = N; i >= 0; i--) { const th = (i / N) * turns * 6.283, r = 10 * k * Math.exp(grow * th); back += "L" + $.fx(cx + Math.cos(th + base + half) * r) + " " + $.fx(cy + Math.sin(th + base + half) * r); }
    d += fwd + back + "Z";
  }
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + '<path d="' + d + '" fill="' + T.a + '"/>' + $.circle(cx, cy, 12 * k, { fill: T.a }));
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
