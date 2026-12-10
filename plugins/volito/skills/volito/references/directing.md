# Directing: a piece you write, scene by scene

A pack item is a finished graphic for a standard job. A video about a subject made of them, with new words
dropped in, looks like every other video made that way: the same block in the middle of the same ground,
twelve times. A piece that looks made for its subject is written scene by scene, as one program. This is how.

## Before any code

1. **What is specific to this subject?** Its real screen (ask for screenshots, or draw it from the product's
   own layout and words), its real numbers, its own example. Read the site: its headline is usually the piece's
   last line, its hero example is usually the demo. Nothing invented: no numbers, customers, quotes or
   logos that are not theirs.
2. **A storyboard, one line a scene.** What is on screen, where it sits, what moves, how it hands over.

   | Scene | On screen | Staging | The move |
   |---|---|---|---|
   | hook | "The first cut takes all week." | type, left, very large | "all week" is struck; the new line takes the frame |
   | ask | the product's window | close on the field, then the whole window | typed, pressed; camera pulls back as the cut lands |
   | modes | three names and one panel | names stacked left, panel right | the open name changes; the panel's inside changes with it |
   | numbers | four figures on a wall | wider than the frame | the camera travels along it and stops on the last |
   | close | mark, name, button | centred | the mark draws, the button is pressed |

3. **Check it against these before writing:** no two scenes in a row staged the same way; something big in
   every frame; a camera move where a cut would have been; one idea a scene; the product visible for at least
   a third of the piece; the last scene one thing to do.

## The program

One file. The piece's scenes are functions; `frame` puts them in order. Nobody passes a length: the piece is as
long as its scenes together.

```js
// launch.js
function frame(t, $) {
  const D = direct($, t);
  return D.scenes([
    { id: "hook", dur: 5.4, draw: hook },
    { id: "ask", dur: 10.2, draw: ask, in: "zoom" },
    { id: "modes", dur: 7.6, draw: modes, in: { kind: "push", direction: "up" } },
    { id: "numbers", dur: 7.2, draw: numbers, in: "whip" },
    { id: "close", dur: 7, draw: close, in: { kind: "through", dur: 0.8 } },
  ]);
}

// What several scenes share is a function too: the product's window, drawn once.
function appWindow(D, $, box, o) { … return { m, body, … }; }

function hook(t, $) {            // a frame function like any other: t starts at 0, $.dur is 5.4
  const D = direct($, t), k = D.k;
  …
  return D.stage({ light: [0.2, 0.3] }) + …;
}
```

```bash
volito check launch.js                      # every scene audited, and how the piece is staged
volito sheet launch.js --out sheet.png      # LOOK: every scene settled, every transition mid-way
volito still launch.js --t 9.4 --out f.png  # one frame at full size: is anything small?
volito render launch.js --from 8 --to 12 --out part.mp4   # one stretch, to see a move
volito render launch.js --media screen=shot.png --audio music.mp3 --out launch.mp4
```

Write and look at one scene at a time: comment the others out of the list, or `--from` / `--to` its stretch.

## The director's kit

