function frame(t, $) {
  const p = $.data, k = $.k, W = $.W, H = $.H, D = $.dur, V = videoColors($), ramp = Array.from(String(p.chars || " .:-=+*#%@")), mono = $.font("mono");
  const ground = p.ground || "#05070A", fine = Math.max(12, Number(p.cell)) * k, sweep = p.mode === "sweep";
  // The cell steps down through four sizes, then the screen lets go. A sweep keeps one size.
  const steps = [fine * 3.2, fine * 2.1, fine * 1.4, fine], hold = Math.min(0.7, (D * 0.62) / 4), stage = sweep ? 2 : Math.min(3, Math.floor(t / hold)), cs = steps[stage];
  const open = sweep ? 0 : $.E.inOut2($.seg(t, hold * 4, Math.min(D - 0.05, hold * 4 + 0.6)));
  if (open >= 1) return "";
  const f = Object.assign({}, mono, { size: cs, weight: 700 }), adv = $.measure("M", f) || cs * 0.6, cols = Math.ceil(W / adv) + 1, rows = Math.ceil(H / cs) + 1, tick = Math.floor(t * 7);
  // The front of a sweep: it crosses left to right, leaning into an S.
  const pr = $.E.inOut2($.seg(t, 0.3, D - 0.4)), front = function (y) { return -W * 0.25 + pr * W * 1.5 + Math.sin((y / H) * Math.PI * 2 + 0.6) * W * 0.11; };
  let glyphs = "", trail = "";
  for (let r = 0; r < rows; r++) {
    const y = r * cs, fxr = front(y + cs / 2);
    let line = "", hot = "";
    for (let q = 0; q < cols; q++) {
      // Which character: a slow field of light and dark drifting across, with a little flicker.
      const x = q * adv, v = 0.5 + 0.28 * Math.sin(x * 0.006 / k + t * 1.3) + 0.22 * Math.sin(y * 0.009 / k - t * 0.9 + x * 0.002 / k) + ($.hash(q * 7.13 + r * 3.7 + tick * 1.31) - 0.5) * 0.3;
      const ch = ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length)))] || " ";
      if (sweep && x < fxr) { line += " "; hot += x > fxr - adv * 5 ? ramp[ramp.length - 1 - (q + tick) % Math.max(1, ramp.length - 2)] || "#" : " "; }
      else { line += ch; hot += " "; }
    }
    glyphs += '<text x="0" y="' + $.fx(y + cs * 0.82) + '" font-family="' + mono.family + '" font-weight="700" font-size="' + $.fx(cs) + '" xml:space="preserve" fill="#000">' + $.esc(line) + "</text>";
    if (sweep && hot.trim()) trail += '<text x="0" y="' + $.fx(y + cs * 0.82) + '" font-family="' + mono.family + '" font-weight="700" font-size="' + $.fx(cs) + '" xml:space="preserve" fill="' + (p.glow || V.accent) + '">' + $.esc(hot) + "</text>";
  }
  // The screen: opaque, except where a character is — and, in a sweep, behind the front.
  const id = $.uid("as");
  let cover = '<rect width="' + W + '" height="' + H + '" fill="#fff"/>';
  if (sweep) { let d = "M" + $.fx(W + 10) + " -10"; for (let y = -10; y <= H + 10; y += H / 24) d += "L" + $.fx(front(y)) + " " + $.fx(y); cover = '<path d="' + d + "L" + $.fx(W + 10) + " " + $.fx(H + 10) + 'Z" fill="#fff"/>'; }
  $.def('<mask id="' + id + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '">' + cover + glyphs + "</mask>");
  return '<rect width="' + W + '" height="' + H + '" fill="' + ground + '" mask="url(#' + id + ')" opacity="' + $.fx(1 - open) + '"/>' + trail;
}
