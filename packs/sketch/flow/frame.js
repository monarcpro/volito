function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H, k = $.k, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.15);
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H } }));
  const nodes = (p.nodes || []).map(function (r) { return String(r.label); }), n = nodes.length;
  if (!n) return s;
  const title = String(p.title || ""), tf = title ? fitFace($, title, penFace(96 * k), A.w) : null;
  if (tf) s += M.part("title", { at: tin, in: "none", out: "fade" }, $.write(t, tin + 0.1, title, Object.assign({}, tf, { x: A.x, y: A.y - tf.size * 0.1, fill: c.fg, cps: 26, pen: "marker" })));
  const top = A.y + (tf ? tf.size * 1.25 : 0), ah = A.y + A.h - top;
  const cols = A.wide ? (n <= 4 ? n : Math.ceil(n / 2)) : A.tall ? (n <= 5 ? 1 : 2) : n <= 2 ? n : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);
  const cw = A.w / cols, ch = ah / rows, bw = Math.min(cw * 0.7, 440 * k), bh = Math.min(ch * 0.52, 200 * k, bw * 0.62);
  const pos = nodes.map(function (_, i) { return { x: A.x + cw * ((i % cols) + 0.5), y: top + ch * (Math.floor(i / cols) + 0.5) }; });
  const hi = Math.round(p.highlight) > 0 ? Math.min(n, Math.round(p.highlight)) - 1 : n - 1;
  let at = tin + 0.3 + (tf ? title.length / 26 + 0.2 : 0), out = "";
  // Many steps are drawn faster, so the last one is always down before the clip ends.
  const a0 = at, tw = a0 + (t - a0) / Math.min(1, Math.max(0.2, ($.dur - a0 - 0.8) / (n * 1.15)));
  nodes.forEach(function (label, i) {
    const q = pos[i], on = i === hi;
    if (on) out += $.ink(tw, at + 0.5, $.hand.hatch(q.x - bw / 2 + 10 * k, q.y - bh / 2 + 10 * k, bw - 20 * k, bh - 20 * k, { gap: 20 * k, seed: 3 }), { color: c.accent2, sw: 5 * k, dur: 0.5, op: 0.6 });
    out += $.ink(tw, at, $.hand.rect(q.x - bw / 2, q.y - bh / 2, bw, bh, { rough: 3.2 * k, boil: t, seed: i * 7 + 1 }), { color: on ? c.accent : c.fg, sw: 6 * k, dur: 0.55, pen: "marker" });
    const lf = fitFace($, label, noteFace(Math.min(58 * k, bh * 0.38)), bw - 44 * k);
    out += $.write(tw, at + 0.45, label, Object.assign({}, lf, { x: q.x, y: midY($, lf, q.y), anchor: "middle", fill: c.fg, cps: 24, pen: "marker" }));
    if (i < n - 1) {
      const r = pos[i + 1], row = Math.abs(r.y - q.y) < 1;
      const x1 = row ? q.x + bw / 2 + 14 * k : q.x, y1 = row ? q.y : q.y + bh / 2 + 14 * k, x2 = row ? r.x - bw / 2 - 18 * k : r.x, y2 = row ? r.y : r.y - bh / 2 - 18 * k;
      out += $.ink(tw, at + 0.95, $.hand.arrow(x1, y1, x2, y2, { bend: row ? (i % 2 ? 0.16 : -0.16) : Math.abs(r.x - q.x) < 1 ? (i % 2 ? 0.1 : -0.1) : 0.12, head: 26 * k, seed: i + 2, boil: t }), { color: c.fg, sw: 5 * k, dur: 0.35, pen: "marker" });
    }
    at += 1.15;
  });
  return s + M.part("flow", { at: tin + 0.3, in: "none", out: "fade" }, out);
}
