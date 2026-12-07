function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, M = motion($, t), tt = t * p.speed;
  const T = tones($, p, { a: "#FF4D6D", b: "#3D7BFF", bg: "#05060A" });
  const cols = p.palette === "brand" ? [c.accent, c.accent2, $.mix(c.accent, c.bg, 0.5), c.fg] : ["#FF4D6D", "#3D7BFF", "#FFC43D", "#2EC4B6", "#9B5DE5", "#F4F1EA"];
  const cx = W / 2, cy = H / 2, hw = W * 0.62, hh = H * 0.62, per = Math.round(p.panels), rings = 14, fl = 1.1;
  // A point on the tunnel's square cross-section at depth z (0 at the camera): perspective divides by depth.
  const P = function (x, y, z) { const s2 = fl / (fl + z); return [cx + x * s2, cy + y * s2]; };
  const quad = function (a, b, c2, d, col, op) { return '<polygon points="' + [a, b, c2, d].map(function (q) { return $.fx(q[0]) + "," + $.fx(q[1]); }).join(" ") + '" fill="' + col + '" opacity="' + $.fx(op) + '"/>'; };
  let m = "";
  const travel = tt * 0.55;
  for (let r = rings; r >= 0; r--) {
    const z0 = ((r - (travel % 1)) * 0.55), z1 = z0 + 0.5; if (z1 < 0.02) continue;
    const za = Math.max(0.0, z0), ring = Math.floor(travel) + r, fogA = Math.max(0, 1 - za / (rings * 0.55 * 0.9) * p.fog);
    for (let side = 0; side < 4; side++) for (let j = 0; j < per; j++) {
      const u0 = -1 + (2 * j) / per + 0.04, u1 = -1 + (2 * (j + 1)) / per - 0.04, h = $.hash(ring * 7.3 + side * 3.1 + j * 1.7);
      if (h < 0.24) continue;
      const col = cols[Math.floor(h * 97) % cols.length];
      // Floor and ceiling run across; the walls run up and down.
      let a, b, c2, d;
      if (side === 0) { a = P(u0 * hw, hh, za); b = P(u1 * hw, hh, za); c2 = P(u1 * hw, hh, z1); d = P(u0 * hw, hh, z1); }
      else if (side === 1) { a = P(u0 * hw, -hh, za); b = P(u1 * hw, -hh, za); c2 = P(u1 * hw, -hh, z1); d = P(u0 * hw, -hh, z1); }
      else if (side === 2) { a = P(-hw, u0 * hh, za); b = P(-hw, u1 * hh, za); c2 = P(-hw, u1 * hh, z1); d = P(-hw, u0 * hh, z1); }
      else { a = P(hw, u0 * hh, za); b = P(hw, u1 * hh, za); c2 = P(hw, u1 * hh, z1); d = P(hw, u0 * hh, z1); }
      m += quad(a, b, c2, d, col, fogA * (side < 2 ? 0.92 : 0.74));
    }
  }
  let s = M.part("field", { in: "none", out: "none", vary: false }, $.rect(0, 0, W, H, { fill: T.bg }) + m + bloom($, cx, cy, Math.min(W, H) * 0.3, p.palette === "brand" ? c.accent : "#FFFFFF", 0.5));
  if (p.vignette) s += vignetteOf($, 0.5);
  return s;
}