A scene asks for it and everything is on what comes back. Times are scene seconds (negative counts back from the
scene's end); sizes are canvas px — multiply by `D.k` so 9:16 and 16:9 read the same.

```js
function frame(t, $) {
  const D = direct($, t), k = D.k, c = $.c;
  …
  return D.stage(…) + cam.wrap(…);
}
```

### Time

| | |
|---|---|
| `D.seq({ title: 1.2, type: 1.8, send: 0.5 }, 0.2)` | named moments laid end to end → `{ title: 0.2, type: 1.4, send: 3.2, end: 3.7 }`. `--beat ask.type=2` moves one of the scene "ask" without touching the code |
| `D.tween([[0, 0], [0.6, 1, "out"], [3, 1], [3.4, 0, "in"]])` | any value over time. A key is `[time, value, ease]`; the ease is how it arrives. Values: a number, a point or any list of numbers, a box, a `"#hex"` colour |
| `D.p(a, b, ease)` | eased progress 0–1 through `[a, b]` |
| `D.stagger(i, n, { each: 0.06, from: "start" \| "end" \| "center" \| "edges" \| "random" })` | the delay of item i of n |
| `D.wave(period, phase)` | −1…1, for things that never sit quite still |

Eases are the motion kit's: `linear`, `in`, `out`, `inOut`, `expo`, `sine`, `back`, `elastic`, `bounce`, the
springs `snappy`, `punchy`, `bouncy`, `gentle`, `calm` (they overshoot and settle), `spring(f, d)`,
`cubic(x1, y1, x2, y2)`, `steps(n)`.

### Boxes: lay the frame out first

`D.frame` (the whole frame), `D.safe` (clear of the edges and, on 9:16, of the platforms' buttons), and
`D.wide` / `D.tall` / `D.square` for the frame's shape. Then cut:

```js
const [left, right] = D.cols(D.safe, [5, 7], 64 * k);   // by weight, with a gap; D.rows the same down
const cells = D.grid(right, 3, 2, 20 * k);              // row by row
const card = D.place(right, 600 * k, 360 * k, 0.5, 1);  // a w × h box set in another: ax, ay 0–1
const pic = D.fit(card, 16 / 9, "contain");             // the biggest box of a shape that fits ("cover" fills)
D.inset(b, 30 * k) · D.union(a, b) · D.center(b) · D.pct(50, 10, 44, 80) · D.lerpBox(a, b, p)
```

Wide and tall want different layouts, not one squeezed: `const parts = D.wide ? D.cols(D.safe, [4, 8], g) :
D.rows(D.safe, [2, 7], g);`.

### Elements in motion

```js
D.pose({ x: [[0.3, -400 * k], [1.0, 0, "expo"]], op: [[0.3, 0], [0.6, 1]], s: 1, r: 0, blur: 0, box: b, origin: "bottom-left" }, markup, more)
```

Any markup, posed: `x`, `y`, `s`, `sx`, `sy`, `r` (degrees), `skx`, `op`, `blur` — each a number or keys. It
turns and scales about `box` (`origin` picks a corner or an edge) or `ox`, `oy`. `clip` is a box, or keys of
boxes, it is seen through: any wipe you can describe.

- `D.morph(from, to, p, markup)` — markup drawn at one box, carried p of the way to another: a card that grows
  into the window, a mark that travels to its corner.
- `D.along(points, p)` → `[x, y, angle]` — a place on a route, by distance. Anything can ride it.
- `D.part(name, { at, in: "pop", … }, markup)` and `D.text(name, { … }, str)` are the motion kit's parts: every
  move, mood and seed works on them, and `--motion name.in=…` reaches them by name.
- `D.mix(how, p, going, coming)` changes one piece of markup into another the way a transition does (below):
  a card that burns into the next, a screen that flips to its other state.

### The camera

```js
const cam = D.camera([
  { box: field.box, pad: 0.2 },                                  // where it starts: framed on a box
  { at: T.send, box: win.box, pad: 0.03, dur: 1.4 },             // from T.send it travels, arriving 1.4 s later
  { at: T.done, box: D.union(a, b), pad: 0.1, dur: 1.2, drift: 0.006 }   // and creeps in while it holds
]);
return D.stage() + cam.wrap(everything) + overlayThatStaysPut;
```

A shot frames a box (`pad` is the margin, as a share of the box) or names `zoom` and `center`; `roll` tilts.
`cam.wrap(…)` draws what it sees; what you add outside the wrap rides with the lens (a headline over a
travelling shot). `cam.layer(depth, …)` is the same from further back (0 fixed … 1 with the subject), for a
background that moves less. `cam.point([x, y])` and `cam.box(b)` say where something is on screen. A world
wider than the frame is fine: draw the wall, move the camera along it.

Camera grammar that reads as direction: **open close and pull back** to reveal (the field, then the whole
product); **push in** on the result; **travel** along a row instead of cutting between its parts; **drift** on
every held shot so no frame is ever quite still. One move at a time, and let it land before the next.

### The ground

`D.stage({ light: [0.7, 0.3], depth: "grid" })` — the brand's ground, lit from a point (fractions of the frame;
key it and the light moves: `light: [[0, [0.2, 0.3]], [6, [0.4, 0.5]]]`), `depth` `"rings" | "grid" | "beams" |
"arcs" | "none"`, `tone`, `strength`, `vignette`. Keep one ground across the piece and move the light between
scenes: it stays one place. Under a window that fills the frame, `depth: "none"`.

### Type

- `D.headline("Say the edit. *It is cut.*", { box, align: "left", size: 180 * k, lines: 3 })` — the biggest
  size that fits the box in that many lines, the `*run*` in the accent. `head.draw({ at, in: "rise", stagger })`
  brings it on word by word; `head.word("cut")` is that word's box (strike it, underline it, point the camera at
  it); `head.box`, `head.size`, `head.end(at)`.
