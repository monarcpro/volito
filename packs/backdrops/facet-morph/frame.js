function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, P = Math.PI, R = Math.min(W, H) * 0.3 * Number(p.size), cx = W / 2, cy = H / 2, u = t * Number(p.speed);
  // The outline of each shape, as a radius at an angle; and how high it stands.
  const outline = function (kind, th) {
    if (kind === "mark") { const a = ((((th + P / 2) % (P * 2 / 3)) + P * 2 / 3) % (P * 2 / 3)) - P / 3; return Math.min(1.5, 0.62 / Math.cos(a)); }
    if (kind === "badge") { const a = ((((th + P / 4) % (P / 2)) + P / 2) % (P / 2)) - P / 4; return Math.min(1.28, 0.86 / Math.pow(Math.cos(a), 0.7)); }
    return 1 + 0.13 * Math.sin(th * 3 + u * 0.7) + 0.07 * Math.sin(th * 5 - u * 0.5);
  };
  const rise = { blob: 0.6, mark: 0.42, badge: 0.26 }, kinds = ["blob", "mark", "badge"], fixed = kinds.indexOf(p.hold);
  const cyc = fixed >= 0 ? fixed : (u / 2.6) % 3, i0 = Math.floor(cyc), f = fixed >= 0 ? 0 : $.E.inOut3($.clamp((cyc - i0 - 0.42) / 0.58)), A0 = kinds[i0 % 3], B0 = kinds[(i0 + 1) % 3];
  const rad = function (th) { return $.lerp(outline(A0, th), outline(B0, th), f); }, hz = $.lerp(rise[A0], rise[B0], f), N = 12, spin = u * 0.14;
  const V = [[0, 0, R * hz * (1 + 0.08 * Math.sin(u))]], r1 = [], r2 = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * P * 2 + spin, b = a + P / N, ra = rad(a - spin) * R, rb = rad(b - spin) * R * 0.54;
    r2.push(V.length); V.push([Math.cos(a) * ra, Math.sin(a) * ra, 0]);
    r1.push(V.length); V.push([Math.cos(b) * rb, Math.sin(b) * rb, R * hz * 0.62 * (1 + 0.22 * Math.sin(i * 1.7 + u * 0.9))]);
  }
  const tris = [];
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; tris.push([0, r1[i], r1[j]], [r1[i], r2[i], r2[j]], [r1[i], r2[j], r1[j]]); }
  // Flat shading: each facet takes its light from which way it faces.
  const Lx = -0.55, Ly = -0.6, Lz = 0.58, base2 = $.mix(c.accent, c.accent2, 0.5);
  let m = "";
  tris.forEach(function (q, i) {
    const a = V[q[0]], b = V[q[1]], d = V[q[2]], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const lit = Math.max(0, (nx * Lx + ny * Ly + nz * Lz) / len), tone = i % 3 === 1 ? base2 : c.accent, col = lit > 0.5 ? $.mix(tone, "#FFFFFF", (lit - 0.5) * 0.9) : $.mix($.mix(tone, "#000000", 0.62), tone, lit * 2);
    m += '<path d="M' + $.fx(cx + a[0]) + " " + $.fx(cy + a[1]) + "L" + $.fx(cx + b[0]) + " " + $.fx(cy + b[1]) + "L" + $.fx(cx + d[0]) + " " + $.fx(cy + d[1]) + 'Z" fill="' + col + '" stroke="' + col + '" stroke-width="' + $.fx(k) + '" stroke-linejoin="round"/>';
  });
  let s = $.rect(0, 0, W, H, { fill: c.bg });
  if (p.glow) s += $.rect(0, 0, W, H, { fill: $.gradient([[0, c.accent, 0.3], [0.6, c.accent, 0.05], [1, c.accent, 0]], { radial: true, r: 0.55 }) });
  s += '<ellipse cx="' + $.fx(cx + R * 0.14) + '" cy="' + $.fx(cy + R * 1.28) + '" rx="' + $.fx(R * 0.9) + '" ry="' + $.fx(R * 0.13) + '" fill="#000000" opacity="0.22"/>';
  return motion($, t).part("field", { in: "none", out: "none", vary: false }, s + m);
}
