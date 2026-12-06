// A Volito moment: a full-frame passage of a film. It holds to its cut (beats.out is past the end, so nothing
// leaves; the film's transition takes it away), and its item.json says what it is for (moment.role), how it
// moves (moment.mechanics), which props are the creator's own subject (moment.slots) and why it works.
// Everything is placed by measurement, so the layout audit has nothing to report:
//   volito check ./my-moment · volito sheet ./my-moment · volito moment ./my-moment
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0.15), tline = $.beat("line", 1.5);

  // The ground: the brand's ground with a soft light behind the words, so the frame has depth.
  const glow = $.uid("glow");
  $.def('<radialGradient id="' + glow + '" gradientUnits="userSpaceOnUse" cx="' + W / 2 + '" cy="' + H * 0.46 + '" r="' + Math.max(W, H) * 0.62 + '"><stop offset="0" stop-color="' + c.accent + '" stop-opacity="0.28"/><stop offset="1" stop-color="' + c.accent + '" stop-opacity="0"/></radialGradient>');
  let s = M.part("ground", { in: "none", out: "fade", vary: false }, $.rect(0, 0, W, H, { fill: c.bg }) + $.rect(0, 0, W, H, { fill: "url(#" + glow + ")" }));

  // The headline as big as fits in three lines; the small lines take their size from it.
  const head = fitLines($, $.case(p.headline), Object.assign({}, $.font("display"), { ls: -0.03 }), A.w * 0.9, Math.min(150 * k, A.h * 0.2), 56 * k, 3);
  const eye = Object.assign({}, $.font("mono"), { size: Math.max(24 * k, head.size * 0.2), ls: 0.14 });
  const small = Object.assign({}, $.font("text"), { size: Math.max(30 * k, head.size * 0.3), weight: 500 });
  const lh = head.size * 1.06, gap = head.size * 0.42;
  const eyeH = p.eyebrow ? eye.size + gap : 0, lineH = p.line ? gap + small.size : 0;

  // The block is centred as a whole: its height is known before anything is drawn.
  let y = H / 2 - (eyeH + head.lines.length * lh + lineH) / 2;
  if (p.eyebrow) {
    s += M.text("eyebrow", Object.assign({ at: tin, in: "fade" }, eye, { x: W / 2, y: y, anchor: "middle", fill: c.mute }), String(p.eyebrow).toUpperCase());
    y += eyeH;
  }
  head.lines.forEach(function (line, i) {
    s += M.text("headline", Object.assign({ at: tin + 0.1 + i * 0.12, in: "rise", split: "words", stagger: 0.05, distance: 26 }, head.font, { x: W / 2, y: y + i * lh, anchor: "middle", fill: c.fg }), line);
  });
  y += head.lines.length * lh;
  // Accent-coloured type is made to read on the ground, whatever the brand's accent is.
  if (p.line) s += M.text("line", Object.assign({ at: tline, in: "rise", distance: 16 }, small, { x: W / 2, y: y + gap, anchor: "middle", fill: readable($, c.accent, c.bg, 4.5), maxW: A.w * 0.9 }), String(p.line));
  return s;
}
