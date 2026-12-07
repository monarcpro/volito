# Directing: a film's scenes, written

A library graphic is a finished shot. A film made only of them, with new words dropped in, looks like every
other film made of them: the same block in the middle of the same ground, twelve times. A film that looks made
for its subject is written scene by scene. This is how.

## Before any code

1. **What is specific to this subject?** Its real screen (ask for screenshots, or draw it from the product's
   own layout and words), its real numbers, its own example. Read the site: its headline is usually the film's
   last line, its hero example is usually the film's demo. Nothing invented: no numbers, customers, quotes or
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
   a third of the film; the last scene one thing to do.

## Start

```bash
volito film --own hook ask modes numbers close --out film.json    # film.json + scenes/<name>.js each
volito scene captions --kind proof                                # add one: open | demo | proof | close
volito scene stat --from moments/stat-punch                       # a library graphic's source, yours to change
```

Each starting scene is a staged, working scene of its kind — an opener, a product demo, figures, a close — to
rewrite, not to keep: `volito validate` reminds you while a scene is still its template.

## The director's kit

A scene program asks for it and everything is on what comes back. Times are scene seconds (negative counts back
from the end); sizes are canvas px — multiply by `D.k` so 9:16 and 16:9 read the same.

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
| `D.seq({ title: 1.2, type: 1.8, send: 0.5 }, 0.2)` | named moments laid end to end → `{ title: 0.2, type: 1.4, send: 3.2, end: 3.7 }`. A film retimes one with the scene's `"beats"` |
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
boxes, it is seen through: any wipe you can describe. Its first move is heard (`sound: false`, or `"pop"` /
`"whoosh"` / `"fade"`).

- `D.morph(from, to, p, markup)` — markup drawn at one box, carried p of the way to another: a card that grows
  into the window, a mark that travels to its corner.
- `D.along(points, p)` → `[x, y, angle]` — a place on a route, by distance. Anything can ride it.
- `D.part(name, { at, in: "pop", … }, markup)` and `D.text(name, { … }, str)` are the motion kit's parts: every
  move, mood and seed works on them, and a film's `"motion"` for the scene reaches them by name.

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
"arcs" | "none"`, `tone`, `strength`, `vignette`. Keep one ground across the film and move the light between
scenes: the film stays one place. Under a window that fills the frame, `depth: "none"`.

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
| `D.logo(name, box)` · `D.image("screen", box)` | the film's pictures: `"images": { "logo": "logo.svg", "screen": "shot.png" }` |

Everything a kit piece returns has its box, so the next thing — a pointer's target, the camera's framing — is
measured, never guessed.

## Shared code and pictures

The product's screen is usually drawn once and used in several scenes. Put it in one file and name it in the
film; every scene program gets it:

```json
{ "volito": 1, "style": "DESIGN.md", "shared": "scenes/shared.js",
  "images": { "logo": "assets/logo.svg", "shot": "assets/editor.png" },
  "scenes": [ { "id": "ask", "program": "scenes/ask.js", "placement": "full", "duration": 10 } ] }
```

`shared.js` holds function declarations only (`function appWindow(D, $, box, o) { … return { m, body, … }; }`).

## Sound

Poses, camera moves, typing, presses and ticks are heard without asking: `--sound` reads the motion. For a
scene's own design, define `function sound($) { return { cues: [...] }; }` beside `frame` (see `volito api`).
One bed for the film (`"sound": { "bed": "Dm" }`).

## Check, look, fix

```bash
volito check film.json     # every scene's own check and layout audit, and the film's staging
volito sheet film.json     # LOOK at it: every scene and every transition
volito still film.json --t 9.4 --out frame.png      # one frame at full size: is anything small?
volito render film.json --from 8 --to 12 --out part.mp4   # one stretch, to see a move
```

What the film check adds to the layout audit:

| It says | It means | Do |
|---|---|---|
| "N of M scenes are library graphics exactly as they ship" | the film is a cut of stock passages | write the scenes that carry the subject; direct the rest |
| "takes 40 % of the frame's width … small in an empty frame" | the scene's content is small | bigger, or a `camera` that comes closer |
| "5 scenes in a row are each a block centred in the frame" | every scene is staged the same | sides, a close-up, a full screen, a travelling camera |
| "is still the starting template" | a scaffold was never rewritten | write it |

## What goes wrong

| You see | Why | Fix |
|---|---|---|
| A part sits at its start pose for good | a key earlier than you meant: keys are read in time order | check the times (`D.seq` names start at its second argument, not at 0) |
| A camera push cuts a headline in half | the framed box is smaller than what must stay whole | frame the union (`D.union(head.box, win.box)`), or let the headline leave entirely |
| A neighbour slides off as the camera leans | the lean is too far for the zoom | centre nearer the middle, or zoom less |
| Text typed in a narrow field shows only its end | a one-line field scrolls | `wrap: true` and a field tall enough for the lines |
| Half a clip's name | the name does not fit the clip | the timeline shows a name only when it fits: shorten it |
| The same look in every scene | one layout reused | different boxes per scene; change which side the words are on |
| A scene reads as empty | content under half the frame | size type to its box (`D.headline` with a `box`), fill with the subject, not decoration |
