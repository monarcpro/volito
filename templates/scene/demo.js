// VOLITO SCENE TEMPLATE — delete this line when the scene is yours (volito validate reminds you while it is here).
// The product at work: its window, a request typed into it, one press, the result, and a camera that goes
// where the eye should. Draw YOUR product's screen in win.body — its real words, its real parts — or give the
// scene a screenshot ("props": { "screen": "shot.png" } in the film) and it is shown in the window instead.
function frame(t, $) {
  const D = direct($, t), k = D.k, c = $.c;
  const T = D.seq({ arrive: 0.9, type: 1.6, press: 0.5, work: 1.2, done: 1.6 }, 0.2);

  // The frame: a line of words beside the window when it is wide, above it when it is tall.
  const parts = D.wide ? D.cols(D.safe, [4, 8], 70 * k) : D.rows(D.safe, [2, 7], 40 * k);
  const head = D.headline("Ask for it. *Watch it happen.*", { box: parts[0], align: "left", size: 120 * k, lines: 4 });
  const win = D.window(parts[1], { title: "Your product" });

  // Inside the window: what was asked, the answer, and the field at the bottom.
  const body = D.inset(win.body, 36 * k);
  const field = D.ui.field(D.place(body, body.w, 88 * k, 0, 1), { placeholder: "Ask for anything", text: "Make the first cut from these clips", typed: T.type, send: true, pressAt: T.press, focus: t < T.press });
  const asked = D.ui.bubble("Make the first cut from these clips", { x: body.x + body.w, y: body.y, side: "right", maxW: body.w * 0.72 });
  const answer = D.ui.bubble("Done. Three clips, cut on the beat, captions on.", { x: body.x, y: asked.box.y + asked.box.h + 26 * k, maxW: body.w * 0.72, typed: T.work + 0.5 });
  const bar = D.place(body, body.w * 0.5, 14 * k, 0, 0.62);

  let screen = "";
  if ($.media && $.media.screen) screen = D.image("screen", win.body);
  else {
    screen += field.m;
    screen += D.pose({ op: [[T.press + 0.1, 0], [T.press + 0.3, 1]], y: [[T.press + 0.1, 30 * k], [T.press + 0.5, 0, "expo"]] }, asked.m);
    screen += D.pose({ op: [[T.work, 0], [T.work + 0.2, 1], [T.done - 0.2, 1], [T.done, 0]], sound: false }, D.ui.progress(bar, D.p(T.work, T.done - 0.2, "inOut")));
    screen += D.pose({ op: [[T.work + 0.5, 0], [T.work + 0.7, 1]] }, answer.m);
  }

  // The pointer crosses to the send button and presses it; the camera then closes in on the answer.
  const cur = D.cursor([{ at: T.type + 0.6, to: [win.box.x + win.box.w * 0.3, win.box.y + win.box.h * 0.95] }, { at: T.press, to: field.button || win.body, press: true }], { hideAt: T.work });
  const cam = D.camera([{ box: D.frame, pad: 0 }, { at: T.work, box: D.union(asked.box, answer.box, bar), pad: 0.22, dur: 1.3, drift: 0.008 }]);

  return D.stage({ light: [0.72, 0.28], depth: "grid" }) + cam.wrap(
    head.draw({ at: T.arrive * 0.3 }),
    D.pose({ y: [[0.1, 90 * k], [T.arrive, 0, "expo"]], op: [[0.1, 0], [0.45, 1]] }, win.m, D.clip(win.body, 0, screen)),
    cur.m
  );
}
