# Films: scenes on a timeline

One graphic is a clip. A launch film, an ad or an explainer is several scenes in an order that does a job. Write
it as one film file and render it once: one timeline, one style, one sound track.

**Write the scenes that carry the subject** (`references/directing.md`: the director's kit, staging, the
camera). The library's Moments are finished passages from other films — good as a quick cut, as a scene you
direct from the file, or as source to open and change. A film that is only Moments with new words in them looks
like one, and `volito check` reports it.

## The shape of a film

| Role | Its job | Written as | Moments for a quick cut |
|---|---|---|---|
| **hook** (first 2–5 s) | stop the scroll: a question, a number, a problem the viewer has | type, very large, with one move | `question-typed`, `stat-punch`, `three-word-cut`, `headline-reveal`, `static-caption`, `problem-stack` |
| **turn** | bring the product in as the answer | the product's own screen arriving | `product-reveal`, `one-click`, `old-new-wipe`, `word-swap`, `whip-to-answer`, `window-pullback` |
| **proof** (one to three) | show it is true: the product working, numbers, people | one shot the camera moves through | `browser-demo`, `feature-trio`, `checklist-run`, `metric-wall`, `logo-wall`, `testimonial`, `steps-flow`, `speed-race` |
| **cta** (last 3–5 s) | one thing to do next | the mark, the name, one button | `cta-button`, `logo-lockup`, `url-type`, `recap-close` |

15 s is hook, turn, one proof, cta. 30 s adds two proofs; 60 s is seven or eight scenes. Never two hooks; never
end on a proof.

## Start a film

```bash
volito film --own hook ask proof close --out film.json   # scenes of your own: scenes/<name>.js each, staged, to rewrite
volito film question-typed product-reveal metric-wall cta-button --out film.json   # a quick cut from Moments
volito scene numbers --kind proof --film film.json       # add a scene of your own (open | demo | proof | close)
volito scene stat --from moments/stat-punch              # add a library graphic's source, to change freely
```

## Moments: find and read them

```bash
volito moments                              # by role
volito moments "numbers counting up"        # ranked by description
volito moments --slot screenshot            # by what the person can give you: logo, stat, quote, screenshot, list, url …
volito moment browser-demo                  # its spec
volito moment browser-demo --code           # how it is written: read it before writing a scene like it
```

