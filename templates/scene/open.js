// VOLITO SCENE TEMPLATE — delete this line when the scene is yours (volito validate reminds you while it is here).
// An opening: one line, set big, that the rest of the film answers. Everything is yours to change: the words,
// where they sit, how they arrive, what the camera does. `volito api` lists the director's kit (direct).
function frame(t, $) {
  const D = direct($, t), k = D.k;
  const T = D.seq({ label: 0.5, line: 1.5, sub: 1.0 }, 0.2); // named moments, end to end

  // Lay the frame out before drawing anything: boxes, not coordinates.
  const area = D.inset(D.safe, D.wide ? 70 * k : 0, 30 * k);
  const [top, mid, low] = D.rows(area, [1, 5, 2], 30 * k);

  const label = D.label("What this film is about", { box: top, valign: "bottom" });
  const head = D.headline("The one line that *stops* the scroll.", { box: mid, align: "left", size: (D.wide ? 200 : 150) * k, lines: D.wide ? 3 : 5 });
  const sub = D.copy("A second line that says who it is for, in plain words.", { box: low, size: 46 * k, maxW: area.w * (D.wide ? 0.62 : 1) });

  // A camera that never quite sits still: it opens a touch close and eases back, then creeps.
  const cam = D.camera([{ zoom: 1.08 }, { at: 0, zoom: 1, dur: 2.6, ease: "out", drift: 0.005 }]);

  return D.stage({ light: [[0, [0.16, 0.26]], [$.dur, [0.3, 0.38]]], depth: "beams" }) + cam.wrap(
    D.pose({ op: [[T.label, 0], [T.label + 0.4, 1]], x: [[T.label, -40 * k], [T.label + 0.6, 0, "out"]] }, label.m),
    head.draw({ at: T.line, in: "rise", stagger: 0.09, distance: 60 }),
    sub.draw({ at: T.sub })
  );
}
