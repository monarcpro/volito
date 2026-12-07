// VOLITO SCENE TEMPLATE — delete this line when the scene is yours (volito validate reminds you while it is here).
// The close: the name, the one thing to do next, and where. Give the scene your logo ("props": { "logo":
// "logo.svg" } in the film) and it stands beside the name; without one, a tile carries the name's first letter.
function frame(t, $) {
  const D = direct($, t), k = D.k, c = $.c;
  const T = D.seq({ name: 0.9, line: 0.9, button: 1.1, press: 0.9 }, 0.25);
  const name = "Your product", url = "yourproduct.com";

  const [top, mid, low] = D.rows(D.inset(D.safe, 0, 40 * k), [4, 3, 3], 30 * k);
  // The mark and the name as one row, centred as a pair.
  const nf = Object.assign({}, $.font("display"), { size: (D.wide ? 150 : 110) * k, ls: -0.035 });
  const mark = nf.size * 0.9, gap = nf.size * 0.28, nw = $.measure($.case(name), nf), row = D.place(top, mark + gap + nw, mark, 0.5, 0.8);
  const logoBox = D.box(row.x, row.y, mark, mark);
  const line = D.headline("One line that says *why now*.", { box: mid, size: 84 * k, lines: 2 });
  const bf = Object.assign({}, $.font("text"), { size: 44 * k, weight: 700 });
  const bw = $.measure("Get it free", bf) + bf.size * 3, bh = bf.size * 2.3, btn = D.place(low, bw, bh, 0.5, 0.15);
  const pressed = $.bump(t, T.press, 0.07, 0.25);

  const cur = D.cursor([{ at: T.button + 0.5, to: [btn.x + btn.w * 1.6, btn.y + btn.h * 2.4] }, { at: T.press, to: btn, press: true }]);
  const cam = D.camera([{ zoom: 1.12 }, { at: 0, zoom: 1, dur: 1.8, ease: "out", drift: 0.004 }]);

  return D.stage({ light: [0.5, 0.36], depth: "arcs" }) + cam.wrap(
    D.pose({ box: logoBox, s: [[T.name, 0.4], [T.name + 0.7, 1, "bouncy"]], op: [[T.name, 0], [T.name + 0.2, 1]] }, D.logo(name, logoBox)),
    D.text("name", Object.assign({ at: T.name + 0.15, in: "rise", split: "words", stagger: 0.12, distance: 40 }, nf, { x: row.x + mark + gap, y: midY($, nf, row.y + mark / 2), fill: c.fg }), $.case(name)),
    line.draw({ at: T.line }),
    D.pose({ box: btn, s: [[T.button, 0.7], [T.button + 0.6, 1, "bouncy"]], op: [[T.button, 0], [T.button + 0.2, 1]] },
      $.g({ transform: $.tf({ s: 1 - 0.06 * pressed, ox: btn.x + btn.w / 2, oy: btn.y + btn.h / 2 }) },
        $.rect(btn.x, btn.y, btn.w, btn.h, { r: btn.h / 2, fill: c.accent, shadow: "glow" }),
        textMid($, "Get it free", Object.assign({}, bf, { x: btn.x + btn.w / 2, cy: btn.y + btn.h / 2, anchor: "middle", fill: $.on(c.accent) })))),
    D.pose({ op: [[T.button + 0.3, 0], [T.button + 0.7, 1]] }, textMid($, url, Object.assign({}, $.font("mono"), { size: 34 * k, x: D.W / 2, cy: btn.y + btn.h + 70 * k, anchor: "middle", fill: c.mute }))),
    cur.m
  );
}