A spec says why the moment works, which props are **slots** (the person's own subject — always fill these),
which are options, its timeline of named beats (`--beat count=0.8` moves one), and — measured from its own
frames — when it settles and how long it holds. `*stars*` in a headline set those words in the accent face.
MCP: `motion_moments`, `motion_moment` (`sheet: true` returns a contact sheet you can see).

A Moment used in a film is a starting point: bring the camera closer (`"camera"`), set it beside your own
scene (`"box"`), re-time its parts (`"motion"`), or open its source (`volito scene <id> --from moments/<id>`)
and change what it draws.

## The film file

```json
{
  "volito": 1,
  "aspect": "16:9",
  "style": "DESIGN.md",
  "transition": "fade",
  "shared": "scenes/shared.js",
  "images": { "logo": "assets/logo.svg", "shot": "assets/editor.png" },
  "sound": { "bed": "Dm" },
  "scenes": [
    { "id": "hook", "program": "scenes/hook.js", "placement": "full", "duration": 5.4 },
    { "id": "ask", "program": "scenes/ask.js", "placement": "full", "duration": 10, "transition": { "kind": "zoom", "duration": 0.6 } },
    { "id": "stat", "item": "moments/stat-punch", "duration": 4, "props": { "value": 99, "suffix": "+", "label": "caption *languages*" },
      "camera": [{ "t": 0, "zoom": 1.5, "at": [50, 42] }, { "t": 3, "zoom": 1.7, "at": [50, 42] }] },
    { "id": "chart", "item": "data/bar-race", "start": "stat.start + 0.6", "duration": 3.2,
      "box": [54, 14, 40, 72], "radius": 28,
      "keys": [{ "t": 0, "x": 6, "op": 0 }, { "t": 0.6, "x": 0, "op": 1, "ease": "expo" }] },
    { "id": "close", "program": "scenes/close.js", "placement": "full", "duration": 7, "transition": "through" }
  ]
}
```

- A scene is a `program` file (your own `frame(t, $)`: say `"placement": "full"` and a `duration`), inline
  `code`, or an `item` (any pack item, a Moment, or a folder of your own), with the options a Graphic spec
  takes: `props`, `style`, `colors`, `motion`, `mood`, `seed`, `speed`, `beats`, `words`.
- **`shared`** is one file of helpers every scene program gets ahead of its own code (the product's screen drawn
  once). **`images`** are pictures the programs draw with `D.image(name, box)`: the film's for every scene, a
  scene's own on top (8 a scene).
- **Direct a scene from the file**, whatever it is:
  - `"camera"`: framings in time — `zoom` (1 is the whole scene) about a point `at` in % of the scene, `roll`,
    an `ease` into each. `t` is seconds after the scene comes on; negative counts back from when it goes.
    Closer than the whole scene, the view stays inside it.
  - `"box"`: `[x, y, width, height]` in % of the frame. The scene is laid out for that shape and drawn there,
    over the scene under it (track 1 unless you say), starting with the scene listed before it. `"radius"`
    rounds it.
  - `"keys"`: the whole scene moved — `x`, `y` (% of the frame), `s`, `r`, `op` in time.
  - `"bare"`: no ground of its own, so it sits on the scene under it (scenes built on `D.stage`, and the
    moments, product and camera packs; `validate` says when a graphic cannot).
- **Order and time.** Full-frame scenes follow one another. An overlay (or a boxed scene) starts with the scene
  listed before it unless it says when. `start` is seconds, or a place on another scene: `"hook"` (when hook
  ends), `"hook - 0.3"` (0.3 s before that: an overlap), `"turn.start + 1.2"`, `"prev"`. `duration` cuts a
  scene; `from` starts it part-way into its own time; `rate` plays it faster or slower; `track` layers (higher
  draws on top).
- **Overlays in a film** are for things that ride over scenes — captions on a voice-over (`captions/…` with
  `words`), a name over footage. A film grain over everything (`effects/grain`, `amount` near 0.1) makes every
  frame different: expect a file fifteen times the size.
- **Transitions** go on the incoming scene: `"cut"`, `"fade"`, `"flash"`, `"wipe"`, `"push"`, `"slide"`,
  `"iris"`, `"zoom"` and thirty more (`volito film --help` lists all 38: `diagonal`, `clock`, `diamond`, `blinds`,
  `doors`, `grid`, `halftone`, `uncover`, `zoom-out`, `swap`, `spin`, `flip`, `cube`, `fall`, `elastic`, `whip`,
  `split`, `shatter`, `through`, `blur`, `zoom-blur`, `light-leak`, `dissolve`, `burn`, `glitch`, `chromatic`,
  `warp`, `ripple`, `swirl`, `thermal`, `lens`), or `{ "kind": "wipe", "duration": 0.6, "direction": "up" }`, or
  an item of the transitions pack: `{ "item": "transitions/ink" }`. The film's `transition` is the default
  between full-frame scenes. Pick the cut for what the two scenes are doing: a `zoom` when one ends by pushing
  in and the next opens close, a `push` between two halves of an argument, `through` before the close. Scenes
  that share a ground and hand over by their own motion want a plain `fade` or a `cut`.
- One `style` for the whole film. A scene may override it; it rarely should.

## Check, look, render

```bash
volito validate film.json      # shape, each scene's props, the timeline; warns for slots still on their example
volito timeline film.json      # the scenes as bars
volito check film.json         # every scene's own check and layout audit
volito sheet film.json         # one image: every scene and every transition — look at it
volito still film.json --t 9.6 --out cut.png
volito render film.json --sound --out film.mp4
```

- `--sound` places every scene's own cues at film time (and the bed, if the file names one).
- `--motion-blur` opens a shutter (180°, 12 samples): transitions and fast movers streak, still frames stay
  sharp and cost nothing extra. Use it for the final render, not while iterating.
- `--from 8 --to 12` renders a stretch: the way to iterate on one cut.
- Options on the command line win over the file: `--aspect 9:16` re-lays every scene for vertical, `--style
  matinee` (or a DESIGN.md) re-skins the film, `--transition fade` changes the default cut. Check the sheet again.
- MCP: `motion_film` with `action`: `validate`, `timeline`, `preview` (the sheet as an image), `still`,
  `check`, `render`; `motion_scene` returns a scene of your own to start from.
- `check` also reads the film as a whole: how many scenes are library graphics untouched, scenes whose content
  is small in the frame, runs of scenes staged the same way (see `references/directing.md`).

## What goes wrong

| You see | Fix |
|---|---|
| It looks like a template | It is one: the scenes are library passages as they ship. Write the scenes that carry the subject; direct the rest (`camera`, `box`, `keys`, `motion`) |
| The product in the film is "Tempo" | A slot was left on its example: `validate` lists them |
| A cut feels abrupt | The outgoing moment had not settled: give it more `duration`, or a `fade` |
| The film drags | Shorten proofs first (`"duration": 3.5`), never the hook's read time |
| Two scenes fight | An overlay's `start` put it over a busy passage: place it on a quiet beat (`"turn.start + 1.2"`) |
| Sound is a wall | Fewer scenes with big hits back to back; drop the bed's level or the bed |
