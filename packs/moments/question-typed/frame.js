// A question typed into a search bar — the viewer's own problem in their words — while the bar suggests what
// others asked; then a click, the suggestions fold away and the answer rises.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.1), tType = $.beat("type", 0.55), q = String(p.question || "");
  const cps = Math.max(14, Math.min(34, Number(p.cps) || 26));
  const tClick = Math.max($.beat("click", 2.7), tType + q.length / cps + 0.25), tAns = tClick + 0.3;
  // The bar: as wide as the safe area allows; the question on one line when it fits, two when it does not.
  const bw = Math.min(A.w, 1560 * k), pad = 54 * k, btn = 104 * k, ico = 54 * k;
  const f = Object.assign({}, $.font("text"), { size: (A.tall ? 58 : A.square ? 56 : 64) * k, weight: 500 });
  const room = bw - pad * 2 - ico - 26 * k - btn;
  let lines = $.wrap(q, room, f);
  if (lines.length > 2) { f.size *= 0.84; lines = $.wrap(q, room, f).slice(0, 2); }
  const lh = f.size * 1.26, bh = Math.max(156 * k, lines.length * lh + 92 * k);
  const ans = String(p.answer || "").trim();
  const lay = ans ? setHeadline($, ans, { x: W / 2, size: (A.tall ? 122 : 124) * k, maxW: A.w * 0.98, lines: A.wide ? 1 : 2 }) : null;
  // What others asked: rows under the bar while the question types, folded away at the click.
  const related = rowsText(p.related, 3), rf = Object.assign({}, $.font("text"), { size: f.size * (A.tall ? 0.78 : 0.7), weight: 500 });
  const rh = rf.size * 2.3, dh = related.length ? related.length * rh + 28 * k : 0;
  const open = related.length ? $.E.out3($.seg(t, tType + 0.25, tType + 0.75)) * (1 - $.E.inOut3($.seg(t, tClick, tClick + 0.3))) : 0;
  // After the click the bar moves up to make room and the answer rises into the space under it.
  const lift = lay ? $.E.inOut3($.seg(t, tClick + 0.05, tClick + 0.65)) : 0;
  const gap = 70 * k, rest = bh + (related.length ? 18 * k + dh : 0), block = lay ? bh + gap + lay.h : bh;
  const by = $.lerp(H / 2 - rest / 2, H / 2 - block / 2, lift), bx = W / 2 - bw / 2;
  let s = M.part("ground", { in: "none", out: "none", vary: false }, stage($, { light: [0.5, 0.36], depth: "rings" }));
  let bar = "";
  if (open > 0.01) {
    const dy = by + bh + 18 * k;
    let rows = $.rect(bx, dy, bw, dh, { r: 30 * k, fill: $.rgba(c.surface, 0.92), stroke: $.rgba(c.fg, 0.1), sw: 1.5 * k, shadow: "md" });
    related.forEach(function (r, i) {
      const ry = dy + 14 * k + i * rh, on = $.clamp((open - 0.2 - i * 0.14) / 0.5);
      rows += $.g({ op: on }, $.icon("clock", bx + pad, ry + rh / 2 - rf.size * 0.5, rf.size, { color: c.mute, sw: 2 }), $.text($.wrap(r, bw - pad * 2 - rf.size * 2, rf)[0] || "", Object.assign({}, rf, { x: bx + pad + rf.size * 1.7, y: midY($, rf, ry + rh / 2), fill: c.mute })));
    });
    bar += $.g({ op: open, transform: $.tf({ y: -14 * k * (1 - open) }) }, rows);
  }
  bar += $.rect(bx, by, bw, bh, { r: Math.min(bh / 2, 48 * k), fill: c.surface, stroke: $.rgba(c.fg, 0.18), sw: 2 * k, shadow: "lg" });
  bar += $.icon("search", bx + pad, by + bh / 2 - ico / 2, ico, { color: c.mute, sw: 2.2 });
  // The question, typed across its lines; the caret follows the last letter and blinks until the click.
  const shown = $.typed(t, tType, q, cps).length, tx = bx + pad + ico + 26 * k, ty = capTopY($, f, by + (bh - ((lines.length - 1) * lh + capSize($, f))) / 2);
  let left = shown, cx = tx, cy = ty;
  lines.forEach(function (line, i) {
    const part = line.slice(0, Math.max(0, left));
    if (part) bar += $.text(part, Object.assign({}, f, { x: tx, y: ty + i * lh, fill: c.fg }));
    if (left > 0) { cx = tx + $.measure(part, f); cy = ty + i * lh; }
    left -= line.length + 1;
  });
  const typing = shown < q.length;
  if (t >= tType - 0.2 && t < tClick + 0.1 && (typing || Math.floor(t * 2.2) % 2 === 0)) bar += $.rect(cx + f.size * 0.07, cy + f.size * 0.04, Math.max(2, f.size * 0.07), f.size * 0.98, { fill: c.accent });
  // Ask: a round button that gives under the pointer.
  const ox = bx + bw - pad * 0.5 - btn / 2, oy = by + bh / 2, press = $.bump(t, tClick, 0.06, 0.22);
  bar += '<g transform="' + $.tf({ s: 1 - 0.1 * press, ox: ox, oy: oy }) + '">' + $.circle(ox, oy, btn / 2, { fill: c.accent }) + $.icon("arrowRight", ox - btn * 0.26, oy - btn * 0.26, btn * 0.52, { color: $.on(c.accent), sw: 2.6 }) + "</g>";
  let scene = M.part("bar", { at: tin, in: "rise", distance: 44, dur: 0.6, box: { x: bx, y: by, w: bw, h: bh } }, bar);
  if (lay) {
    const top = by + bh + gap;
    lay.lines.forEach(function (ln) { ln.words.forEach(function (w) { w.y += top; }); });
    scene += drawHeadline($, M, "answer", lay, tAns, { stagger: 0.08 });
  }
  const pos = glideTo($, t, tClick - 0.8, tClick - 0.04, [W * 0.84, H * 0.94], [ox + 6 * k, oy + 8 * k]);
  scene += M.part("cursor", { at: tClick - 0.85, in: "fade", dur: 0.2, out: "fade", outAt: tClick + 0.75 }, pointerAt($, t, pos, tClick));
  // The camera leans in from the click.
  return s + camera($, 1 + 0.04 * ease01($, t, tClick, tClick + 1.5), W / 2, H / 2, 0, 0, scene);
}
