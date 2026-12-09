// A piece written as one program: three scenes, put in order by the director's kit.
//   volito check examples/piece.js · volito sheet examples/piece.js · volito render examples/piece.js --audio music.mp3 --out piece.mp4
// Nobody passes a length: it is as long as its scenes together (10.5 s).
function frame(t, $) {
  const D = direct($, t);
  return D.scenes([
    { id: "hook", dur: 3, draw: hook },
    { id: "ask", dur: 4.5, draw: ask, in: "zoom" },
    { id: "close", dur: 3, draw: close, in: { kind: "through", dur: 0.8 } },
  ]);
}

// Type, as big as the frame allows, to one side.
function hook(t, $) {
  const D = direct($, t), k = D.k;
  const head = D.headline("The first cut takes *all week.*", { box: D.inset(D.safe, 40 * k), align: "left", size: 200 * k });
  return D.stage({ light: [0.2, 0.3] }) + head.draw({ at: 0.2 });
}

// One shot the camera moves through: close on the request being typed, back to the whole window as it is sent.
function ask(t, $) {
  const D = direct($, t), k = D.k;
  const T = D.seq({ type: 1.6, press: 0.5, back: 1.2 }, 0.4);
  const win = D.window(D.inset(D.safe, 20 * k), { title: "Your product" });
  const field = D.ui.field(D.place(D.inset(win.body, 36 * k), win.body.w - 72 * k, 88 * k, 0.5, 1), { text: "Make the first cut", typed: T.type, send: true, pressAt: T.press });
  const cam = D.camera([{ box: field.box, pad: 0.4 }, { at: T.press, box: D.frame, pad: 0, dur: 1.1 }]);
  return D.stage({ light: [0.7, 0.3], depth: "none" }) + cam.wrap(win.m, field.m);
}

// Two lines that fill the frame, one after the other, and nothing else.
function close(t, $) {
  const D = direct($, t), k = D.k;
  const [top, bottom] = D.rows(D.inset(D.safe, 60 * k), 2, 10 * k);
  const say = D.headline("Say it.", { box: top, align: "center", valign: "bottom", size: 340 * k, lines: 1 });
  const cut = D.headline("*It is cut.*", { box: bottom, align: "center", valign: "top", size: 340 * k, lines: 1 });
  return D.stage({ light: [0.5, 0.5] }) + say.draw({ at: 0.3 }) + cut.draw({ at: 1 });
}