- `D.label("What this is", { box, valign: "top" })` — a small tracked label with the accent's square.
- `D.copy("A second line in plain words.", { box, size: 44 * k, lines: 2 })` — running text, wrapped;
  `.draw({ at })`.
- `D.count(109, at, 1.2)` — a figure counting up; `D.typed(str, at, cps)` / `D.typedEnd(…)` — text typed on;
  `D.caret(x, y, h)`.

A hook is type, set as big as the frame allows — 180–220 px at 1080 — not a line in the middle of an empty
ground. Left-aligned type with something happening beside or under it reads as designed; centred type on
nothing reads as a title card.

### A product's screen, piece by piece

Draw the subject's own screen — its layout, its words — not a generic dashboard.

| | |
|---|---|
| `D.window(box, { title \| url })` | a window: `{ m, body, bar, box }`; draw inside `body` (`D.clip(win.body, 0, …)`) |
| `D.card(box, { r, fill, stroke, shadow })` | the brand's surface |
| `D.ui.field(box, { placeholder, text, typed: at, send: true, pressAt, focus, wrap })` | a field that is typed in; `.button`, `.end` |
| `D.ui.bubble(str, { x, y, maxW, side: "right", typed })` | a chat bubble sized to its words; `.box` |
| `D.ui.timeline(box, tracks, { length, playhead })` | an editing timeline; clips land at their `at`, show an `image`; `.clip(i, j)`, `.x(sec)` |
| `D.ui.progress` · `toggle` · `tabs` · `toast` · `key` · `wave` · `skeleton` | bars, switches, tabs, a note that slides in, key caps, sound, stand-in text |
| `D.cursor([{ at: 1, to: [x, y] }, { at: 2.2, to: button, press: true }], { hideAt })` | a pointer that travels and presses; it reaches each stop AT its time |
| `D.tick(at, cx, cy, size)` · `D.tickBadge(at, cx, cy, r)` | a tick that draws; a ring that fills with one |
| `D.logo(name, box)` · `D.image("screen", box)` | the piece's pictures: `--media screen=shot.png`, or `"media": { "logo": "logo.svg", "screen": "shot.png" }` in its spec |

Everything a kit piece returns has its box, so the next thing — a pointer's target, the camera's framing — is
measured, never guessed.

## Scenes and the cuts between them

```js
D.scenes([
  { id: "hook", dur: 5.4, draw: hook },
  { id: "ask", dur: 10.2, draw: ask, in: "zoom" },
  { id: "close", dur: 7, draw: close, in: { kind: "iris", dur: 0.7, at: D.center(button) } },
], { in: "fade" });                       // the transition for scenes that name none (a cut, when you say nothing)
```

