// VOLITO SCENE TEMPLATE — delete this line when the scene is yours (volito validate reminds you while it is here).
// Proof: figures that are true, set big, each with what it counts. One figure is the hero; the others stand
// beside it. Use your real numbers — a film is believed by its smallest claim.
function frame(t, $) {
  const D = direct($, t), k = D.k, c = $.c;
  const T = D.seq({ head: 0.8, figures: 2.2 }, 0.2);
  const figures = [
    { value: 4, suffix: "K", label: "What this number counts" },
    { value: 109, suffix: "", label: "A second thing you can count" },
    { value: 30, suffix: "", label: "And a third" },
  ];

  const [top, rest] = D.rows(D.safe, [2, 5], 40 * k);
  const head = D.headline("The claim, with *the word* that matters.", { box: top, align: "left", valign: "bottom", size: 110 * k, lines: 2 });
  // The hero takes half the width; the others share the rest (stacked instead when the frame is tall).
  const cells = D.wide ? D.cols(rest, [6, 4, 4], 36 * k) : D.rows(rest, [5, 3, 3], 30 * k);

  let s = "";
  figures.forEach(function (f, i) {
    const b = cells[i], at = T.figures + D.stagger(i, figures.length, 0.22), inner = D.inset(b, 44 * k, 36 * k), hero = i === 0;
    const num = Object.assign({}, $.font("display"), { size: Math.min(inner.h * (hero ? 0.62 : 0.46), inner.w * 0.5), ls: -0.04 });
    const lab = D.copy(f.label, { box: inner, valign: "bottom", size: 36 * k, lines: 2, fill: hero ? c.fg : undefined });
    const shown = D.count(f.value, at, 1.1) + f.suffix;
    s += D.pose({ box: b, origin: "bottom-left", s: [[at, 0.9], [at + 0.7, 1, "bouncy"]], op: [[at, 0], [at + 0.25, 1]] },
      D.card(b, { fill: hero ? $.rgba(c.accent, 0.12) : undefined, stroke: hero ? $.rgba(c.accent, 0.6) : undefined }),
      $.text(shown, Object.assign({}, num, { x: inner.x, y: capTopY($, num, inner.y), fill: hero ? readable($, c.accent, c.bg, 3) : c.fg })),
      lab.m
    );
  });

  // A slow lean toward the hero figure: close enough to feel, never so close that a neighbour leaves the frame.
  const cam = D.camera([{ zoom: 1 }, { at: T.figures + 1.4, zoom: 1.05, center: [D.W / 2 + (D.center(cells[0])[0] - D.W / 2) * 0.08, D.H / 2 + (D.center(cells[0])[1] - D.H / 2) * 0.08], dur: 2.6, ease: "inOut" }]);
  return D.stage({ light: [0.24, 0.7], depth: "rings" }) + cam.wrap(head.draw({ at: T.head * 0.3 }), s);
}
