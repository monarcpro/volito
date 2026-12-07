# Films: Moments on a timeline

One graphic is a clip. A launch film, an ad or an explainer is several, in an order that does a job. Write
it as one film file and render it once: one timeline, one style, one sound track.

## The shape of a film

| Role | Its job | Moments |
|---|---|---|
| **hook** (first 2–5 s) | stop the scroll: a question, a number, a problem the viewer has | `question-typed`, `stat-punch`, `three-word-cut`, `headline-reveal`, `static-caption`, `problem-stack` |
| **turn** | bring the product in as the answer | `product-reveal`, `one-click`, `old-new-wipe`, `word-swap`, `whip-to-answer`, `window-pullback` |
| **proof** (one to three) | show it is true: the product working, numbers, people | `browser-demo`, `feature-trio`, `checklist-run`, `metric-wall`, `logo-wall`, `testimonial`, `steps-flow`, `speed-race` |
| **cta** (last 3–5 s) | one thing to do next | `cta-button`, `logo-lockup`, `url-type`, `recap-close` |

15 s is hook, turn, one proof, cta. 30 s adds two proofs. Never two hooks; never end on a proof.

## Find and read moments

```bash
volito moments                              # by role
volito moments "numbers counting up"        # ranked by description
volito moments --slot screenshot            # by what the person can give you: logo, stat, quote, screenshot, list, url …
volito moment browser-demo                  # its spec
```

A spec says why the moment works, which props are **slots** (the person's own subject — always fill these),
which are options, its timeline of named beats (`--beat count=0.8` moves one), and — measured from its own
frames — when it settles and how long it holds. `*stars*` in a headline set those words in the accent face.
MCP: `motion_moments`, `motion_moment` (`sheet: true` returns a contact sheet you can see).

No moment fits? `volito new my-claim --moment` scaffolds one (a lit ground, a block centred by measurement, the
`moment` block in `item.json` — role, mechanics, slots, why); use its folder as the scene's `"item"`. Keep
`beats.out` past the end so it holds to its cut, and run `volito check` on it until it reports nothing.

## Write the film

```bash
volito film question-typed product-reveal metric-wall cta-button --out film.json
```

writes the scenes with every slot spelled out. Replace the examples with the person's words:

```json
{
  "volito": 1,
  "aspect": "16:9",
  "style": "premiere",
  "transition": "zoom",
  "sound": { "bed": "Dm" },
  "scenes": [
    { "id": "hook", "item": "moments/question-typed", "props": { "question": "Why does every edit take a week?", "answer": "It takes *four minutes* now." } },
    { "id": "turn", "item": "moments/product-reveal", "start": "hook - 0.3", "props": { "name": "Tempo", "tagline": "The edit, *done*" } },
    { "id": "proof", "item": "moments/metric-wall", "transition": { "kind": "push", "direction": "left" } },
    { "id": "close", "item": "moments/cta-button", "transition": { "item": "transitions/ink" } }
  ]
}
```

- A scene is an `item` (any pack item, not only moments), a `program` file or inline `code`, with the options
  a Graphic spec takes: `props`, `style`, `colors`, `motion`, `mood`, `seed`, `speed`, `beats`, `words`.
- **Order and time.** Full-frame scenes follow one another. An overlay starts with the scene listed before
  it unless it says when. `start` is seconds, or a place on another scene: `"hook"` (when hook ends),
  `"hook - 0.3"` (0.3 s before that: an overlap), `"turn.start + 1.2"`, `"prev"`. `duration` cuts a scene;
  `from` starts it part-way into its own time; `rate` plays it faster or slower; `track` layers (higher draws
  on top).
- **Overlays in a film** are for things that ride over scenes — captions on a voice-over (`captions/…` with
  `words`), a name over footage — not for pointing at one scene's parts (places in % of the frame move when the
  aspect changes; change what a scene shows with its props), and not for laying a name plate over a full-frame
  graphic, where it covers what the scene is showing. A film grain over everything (`effects/grain`, `amount`
  near 0.1) looks good and makes every frame different: expect a file fifteen times the size.
- **Transitions** go on the incoming scene: `"cut"`, `"fade"`, `"flash"`, `"wipe"`, `"push"`, `"slide"`,
  `"iris"`, `"zoom"` and thirty more (`volito film --help` lists all 38: `diagonal`, `clock`, `diamond`, `blinds`,
  `doors`, `grid`, `halftone`, `uncover`, `zoom-out`, `swap`, `spin`, `flip`, `cube`, `fall`, `elastic`, `whip`,
  `split`, `shatter`, `through`, `blur`, `zoom-blur`, `light-leak`, `dissolve`, `burn`, `glitch`, `chromatic`,
  `warp`, `ripple`, `swirl`, `thermal`, `lens`), or `{ "kind": "wipe", "duration": 0.6, "direction": "up" }`, or
  an item of the transitions pack: `{ "item": "transitions/ink" }`. The film's `transition` is the default between full-frame scenes.
  One kind for the whole film; a different one only at the turn.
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
  `check`, `render`.

## What goes wrong

| You see | Fix |
|---|---|
| The product in the film is "Tempo" | A slot was left on its example: `validate` lists them |
| A cut feels abrupt | The outgoing moment had not settled: give it more `duration`, or a `fade` |
| The film drags | Shorten proofs first (`"duration": 3.5`), never the hook's read time |
| Two scenes fight | An overlay's `start` put it over a busy passage: place it on a quiet beat (`"turn.start + 1.2"`) |
| Sound is a wall | Fewer scenes with big hits back to back; drop the bed's level or the bed |