- A scene's `in` is how it comes in: a name, `{ kind, dur, direction: "left" | "right" | "up" | "down", color:
  "#hex" | "accent", at: [x, y] }`, or your own `(p, going, coming) => markup`. It plays over the scene's first
  moments while the one before holds its last frame, so every scene keeps its whole length.
- The names: `cut`, `fade`, `flash`, `wipe`, `push`, `slide`, `iris`, `zoom` · reveals `diagonal`, `clock`,
  `diamond`, `blinds`, `doors`, `grid`, `halftone` · moves `uncover`, `zoom-out`, `swap`, `spin`, `flip`, `cube`,
  `fall`, `elastic`, `whip`, `split`, `shatter` · light and focus `through`, `blur`, `zoom-blur`, `light-leak` ·
  noise `dissolve`, `burn`, `glitch`, `chromatic`, `warp`, `ripple`, `swirl`, `thermal`, `lens`.
- **Pick the cut for what the two scenes are doing**: a `zoom` when one ends by pushing in and the next opens
  close, a `push` between two halves of an argument, `through` before the close. Scenes that share a ground and
  hand over by their own motion want a plain `fade` or a `cut`. One showy transition a piece, not one a cut.
- **Inside a scene everything is on its own clock.** `t` starts at 0, `$.dur` is the scene's length, negative
  times count back from its end. Parts hold to the cut; `exit: true` on a scene lets them play their exits.
  `$.scene` is `{ id, index, count, start, dur, coming, going }` (`coming` runs 0–1 while it comes in).
- **What you draw outside `D.scenes` stays through every cut**: one ground under all of it
  (`D.stage() + D.scenes([...])`, with scenes that draw none), a mark in a corner, a progress line.
- **Something that carries across a cut** is drawn by both scenes in the same place, or outside the scenes:
  the window the first scene ends on is the window the second opens on, and a `cut` between them is invisible.

## Media and the recipe

Screenshots, logos, footage and music come by name: `--media screen=shot.png` on the command line, then
`D.image("screen", box)`, `D.video("demo", box, o)` or `D.audio("vo", o)` in the scene, on the scene's clock
(footage keeps moving through a transition). `--audio music.mp3` lays a soundtrack under the whole piece.
`references/media.md` has the rest: timing, grading, effects, cutting out. When the piece is right, keep it as a
spec beside its program:

```json
{ "volito": 1, "program": "launch.js", "placement": "full", "aspect": "16:9", "style": "DESIGN.md",
  "media": { "logo": "assets/logo.svg", "screen": "assets/editor.png", "music": "assets/music.mp3" },
  "audio": [{ "src": "music", "volume": 0.5, "fadeOut": 2 }] }
```

`volito render launch.volito.json --out launch.mp4` then renders the same piece anywhere, and `--aspect 9:16`
re-lays every scene for vertical (check the sheet again: wide and tall want different layouts).

## Sound

A piece's sound is the media it is given: the footage's own, a voice or music played with `D.audio` in the
scene that needs it, and a soundtrack under the whole piece (`--audio music.mp3`). Volito makes none of its own.
Time a voice to the scene that shows what it says; keep music at 0.25–0.4 under a voice, with a fade at each end.

## What the check says about the whole piece

| It says | It means | Do |
|---|---|---|
| "takes 40 % of the frame's width … small in an empty frame" | the scene's content is small | bigger, or a camera that comes closer |
| "5 scenes in a row are each a block centred in the frame" | every scene is staged the same | sides, a close-up, a full screen, a travelling camera |
| "its scenes run 31 s and the graphic is 4 s long" | a length was given that is not the scenes' | leave `--duration` (and the spec's `duration`) out |
| a layout finding that starts with a scene's name | that scene, at that second of the piece | fix it there; `volito still --t` shows the frame |

## What goes wrong

| You see | Why | Fix |
|---|---|---|
| A part sits at its start pose for good | a key earlier than you meant: keys are read in time order | check the times (`D.seq` names start at its second argument, not at 0) |
| A scene never shows | the one before it is longer than you think, or its `draw` returns nothing | `volito check` prints every scene's stretch; a `draw` must `return` its markup |
| The whole piece is 4 s long | `--duration 4` or a `"duration"` in the spec | leave the length out: it is read from the scenes |
| A scene's first second is hidden | its transition plays over it | start the scene's own motion after `$.scene` has come in, or shorten the transition's `dur` |
| A camera push cuts a headline in half | the framed box is smaller than what must stay whole | frame the union (`D.union(head.box, win.box)`), or let the headline leave entirely |
| A neighbour slides off as the camera leans | the lean is too far for the zoom | centre nearer the middle, or zoom less |
| Text typed in a narrow field shows only its end | a one-line field scrolls | `wrap: true` and a field tall enough for the lines |
| Half a clip's name | the name does not fit the clip | the timeline shows a name only when it fits: shorten it |
| The same look in every scene | one layout reused | different boxes per scene; change which side the words are on |
| A scene reads as empty | content under half the frame | size type to its box (`D.headline` with a `box`), fill with the subject, not decoration |
