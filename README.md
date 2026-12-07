<p align="center">
  <a href="https://volito.dev"><img src=".github/assets/banner.jpg" alt="Volito: make videos with code. Fast motion graphics for AI agents and developers, by MONARC PRO." width="100%"></a>
</p>

<h1 align="center">Volito</h1>

<p align="center"><strong>Make videos with code. The fast motion graphics engine for AI agents and developers.</strong></p>

<p align="center">
  <a href="https://www.npmjs.com/package/volito"><img src="https://img.shields.io/npm/v/volito?color=2433e8&label=npm" alt="npm version"></a>
  <a href="https://github.com/monarcpro/volito/actions/workflows/ci.yml"><img src="https://github.com/monarcpro/volito/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/engine-MIT-dfff4f?labelColor=15140f" alt="Engine licence: MIT"></a>
  <a href="https://volito.dev/docs"><img src="https://img.shields.io/badge/docs-volito.dev-ff6a3d?labelColor=15140f" alt="Docs on volito.dev"></a>
</p>

<p align="center">
  <a href="https://volito.dev">Website</a> ·
  <a href="https://volito.dev/docs">Docs</a> ·
  <a href="https://volito.dev/docs/packs">Packs</a> ·
  <a href="https://volito.dev/docs/agents">For agents</a> ·
  <a href="https://www.npmjs.com/package/volito">npm</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

By [MONARC STUDIOS](https://monarcpro.app), the team behind MONARC PRO. Volito is the motion graphics engine
inside the [MONARC PRO](https://monarcpro.app) video editor, opened up; the name is Latin for “to flutter”.
Every graphic is a small program — `function frame(t, $)` returns the SVG of one frame — so it is
readable, diffable, seekable to any frame, and something an AI agent can write and fix. It ships with
471 ready-made graphics in twenty-one packs (3D, maps of the world and of the United States, India and Spain, transitions, kinetic type, captions on the voice, interactive UI, product scenes, camera moves, code windows, hand-drawn sketches, filter effects and a library of film Moments among them), 37 brand styles,
sixteen animated patterns, a CLI, a Node API, a browser player and an MCP server, and renders to ProRes 4444 or HEVC with alpha, WebM, MP4, GIF, PNG frames or SVG — one graphic, or a whole film of them on one timeline.

- **One design, every brand.** Items draw with colour roles and faces, not fixed colours: pass one of 37
  built-in styles, your `DESIGN.md`, or a couple of overrides, and the whole pack re-skins.
- **One design, every aspect.** Layouts follow the canvas and keep to title-safe areas, including the
  space platforms reserve on 9:16. 16:9, 9:16, 1:1 and 4:5 from the same item.
- **On the voice.** Give a transcript and text lands on the words that say it.
- **Drops onto footage.** Overlays render with real alpha for Premiere, Resolve, Final Cut, After
  Effects and CapCut.
- **Sounds like it moves.** `--sound` gives any render a sound track Volito synthesises itself — a pop for
  every spring, a whoosh for every move across the frame, ticks for letters, a hit for a slam, a bed in a
  key — and a program can design its own cues beside its frames.
- **Agent-native.** An MCP server gives Claude Code, Cursor and other agents tools to find, preview (as an
  image they can see), check and render graphics — or to write their own.
- **Lined up, and proven so.** Text is centred by each face's real metrics, and `volito check` measures every
  frame: a label off-centre in its pill, text over text, past its card, hidden under a sticker, hard to read on
  its ground, or lost on bright or dark footage is reported before you render. The whole library passes it.
- **Films, not only clips.** Moments are timed passages that already work (hooks, turns, proofs, calls to
  action) with slots for your subject; a film file puts them on one timeline with transitions and one sound track.
- **Many scripts.** Latin, Latin Extended, Vietnamese, Cyrillic, Greek and Devanagari (Hindi), shaped properly.

<p align="center">
  <img src=".github/assets/intro.gif" alt="A 10-second Volito intro: kinetic type, the logo dropping in, an extruded 3D wordmark and an end card" width="420"><br>
  <sub>This intro is a Volito program: kinetic type, a 3D wordmark and an end card, rendered in Node.</sub>
</p>

```bash
npx volito render lower-third \
  --prop name="Priya Sharma" --prop role="Product designer" \
  --style premiere --aspect 16:9 --out priya.mov
```

## Install

```bash
npm install volito      # or run it with npx, nothing to install
```

Volito was first published as `@monarcpro/motion`; that package is deprecated in favour of this one.

Node 20.10 or newer. Video formats need [ffmpeg](https://ffmpeg.org) on your `PATH` (or `VOLITO_FFMPEG`);
stills, contact sheets and PNG frames do not. WebM needs an ffmpeg built with libvpx.

| Package | For |
| --- | --- |
| [`volito`](https://www.npmjs.com/package/volito) | the renderer, the CLI, the Node API, the MCP server and the packs (also `volito/browser` and `volito/player`) |
| [`@monarcpro/volito-sdk`](packages/sdk) | editing films and Graphic specs from code: typed edits, undo, JSON Patch, saving, templates |
| [`@monarcpro/volito-player`](packages/player) | `<volito-player>` on its own, for pages that only play graphics and films |

All three are released together, at one version.

## The packs

<img src=".github/assets/packs.jpg" alt="A render from each of the twenty-one packs: Essentials, Broadcast, Social, Data, 3D, Carousels, Transitions, Annotate, Cursors, Type, Captions, Backdrops, Orbs, Promo, UI, Product, Camera, Code, Sketch, Effects and Moments" width="100%">

471 graphics in twenty-one packs. Every one takes any brand style and any aspect, and every part of it takes any move.

| Pack | Items |
| --- | --- |
| **Essentials** (19) | `lower-third` · `title-card` · `headline` (kinetic, on the voice) · `subscribe` · `social` · `callout` · `stat` · `bar-chart` · `steps` · `quote` · `banner` · `end-card` · `logo-sting` · `wipe` · `chapter` (outlined number, chapter segments) · `logo-wall` ("trusted by" wordmarks) · `progress-bar` (export, upload) · `before-after` (a handle that sweeps) · `agenda` (topics and timestamps) |
| **Broadcast** (18) | Lower thirds in twelve looks — `lt-bars`, `lt-reveal` (mask reveal), `lt-kicker`, `lt-pill` (picture or initials, status dot), `lt-news` (tight boxes) — `ticker` (crawl), `live-badge` (viewers, clock), `score-bug` (teams, scores, clock, goal flash), `location` (pin and place card), `countdown` · `lt-clean-bar` · `lt-dark-card` · `lt-accent-underline` · `lt-bold-block` · `lt-color-block` · `lt-side-rule` · `lt-neon-border` · `camcorder-hud` |
| **Social** (13) | `follow-card` (profile, count, Follow press) · `notification` (phone or desktop) · `notifications` (a stack that cascades) · `comments` (typing on) · `chat` (thread with typing dots) · `post` (counts and a heart) · `now-playing` (music card) · `rating` (stars, score, review) · `poll` (bars fill to results) · `milestone` (count rolls to the goal, confetti) · `story` (story frame over footage) · `live-chat` (stream chat) · `joined` (avatar group) |
| **Data** (30) | `line-chart` (draws on, target line) · `donut` · `bar-race` (overtaking across periods) · `goals` (meters) · `versus` · `timeline` (milestone cards) · `funnel` · `world-map` (a choropleth: one colour scale, legend, source, regions) · `flight` (a great-circle route between two places) · `heatmap` (calendar) · `gauge` (needle dial) · `kpi-grid` (tiles with change chips and trends) · `waffle` (one cell a percent) · `leaderboard` · `us-map` · `spain-map` · `us-hex-map` · `us-bubbles` · `us-flows` · `combo-chart` · `decline` · `chart-story` · `stat-track` · `oscilloscope` · `bounce-race` · `india-map` · `india-bubbles` · `india-flows` · `money-count` · `country-focus` |
| **3D** (11) | `logo-3d` (extruded wordmark, light sweep) · `title-3d` (letters flip up) · `number-3d` (an extruded counter) · `card-flip` (front and back) · `cube` (a word prism that rolls) · `bars-3d` (orbiting camera) · `globe` (spins to a country, routes arc in) · `exploded-stack` (isometric layers spread apart with labels) · `iso-blocks` (an isometric block chart) · `frost-orbit` · `turntable` |
| **Carousels** (9) | Your pictures, or tiles in the brand's colours: `ring-carousel` (a ring that swings card to card) · `orbit-carousel` (cards orbit a title) · `path-carousel` (a conveyor along a curve) · `text-ring` (words circling a centre) · `cover-flow` · `sphere-carousel` · `arc-wall` · `headline-ring` · `cuboid-wave` |
| **Transitions** (17) | Cover the frame by the cut, reveal the next shot: `iris` (circle, diamond, star, square) · `blinds` · `doors` (with a Bauhaus disc) · `glitch` · `ink` (wobbly blooms) · `clock` · `tiles` (Bauhaus shapes) · `pixels` · `stripes` · `slices` · `whip` — each with a word at the cut · `curtain` · `paper-rip` · `paper-scraps` · `scribble-wipe` · `word-wall` · `portal` |
| **Annotate** (16) | Point at things in footage (places in % of the frame): `arrow` (hand-drawn or clean) · `circle` · `spotlight` (feathered dim) · `focus` (brackets that lock on) · `highlight` (highlighter, underline, box, strike) · `stamp` (pressed ink) · `reactions` (live hearts, likes, fire) · `pointer` (leader line and card) · `emphasis` · `markers` (numbered) · `bracket` (curly brace and note) · `box-label` (box with a tab) · `cursor` (glides in and clicks) · `measure` (dimension line) · `check` (tick or cross) · `countdown-circle` |
| **Cursors** (14) | Over screen recordings: `agent-cursor` (an AI agent types each step and clicks) · `multiplayer` (people's cursors with name tags) · `drag-drop` (a file dragged to a drop zone) · `text-select` (a selection and its toolbar) · `context-menu` (a right-click menu) · `annotate-pen` · `marquee-select` · `dart` · `magnetic` · `oversized` · `pull-to-refresh` · `touch` · `glyph-trail` · `swipe-rail` |
| **Type** (50) | Kinetic type: `typewriter` · `word-swap` (a word that keeps changing) · `split-flap` · `marquee` (tilted scrolling bands) · `echo` · `liquid-fill` · `decode` · `word-by-word` · `key-phrase` (marker on *marked* words) · `stack` (editorial) · `slot` (a reel that rolls and lands) · `outline-draw` (traced, then filled) · `flex` (weight in a wave) · `shimmer` (a sheen sweeps across) · `stream` (an AI answer streaming in) · `tile-flip` (tiles turn over to a second headline) · `reveal` · `swap` · `caret-swap` · `strike-replace` · `morph` · `center-build` · `title-calm` · `wordmark-close` · `number-wheel` · `number-pop` · `slam-assemble` · `headline-slam` · `ticker-takeover` · `annotate-word` · `tile-resolve` · `perspective-marquee` · `ghost-word` · `invert` · `shutter-slam` · `texture-fill` · `hanging-sign` · `parallax-layers` · `colorama-wipe` · `echo-trail` · `particle-text` · `scan-band` · `slit-scan` · `mask-reveal` · `ink-bleed` · `canopy-part` · `glass-hero` · `glass-shards` · `cursor-light` · `wireframe-portal` |
| **Captions** (67) | On the voice from a transcript (see *Captions on the voice*): `camera-follow` (a camera that follows the words) · `karaoke` · `pop` · `subtitles`, 30 motion styles (`marker`, `neon-tubes`, `scramble`, `slam`, `typed`, `flipboard`, `lyrics`, `messages`, `crawl` …), 23 social looks — line styles (`index-card`, `tape-bars`, `punch-outline`, `ember-caps` …) and key-word lockups (`headline-word`, `tide-poster`, `circled-word`, `notebook` …) — and 10 script styles: `pen-write` · `cursive-neon` · `groovy-script` · `script-sandwich` · `swash-mark` · `vow-script` · `brush-ribbon` · `script-fill` · `doodle-script` · `script-duet` |
| **Backdrops** (38) | Moving grounds: `pattern` (any of the sixteen) · `aurora` · `tiles` (Bauhaus field) · `retro-grid` (synthwave) · `blobs` (lava goo) · `gradient` · `starfield` · `bokeh` · `topo` · `halftone` (riso screens) · `waves` · `orbits` · `dot-grid` (ripples) · `paper-cut` (layered hills) · `clouds` · `streaks` · `marble` · `plasma` · `swirl` · `liquid` · `cells` · `spectrum` · `falling-lines` · `god-rays` · `ripples` · `sine-wave` · `spiral` · `strands` · `equalizer` · `prism` · `lens-flare` · `anamorphic` · `galaxy` · `tunnel` · `lcd-board` · `beat-pulse` · `snow` · `facet-morph` |
| **Promo** (9) | `sale-badge` (starburst) · `price-card` (counts down, strike, click) · `coupon` (copy the code) · `offer-countdown` (D:H:M:S) · `features` (checklist) · `cta` (button and cursor) · `launch` · `ribbon` (crossing tapes) · `avatar-mosaic` |
| **UI** (25) | Interactive states (see *Interactive states*): `button` (idle, hover, press, loading, done) · `toggle` · `like` (rolling count) · `loader` (success or failure) · `bell` (badge, read) · `avatar-group` · `card-expand` · `icon-swap` · `icon-morph` · `input-feedback` · `menu-morph` · `accordion` · `skeleton` · `success-check` · `line-loader` · `tabs` · `hover-card` · `sheet` · `typing-indicator` · `gloss-card` · `card-exit` · `focus-swap` · `card-stack` · `micro` · `gooey-split` |
| **Effects** (16) | SVG filters, no GPU: `grain` (film grain, re-rolled every film frame) · `light-leak` · `glass` (frosted card over drifting colour) · `chromatic` (channels split and snap) · `warp` (liquid ripple settling) · `neon` (flickers on) · `ascii-pass` · `beat-hit` · `confetti` · `light-sweep` · `dither-pass` · `particle-reveal` · `vignette` · `screen-look` · `freeze-frame` · `cinemagraph` |
| **Orbs** (14) | Spheres of light and matter, for a ground or a hero: `chrome` · `plastic` · `obsidian` · `thin-film` · `holographic` · `hologram` · `thermal` · `nebula` · `water` · `liquid-metal` · `goo` · `frost` · `light-edge` · `cosmic` |
| **Product** (43) | Scenes a product film is cut from: `device-stage` · `multi-device` · `screen-flow` · `sticky-swap` · `focus-zoom` · `zoom-follow` · `hub` · `surround` · `orbit` · `overwhelm` · `avatar-cloud` · `card-grid` · `split-cards` · `stack-shuffle` · `tracing-beam` · `path-traveler` · `throw-snap` · `scroll-feed` · `scan-gate` · `segmentation` · `vector-editor` · `telemetry-hud` · `state-chips` · `stepper` · `settings-flow` · `signup-flow` · `soft-blob` · `notes-typing` · `store-badges` · `app-proof` · `typed-prompt` · `media-grid` · `vertical-fill` · `channel-intro` · `answer-rank` · `ai-chat` · `avatar-match-cut` · `converge-to-mark` · `glass-cards` · `glass-os` · `mark-to-wordmark` · `app-install` · `orbit-card` |
| **Camera** (15) | A camera over your interface: `push-in` · `pull-back` · `pan-stations` · `drift-hold` · `focus-rack` · `device-dive` · `scroll-story` · `dolly-zoom` · `rack-focus` · `shake` · `depth-stack` · `zoom-cards` · `move` · `filmed-screen` · `tilt-reveal` |
| **Code** (10) | Code on screen: `typing` · `diff` · `highlight` · `morph` · `scroll` · `editor` · `terminal` · `slab` · `particles` · `dissolve` |
| **Sketch** (13) | Drawn by hand, lines that boil and a pen that leads: `title` · `write-title` · `path-text` · `speech-bubble` · `frame` · `flow` · `whiteboard` · `stroke-trace` · `checklist-card` · `decision-tree` · `stitched-text` · `stop-motion` · `walk-and-point` |

| **Moments** (24) | Passages of a film, full-frame, each holding to its cut (see *Moments*). Hooks: `question-typed` · `stat-punch` · `three-word-cut` · `headline-reveal` · `static-caption` · `problem-stack`. Turns: `product-reveal` · `one-click` · `old-new-wipe` · `word-swap` · `whip-to-answer` · `window-pullback`. Proofs: `browser-demo` · `feature-trio` · `checklist-run` · `metric-wall` · `logo-wall` · `testimonial` · `steps-flow` · `speed-race`. Calls to action: `cta-button` · `logo-lockup` · `url-type` · `recap-close` |

`volito info <item>` lists every prop. To see them all live, serve this package's folder and
open `examples/gallery.html`.

## Moments

A launch film is a handful of passages that each do one job: a hook stops the scroll, a turn brings the
product in, proofs show it is true, a call to action closes. The Moments library is those passages, ready:
24 composed full-frame scenes with lit grounds and a camera, each saying why it works and which props are
*slots* — the places your own subject goes (a name, a stat, a logo, a screenshot, a quote, a list).

```bash
volito moments                               # the library by role
volito moments "customer quote with stars"   # ranked by what you describe
volito moments --role proof --slot stat      # by role, mechanic or the kind of thing you have
volito moment stat-punch                     # one moment's spec: why it works, its slots, its timeline
volito render moments/stat-punch --prop value=42 --prop suffix=% --prop label="of viewers *stay*"
volito moments --export moments/             # a clip, a still, a sheet and a spec for each, with manifest.json
```

`volito new my-claim --moment` starts your own from a template (a lit ground, a block centred by measurement,
its `moment` block). Its folder goes anywhere an item does — a film scene's `"item"`, `volito render ./my-claim` —
and in a pack of your own (`--packs`) it joins the library, the manifest and the search.

A moment's spec is measured from its own frames: when it settles, how long it holds, what moves when, and
the named beats you can move with `--beat`. `*stars*` in a headline set those words in the brand's accent
face. `--json` (or `--export`) gives the library as a manifest (`volito-moments/1`): for each moment its role
(`hook`, `turn`, `proof`, `cta`), position, mechanics (`counter`, `typewriter`, `camera-push`, `wipe-reveal` …),
slots, why, timeline labels, a fingerprint of its code, and with `--export` its clip, still and sheet.

## Films

A film is scenes on one timeline, rendered as one video with one sound track. **You write the scenes.** A
library graphic is a finished shot; a film made only of them with new words dropped in looks like every other
film made of them, and `volito check` says so. The scenes that carry your subject are programs of your own,
staged with the director's kit — a lit ground, boxes to lay the frame out in, a camera that frames any box and
travels between framings, any value keyed in time, and a product's screen piece by piece:

```bash
volito film --own hook ask proof close --out launch.json   # a film file and scenes/<name>.js each, staged, to rewrite
volito scene numbers --kind proof                          # one more scene of your own: open | demo | proof | close
volito scene stat --from moments/stat-punch                # or a library graphic's own source, to change freely
volito check launch.json                                   # every scene's audit, and how the film is staged
volito sheet launch.json                                   # a contact sheet: every scene and every transition
volito render launch.json --sound --out launch.mp4
```

```js
// scenes/ask.js — close on the request being typed, then back to the whole frame as it is sent
function frame(t, $) {
  const D = direct($, t), k = D.k;
  const T = D.seq({ type: 1.8, press: 0.5, back: 1.4, hold: 2 }, 0.3);          // named moments, end to end
  const [words, screen] = D.wide ? D.cols(D.safe, [4, 8], 70 * k) : D.rows(D.safe, [2, 7], 40 * k);   // the frame, in boxes
  const head = D.headline("Ask for it. *Watch it happen.*", { box: words, align: "left" });
  const win = D.window(screen, { title: "Their product" });                     // draw THEIR screen in win.body
  const field = D.ui.field(D.place(D.inset(win.body, 36 * k), win.body.w - 72 * k, 88 * k, 0, 1), { text: "Make the first cut", typed: T.type, send: true, pressAt: T.press });
  const cam = D.camera([{ box: field.box, pad: 0.25 }, { at: T.press, box: D.frame, pad: 0, dur: 1.3 }]);   // open close, pull back
  return D.stage({ light: [0.7, 0.3] }) + cam.wrap(win.m, field.m, head.draw({ at: T.back }));
}
```

```json
{
  "$schema": "https://volito.dev/schema/film.v1.json",
  "volito": 1,
  "aspect": "16:9",
  "style": "DESIGN.md",
  "transition": "fade",
  "shared": "scenes/shared.js",
  "images": { "logo": "assets/logo.svg" },
  "sound": { "bed": "Dm" },
  "scenes": [
    { "id": "hook", "program": "scenes/hook.js", "placement": "full", "duration": 5 },
    { "id": "ask", "program": "scenes/ask.js", "placement": "full", "duration": 8, "transition": "zoom" },
    { "id": "stat", "item": "moments/stat-punch", "props": { "value": 99, "suffix": "+", "label": "caption *languages*" },
      "camera": [{ "t": 0, "zoom": 1.5, "at": [50, 42] }, { "t": 3, "zoom": 1.7 }] },
    { "id": "close", "program": "scenes/close.js", "placement": "full", "duration": 6, "transition": "through" }
  ]
}
```

- **The director's kit** (`const D = direct($, t)`; `volito api` lists it all). Time: `D.seq` (named moments end
  to end), `D.tween` (any number, point, box or colour over keys, on any ease or spring), `D.stagger`. Boxes:
  `D.safe`, `D.cols`, `D.rows`, `D.grid`, `D.place`, `D.fit`, `D.union`. Motion: `D.pose` (any markup moved,
  scaled, turned, faded, blurred or clipped by keys), `D.morph` (carried from one box to another), `D.along` (a
  place on a route). The camera: `D.camera([{ box }, { at, box, pad, dur, drift }])` with `wrap`, `layer`,
  `point`. The ground: `D.stage`. Type: `D.headline`, `D.label`, `D.copy`, `D.count`, `D.typed`. A product's
  screen: `D.window`, `D.card`, `D.cursor`, `D.ui.field`, `bubble`, `timeline`, `progress`, `toggle`, `tabs`,
  `toast`, `key`, `wave`.
- **Any scene directed from the file.** `"camera"` puts a camera over a scene (framings in time: `zoom` about a
  point `at`, in % of the scene); `"box"` draws it in a part of the frame, laid out for that shape, over the
  scene under it (`"radius"` rounds it, `"bare"` leaves out its own ground); `"keys"` move the whole scene
  (`x`, `y`, `s`, `r`, `op`). So a library graphic is not stuck in its own staging either.
- **Shared code and pictures.** `"shared"` names one file of helpers every scene program gets (the product's
  screen, drawn once); `"images"` are pictures the programs draw with `D.image(name, box)`.
- **Placing scenes.** Full-frame scenes follow one another; overlays and boxed scenes ride on top, starting
  with the scene listed before them unless they say when. A `start` is seconds, or a place on another scene:
  `"hook"` (its end), `"hook - 0.3"`, `"turn.start + 1.2"`, `"prev"`. `track` layers scenes; `from` and `rate`
  play a scene's own time from a point and at a speed; `duration` cuts it. Options on the command line win over
  the file: `--aspect 9:16` re-lays the whole film, `--style` re-skins it.
- **Transitions.** `cut`, `fade`, `flash`, `wipe`, `push`, `slide`, `iris`, `zoom` and thirty more (`diagonal`,
  `clock`, `blinds`, `doors`, `grid`, `halftone`, `spin`, `flip`, `cube`, `elastic`, `whip`, `shatter`, `blur`,
  `light-leak`, `burn`, `glitch`, `ripple`, `lens` …) play over the first half second of the incoming scene (the
  outgoing scene holds its last frame under it); `{ "item": "transitions/ink" }` lays any item of the
  transitions pack over the cut. A film-level `transition` is the default between full-frame scenes.
- **What the check says about the whole film.** How many scenes are library graphics exactly as they ship; a
  scene whose content is small in an empty frame; a run of scenes each staged as a centred block; a scene that
  is still its starting template.
- **One sound track.** With `--sound` (or `"sound"` in the file) every scene's own cues — a pose's first move, a
  camera's travel, typing, a press — are placed at film time, over an optional bed in a key.
- **Motion blur.** `--motion-blur` (or `"motionBlur": { "shutter": 180, "samples": 12 }`) opens a shutter:
  fast movers and transitions streak, still frames are drawn once and stay sharp. It works on single graphics too.
- **A stretch of it.** `--from 4 --to 9` renders only those seconds (of a film or a graphic).
- **In the browser.** `<volito-player film="launch.film.json">` plays a film with the same timeline, mixes and
  direction a render uses: the film's camera, boxes, keys, shared helpers and pictures included.
- **A quick cut.** `volito film question-typed product-reveal browser-demo cta-button --out draft.json` cuts a
  draft from Moments; `volito schema film` prints the JSON Schema.

## Motion without limits

Every item is made of named **parts** (`volito info lower-third` lists them: `scrim`, `spine`, `plate`,
`name`, `role`). Any part takes any move, and the moves combine freely:

```bash
volito render lower-third \
  --motion name.in=typewriter --motion plate.in=iris --motion "*.ease=bouncy" \
  --motion role.emphasis=pulse@2 --motion spine.idle=pulse --out priya.mov
```

| Setting | Takes |
| --- | --- |
| `in`, `out` | 38 moves — `rise` `drop` `slide` `smear` `arc` `pop` `zoom` `push` `grow` `wipe` `iris` `shutter` `blinds` `diagonal` `blur` `flip` `turn` `spin` `roll` `swing` `skew` `stretch` `squash` `bounce` `elastic` `slam` `tilt` `float` `glitch` `flicker` `typewriter` `scramble` … An exit plays its move backwards. |
| `ease` | `out` `inOut` `expo` `back` `elastic` `bounce`, springs `snappy` `punchy` `bouncy` `calm` `wobbly`, or `spring(f,d)`, `steps(n)`, `cubic(x1,y1,x2,y2)` |
| `from`, `outFrom` | the side a move comes from or leaves to (`left`, `right`, `up`, `down`, diagonals) |
| `dur`, `delay`, `at`, `outAt`, `distance`, `intensity`, `origin`, `blur` | timing, travel, scale, pivot, motion blur |
| `idle` | a loop while it holds: `float` `bob` `pulse` `breathe` `wiggle` `sway` `drift` `jitter` `spin` `heartbeat` `shimmer` |
| `emphasis` | hits at a time, a beat or a spoken word: `"shake@1.2, pop@now"` (`pulse` `pop` `shake` `jump` `wobble` `flash` `spin` `rubber` `tada`) |
| `split`, `order`, `stagger` | text whole, or by `lines` / `words` / `letters`, `forward` `reverse` `center` `edges` `random` |
| `keys` | your own keyframes: `[{"t":0,"x":-300,"op":0},{"t":0.8,"x":0,"op":1,"ease":"bouncy"}]` — any path |

Or let it choreograph itself: `--mood energetic | elegant | playful | cinematic | glitchy | minimal | retro | kinetic`,
and `--seed <n>` for a new take on every number (the same number always moves the same way). `--speed 2` plays
it all twice as fast. `volito moves` lists everything. Programs you write get the same kit:
`const M = motion($, t); M.part("card", { at, in: "pop", box }, markup)`.

## 3D and maps

The 3D items are real geometry, not tricks: meshes are lit, faces turned away are culled, everything is
sorted far to near and projected through a perspective camera — then drawn as SVG paths, so 3D renders on
any machine with no GPU, at the same speed as the rest. 3D text is extruded from the outlines of the
bundled faces (read straight from the font files), so a logo turns in the brand's own type.

```js
function frame(t, $) {
  const S = scene3d($, { camera: { yaw: -20 + 40 * (t / $.dur), pitch: -8 } });
  S.add(S.text("VOLITO", { face: $.font("display"), size: 220 * $.k, depth: 60 * $.k, color: $.c.fg, side: $.c.accent }));
  return S.render();
}
```

### three.js

Programs can also be written with the real [three.js](https://threejs.org) API (r187, MIT) — build a scene once,
move it by `t`, and `renderThree` draws it. Use `THREE` and the library comes with your program.

```js
function setup($) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, $.W / $.H, 0.1, 100);
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(4, 6, 5); sun.castShadow = true;
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x334455, 0.8));
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.9, 0.3, 140, 18), new THREE.MeshStandardMaterial({ color: $.c.accent, roughness: 0.3 }));
  knot.castShadow = true; scene.add(knot);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.6; floor.receiveShadow = true; scene.add(floor);
  return { scene, camera, knot };
}
function frame(t, $) {
  const S = $.state;
  S.camera.position.set(Math.sin(t * 0.4) * 6.5, 1.4, Math.cos(t * 0.4) * 6.5);
  S.camera.lookAt(0, 0, 0);
  S.knot.rotation.set(t * 0.5, t * 0.8, 0);
  return $.panel(t) + renderThree($, S.scene, S.camera);
}
```

Two ways to draw it, same program:

- **SVG (the default).** three.js runs in Volito's sandbox and every triangle is projected, lit with three.js's own
  light maths (physical units, Lambert / Blinn-Phong / GGX), Gouraud-shaded with gradients, sorted and drawn as SVG:
  no GPU, identical on every machine, live in `<volito-player>`. Flat floors and walls take soft shadows; pictures
  go on meshes with `threeImage($, name)`; `threeText` extrudes the brand's faces.
- **WebGL (`--three webgl`, or `gpu`).** The scene is handed to three.js's own `WebGLRenderer` in headless Chrome:
  shadow maps, per-pixel PBR, `environment: "room"` lighting, anti-aliasing, and film passes when you ask for them
  (`shadowType: "vsm"`, `post: { ao, dof, bloom }`: ambient occlusion, depth of field, bloom). `webgl` renders in software
  (SwiftShader: the same pixels every run), `gpu` on the graphics card. `volito doctor` says whether a Chrome is
  found (`VOLITO_CHROME`, a Puppeteer, Playwright or HyperFrames headless shell, or Chrome itself).

`threeToScreen($, camera, point)` gives where a 3D point lands, for labels drawn over the scene. `volito api`
documents all of it.

Maps use Natural Earth's countries (177, packed into 30 KB): `worldMap($, { center, zoom })` projects them
flat (Equal Earth), `worldGlobe(S, …)` puts them on a 3D globe, and `worldFind("UK")` finds one by name,
short name or ISO number. `volito api` documents both.

One country's regions come the same way: `regionMap($, "us" | "india" | "spain", { x, y, w, h })` fits the 50
states and DC (Albers USA), India's 28 states and 8 union territories (with the country's official boundaries) or
Spain's autonomous communities into a box; `m.path("Maharashtra")`, `m.center("TX")` and `m.project(lon, lat)`
draw them, label them and place cities on them, and `regionFind("india", "Orissa")` knows old names and codes.
`data/us-map`, `data/india-map` and `data/spain-map` are choropleths built on it, `us-bubbles`, `us-flows`,
`india-bubbles` and `india-flows` put cities and routes on it, and `us-hex-map` is the states as equal tiles.

## The registry

A graphic is often known by more than one name. The registry holds 460 of them — names of components, blocks and
example films — and each resolves to what does that job here, so the name itself finds it:

```sh
volito registry                 # the whole registry, grouped by kind
volito registry us-map-bubble   # one entry: what it is in Volito, and how
volito render hw-title --out title.mov
```

Each entry says how it is answered: a graphic written for it, a graphic Volito already had, one look of a graphic
(the props are filled in for you), a film transition, an example film in `examples/films/`, or something the motion
kit does for every graphic. Where a name suggests something Volito does another way — a look drawn in SVG rather
than run as a shader, a device that is drawn and not a 3D model, an effect that needs a matte from your editor —
the entry's note says so. The registry is `registry/names.json`; `registryMap()`, `registryEntry(name)` and
`registryTally()` read it from Node.

## Captions on the voice

The `captions` pack turns a transcript into captions: each word comes in when it is said, phrases break
where a reader would, and a sentence's last word stays with its line. Give Whisper JSON (or `[{w, s, e}]`)
with `--words`; add `text` to caption your own wording timed to the voice, or give `text` alone to pace it
evenly.

```bash
volito render captions/karaoke --words talk.json --aspect 9:16 --out captions.mov
volito render captions/pen-write --words talk.json --prop accents=launch,free --out signed.mov
volito render captions/tape-bars --words talk.json --style cobalt --prop palette=brand --out brand.mov
```

*Starred* words in `text`, or the words listed in `accents`, are key words; the lockup styles build each
phrase around its key word (the longest one when none is marked). Styles with colours of their own take
`palette: brand` to use the brand's accents instead. Over footage, render ProRes 4444 or WebM with alpha.

Captions are made for footage nobody has seen: key words take the brand's accent as it reads on video (a deep
blue is lifted, a near-black one gives way to the brand's other colour — `videoColors($)` in your own
programs), and bare words carry a tight shadow (`videoShadow($, size)`) so they hold on a bright sky as well as
a night shot.

### As the look of an editor's caption track

An editor that keeps captions as cues (each one edited, split and translated there) can draw the track with
any item marked `captionLook` — 62 of the 67. Pass the cues with the words, and the item shows one cue at a time,
on screen exactly while the cue is, never mixing words of two cues:

```js
import { buildProgram, findItem } from "volito";
const built = buildProgram(findItem("captions/karaoke"), {
  aspect: "9:16", duration: 30, props: { text: "" },
  words,                                   // [{ w, s, e }], the cue's edited words
  cues: [{ s: 0, e: 1.4 }, { s: 1.4, e: 2.9 }], // when each cue comes on and goes, clip seconds
});
```

A caption look keeps a speed budget, `CAPTION_FRAME_MS` (25 ms for a 1080 × 1920 frame on one core), because an
editor draws it on every frame of the track; `captionFrameCost(item, opts)` measures one.

## Sound design

Every render can carry sound, and Volito makes it the way it makes pictures: from code, from nothing. No
sample library, no files to find. `--sound` reads the graphic's own motion — every part's move leaves a
mark — and gives each its sound: a spring pops, a move across the frame whooshes (louder the further it
travels), letters tick, a typewriter types, a slam hits, a glitch zaps, a burst sparkles. `--bed Dm` lays
a pad under it in a key, and it steps back under every hit on its own.

```bash
volito render logo-sting --prop wordmark=VOLITO --sound --bed Dm --format mp4 --out sting.mp4
volito sound lower-third --prop name="Priya Sharma" --out priya.wav     # the track alone, with its cue list
```

A program designs its own sound beside its frames — `function sound($)` runs once with the same `$`
(`$.dur`, `$.beat`, `$.at(word)`, `$.data`), so cues land on the same beats the picture uses:

```js
function sound($) {
  return {
    cues: [
      { at: 0.2, kind: "riser", dur: 1.1 },
      { at: $.beat("in", 1.3), kind: "hit", level: 1.1 },
      { at: 1.5, kind: "shimmer", dur: 1.2, pan: 0.3 },
      { at: -0.6, kind: "ding", note: "A5", level: 0.6 },   // negative counts from the end
    ],
    bed: { key: "D", mode: "minor", from: 0.8, to: -0.4, level: 0.5 },
    auto: false,   // true adds the motion's own cues on top
  };
}
```

| Kind | |
| --- | --- |
| `whoosh` `swell` `riser` `fall` | air past, soft air rising, a climb into a moment, the fall after it |
| `hit` `stamp` `sub` `pop` | an impact, a heavy slam, a low drop, a bubble pop |
| `tick` `click` `type` `scratch` | one letter or step, a UI click, keys for a while, pencil on paper |
| `shimmer` `ding` `zap` | sparkle, a bell (`note: "A5"`), a glitch |
| `tone` `chord` | a note, the bed's chord — for a sting that resolves |

Each cue takes `at`, `dur`, `level` (0–2), `pitch` (semitones), `pan` (-1…1) and `seed`. The track is
stereo 48 kHz, limited, with a room; `--sound-out track.wav` writes it alone for an editor's timeline
beside a ProRes overlay. MP4 and HEVC carry AAC, ProRes carries PCM, WebM carries Opus; PNG and GIF carry
none. `volito api` prints the whole sound reference.

## CLI

```bash
volito list                                   # every item
volito info stat                              # what it is, every prop
volito styles                                 # the built-in brand styles
volito moves                                  # every move, ease, idle, hit and mood
volito sheet title-card --mood playful --seed 7   # a new choreography
volito sheet stat --prop value=72 --prop suffix=% --prop chart=ring   # frames across time, one PNG
volito still title-card --aspect 9:16 --t 1.5 --out frame.png
volito render banner --prop headline="Doors open at 9" --format webm --out banner.webm
volito check ./my-graphic.js                  # run it at every aspect, report problems (errors and layout)
volito search "a number that counts up"       # the closest graphics and moments, best first
volito moments --role hook                    # the Moments library (see *Moments*)
volito film stat-punch one-click cta-button --out film.json   # start a film (see *Films*)
volito render lower-third --motion-blur --from 0.2 --to 1.4    # a shutter; a stretch of the time
```

### Graphic specs

Any set of options can be saved as a spec: one JSON file for one graphic that every command takes in place
of an item. Keep it in your repo, review it, hand it to an agent; options on the command line win over it.

```bash
volito spec lower-third --prop name="Priya Sharma" --style premiere --aspect 9:16 --out priya.volito.json
volito validate priya.volito.json            # its props, parts, files and aspect against the item
volito render priya.volito.json --prop role="Founder"
volito schema                                # the JSON Schema (also at https://volito.dev/schema/graphic.v1.json)
```

```json
{
  "$schema": "https://volito.dev/schema/graphic.v1.json",
  "volito": 1,
  "item": "essentials/lower-third",
  "props": { "name": "Priya Sharma", "role": "Product designer" },
  "style": "./DESIGN.md",
  "aspect": "9:16",
  "motion": { "name": { "in": "typewriter" } },
  "mood": "elegant",
  "seed": 4,
  "sound": { "bed": "Dm" },
  "render": { "format": "mov", "out": "renders/priya.mov" }
}
```

Paths inside a spec (a DESIGN.md, a `program`, a transcript, image props) are relative to the spec file.
`program` points at your own `frame(t, $)` file, or `code` holds it inline. `volito bundle priya.volito.json`
packs the spec and those files into one `priya.volito` that every command takes, anywhere.

### Review before you render

```bash
volito review lower-third --prop name="Priya Sharma" --aspect 9:16
```

The check at each aspect, then what the frames show: when the graphic settles, how long it holds still and
when it leaves (with a warning when the entrance is slow or the hold too short for its words), how much of
an overlay sits under Reels', Shorts' and TikTok's interface at 9:16, and a contact sheet per aspect in
`volito-review/<item>/` with a `review.md`.

### The layout audit

`volito check` (and `review`, the MCP `motion_check`) also measures the frames themselves. It reads each
frame's SVG — transforms, clips, the real ink box of every line from the font files — at moments where the
picture holds still, and reports what a viewer would see:

| Finding | |
| --- | --- |
| `text_off_centre` | a label sitting high or low in its pill, button or box (measured on the capitals, not the em box) |
| `text_off_line` | an icon or dot not level with the text beside it |
| `uneven_padding` | more room on one side of a label than the other |
| `text_past_edge` · `text_clipped` · `text_off_frame` | text running past its card, cut by its clip, or off the canvas |
| `text_overlap` · `text_covered` | text drawn over text; letters hidden under a shape drawn after them |
| `low_contrast` | text that does not stand out from what is really behind it (WCAG ratio, measured on pixels) |
| `bare_on_video` | an overlay's words set straight on the footage in a colour a bright or a dark frame would swallow |
| `text_small` | text under the size a phone screen can read |

Warnings are what a viewer would notice; notes are worth a look. `--strict-layout` turns warnings into errors
(for CI), `--no-layout` skips the audit, and an item that breaks a rule on purpose (a ticker running under
its label) says so in its `item.json`: `"audit": { "allow": ["text_covered"] }`. In a program, centre by
measurement and the audit has nothing to say: `midY($, font, cy)`, `stackY($, fonts, gap, cy)`,
`textMid($, str, { cy })`, `readable($, color, ground)`, and for words over video `videoColors($)`.

| Option | |
| --- | --- |
| `--prop name=value` | a prop (repeat). Lists: `"a; b; c"`. Chart rows: `"Label: 42; Other: 17"` |
| `--props <json or file>` | every prop at once |
| `--image name=path` | a picture for an image prop (a file or URL) |
| `--style <name or DESIGN.md>` | a built-in style or your brand's `DESIGN.md` |
| `--accent --accent2 --ink --paper #hex` · `--mode dark\|light` · `--display --text Font:900` | overrides on the style |
| `--aspect 16:9\|9:16\|1:1\|4:5\|WxH` · `--duration s` · `--fps n` · `--width px` | the frame |
| `--bg #hex\|transparent` | a ground under the graphic |
| `--words transcript.json` · `--offset s` | land text on a voice (`[{w, s, e}]` or Whisper JSON) |
| `--motion part.setting=value` | how a part moves (repeat; `*` for every part) — see *Motion without limits* |
| `--mood m` · `--seed n` · `--speed x` | a choreography, a new take per seed, faster or slower |
| `--beat in=0.4 --beat out=-0.6` | move the entrance and exit (negative counts from the end) |
| `--sound` · `--bed Dm` · `--sound-level x` · `--sound-out file.wav` | a sound track synthesised by Volito (see *Sound design*), a pad in a key, its level, the track alone |
| `--packs <dir>` | more packs (also `VOLITO_PACKS`) |
| `--motion-blur` · `--shutter deg` · `--blur-samples n` | a camera's shutter: movers streak, still frames stay sharp |
| `--from s` · `--to s` | render a stretch of the time |
| `--strict-layout` · `--no-layout` | `check`: layout warnings as errors, or no layout audit |
| `--format mov\|webm\|mp4\|hevc\|gif\|png` | for `render`; `png`/`svg` for `still` |

| Format | |
| --- | --- |
| `mov` | ProRes 4444 with alpha — the default; for every desktop editor |
| `hevc` | HEVC with alpha in .mov — small files for Final Cut, iMovie, Safari (macOS) |
| `webm` | VP9 with alpha — for the web and CapCut |
| `mp4` | H.264, no alpha — drawn on `--bg` (black) |
| `gif` | animated GIF, 1-bit transparency |
| `png` | a folder of PNG frames with alpha |

## AI agents (MCP)

<img src=".github/assets/agents.jpg" alt="An agent adds the Volito MCP server, then calls motion_list, motion_preview, motion_check and motion_render to make a lower third in 16:9 and 9:16" width="100%">

```bash
npx volito init          # adds the server for Claude Code, Cursor and VS Code, and the skill
npx volito doctor        # what is ready: Node, FFmpeg formats, fonts, each agent's setup
```

Or by hand: `claude mcp add volito -- npx -y volito mcp`, `codex mcp add volito -- npx -y volito mcp`, and for
Cursor, Windsurf and other MCP clients:

```json
{ "mcpServers": { "volito": { "command": "npx", "args": ["-y", "volito", "mcp"] } } }
```

| Tool | |
| --- | --- |
| `motion_list` | find graphics by words or category |
| `motion_info` | an item's props (and its source with `code: true`) |
| `motion_styles` | the brand styles |
| `motion_preview` | a contact sheet as an image — the agent sees how it moves and whether text fits |
| `motion_still` | one frame as an image |
| `motion_check` | errors and warnings at every aspect |
| `motion_render` | render to a file and return its path (`sound: true` muxes a synthesised track, `bed: "Dm"` a pad) |
| `motion_sound` | the graphic's sound alone as a .wav, with its cue list |
| `motion_moves` | every move, ease, idle, hit and mood the `motion` settings take |
| `motion_validate` | check a Graphic spec (inline or a file) against its item before rendering |
| `motion_review` | timing, 9:16 platform safe zones and a contact sheet per aspect, measured before rendering |
| `motion_search` | the closest graphics and moments to a description, best first |
| `motion_moments` | the Moments library by role, mechanic, slot or words — each with why it works |
| `motion_moment` | one moment's spec: its slots, timeline and measured timing (a contact sheet with `sheet: true`) |
| `motion_film` | a film of several graphics: validate, timeline, preview (a sheet as an image), still, check, render |
| `motion_api` | the program API and the motion kit, for writing new graphics |

The preview, still, check, review, render and sound tools take an `item`, your own `code` or a `spec` file, plus `motion`, `mood`, `seed` and `speed`. A ready-made agent skill is in `skills/volito/SKILL.md` — `npx volito init` installs it for Claude Code, `npx skills add monarcpro/volito` for other agents, or copy it
to `~/.claude/skills/volito/` for Claude Code.

## Node API

```js
import { findItem, renderVideo, renderStill, renderSheet, checkItem } from "volito";

const item = findItem("essentials/lower-third");
const result = await renderVideo(item, {
  props: { name: "Priya Sharma", role: "Product designer" },
  style: "premiere",              // or the text of a DESIGN.md, or { colors, fonts, … }
  colors: { accent: "#00A86B" },  // overrides
  aspect: "9:16",
  out: "priya.mov",
});
console.log(result.file, result.frames, result.warnings);
```

## SDK

[`@monarcpro/volito-sdk`](packages/sdk) edits a film or a Graphic spec the way an editor, an agent or a template product
needs to: scenes named by id, every change undoable and sent as JSON Patch, saved as you go, checked against the
library, and shown live in a `<volito-player>`. It runs in browsers, Workers and Node, and never renders.

```js
import { editFilm, loadLibrary, playerPreview } from "@monarcpro/volito-sdk";

const film = editFilm(json, { library: await loadLibrary(), preview: playerPreview(player) });
film.setProps("hook", { question: "Still keyframing by hand?" });
film.addScene({ item: "essentials/end-card" }, { after: "title" });
film.undo();
film.on("patch", ({ patches }) => sync(patches));
```

## Browser

```js
import { loadRegistry, findItem, createPlayer } from "volito/browser";

const registry = await loadRegistry();       // the packs, from jsDelivr (or pass your own base URL)
const player = await createPlayer(canvas, findItem(registry, "headline"), {
  props: { text: "Stop editing. *Start directing.*" },
  style: "neon",
  aspect: "16:9",
});
player.play();   // also: pause(), seek(t), update({ props }), destroy()
```

The player runs each program in a sandboxed Web Worker and draws through the same SVG path as the
renderer, so what plays on the page is what renders. Fonts load from `base` (the package's own
`fonts/` on jsDelivr by default); serve the package's `fonts/` and `dist/registry.json` to stay offline.

### `<volito-player>`

The same player as an HTML element, with controls and aspect tabs. One script, no build step:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/volito/dist/player.js"></script>

<volito-player item="essentials/lower-third"
  props='{"name":"Ada Lovelace","role":"First programmer"}'
  brand="cobalt" aspects="all" controls autoplay loop></volito-player>
```

Or `import "volito/player"` in a bundled app. Each tab lays the item out again for that aspect, not a
crop. It loads when it nears the screen, pauses off screen and in a hidden tab, and does not autoplay
for readers who prefer reduced motion.

| Attribute | What it does |
| --- | --- |
| `item` | `pack/id` or an id (or set the `program` property to your own `frame(t, $)` code, or `spec` to a Graphic spec) |
| `film` | a film's URL: its scenes play on one timeline with their transitions (or set the `film` property to the film itself) |
| `props` | the item's props as JSON |
| `brand` | a built-in style; the `brand` property also takes DESIGN.md text. `accent`, `accent2`, `ink`, `paper`, `mode` override colours |
| `aspect` · `aspects` | the aspect shown (`16:9`, `9:16`, `1:1`, `4:5`, `WIDTHxHEIGHT`) · the tabs to offer (`all` or a list) |
| `duration` `speed` `mood` `seed` `motion` `beats` | as on the CLI; `motion` takes `part.setting=value` separated by `;` |
| `controls` `autoplay` `loop` | play/pause, a scrubber and the time; start when shown; play again at the end |
| `playback-rate` · `range-start` `range-end` | play faster or slower · play only `[start, end)` seconds |
| `poster` · `posters` | an image until the first frame · per-aspect images as JSON |
| `ground` | behind a transparent graphic: `footage` (default), `checker`, `none` or a colour |
| `background` | a colour drawn into the frame itself |
| `base` · `loading` · `resolution` | where `fonts/` and `dist/registry.json` live · `eager` to load at once · the canvas's longest side (1920) |

Properties and methods: `play()`, `pause()`, `seek(t)`, `load()`, `currentTime`, `duration`, `paused`,
`ended`, `ready`, `playbackRate`, `props`, `brand`, `aspect`, `spec`, `film`, `options` (anything else a build
takes: `words`, `media`, `beats`), `program`, `warnings` and `player` (the `MotionPlayer` or `FilmPlayer`
underneath). Events,
none of which bubble: `ready`, `play`, `pause`, `ended`, `timeupdate` (about ten a second),
`durationchange`, `aspectchange`, `warnings` and `error`. Style it with CSS custom properties
(`--volito-accent`, `--volito-stage`, `--volito-max-height`, …) or `::part()`; Space, ←/→ (a frame,
Shift for a second), Home and End work when it has focus. `examples/player.html` shows each of these.


#### Films

A film plays in the page with its transitions, each scene in its own worker, composed by the same code the
renderer uses (a frame matches `volito still` at that time). Set `film` again and only the scenes that changed
restart, so it doubles as an editor's live preview. Films play silent here; a render carries the sound.

```html
<volito-player film="launch.film.json" controls></volito-player>
<script type="module">
  const player = document.querySelector("volito-player");
  const film = structuredClone(player.film);
  film.scenes[1].props.title = "Edited live";
  player.film = film;
</script>
```

`createFilmPlayer(canvas, film, { base })` in `volito/browser` does the same without the element.
`examples/film.html` plays `examples/launch.film.json` and a Graphic spec.

#### Interactive states

A graphic can be a live UI element: its timeline cut into named states that page events and your code
switch between. Every item in the `ui` pack declares its own, so this works with no setup:

```html
<volito-player item="ui/button" aspect="1000x500" ground="none" props='{"label":"Get started"}'></volito-player>
<script type="module">
  const button = document.querySelector("volito-player");
  button.addEventListener("statechange", (e) => console.log(e.detail.to)); // enter → idle → hover → press → loading
  await fetch("/api/signup", { method: "POST" });
  button.state = "done";                                                  // lands on the check
</script>
```

Any graphic can have states: `states='{"idle":{"from":"idle","to":"hover","play":"loop"},…}'` (times are seconds or
beat names; `play` is `once`, `loop` or `hold`; `next` hands a finished `once` on), and
`on="pointerenter(idle): hover; pointerleave(hover): idle; click: press"` maps page events to them.

## Brand styles

37 built in; a graphic with no style of its own or its pack's draws in `premiere`. MONARC PRO's: `cream`,
`mono`, `neon`, `pop`, `studio`, and the explainer art styles `whiteboard`, `sketch`, `pastel`, `pixel`,
`collage`, `diorama`, `clay`, `storybook` (`ember`, the editor's old default, still resolves by name but is no
longer offered). Volito's film styles `premiere` (dark: near-black ground, electric blue, a lime second accent,
an italic serif for accent words) and `matinee` (its light twin). And Volito's own, each with an animated
pattern for a ground:

| Style | Look | Pattern |
| --- | --- | --- |
| `cobalt` | cobalt colour field, cream type, acid lime | `bauhaus` |
| `tomato` | tomato-red poster, black slabs | `halftone` |
| `acid` | acid-yellow sheet, indigo serif | `dither` |
| `candy` | neo-brutal: outlines, hard shadows, pink and yellow | `dots` |
| `riso` | risograph pink and blue on paper | `halftone` |
| `aurora` | night with drifting violet and cyan light, glass | `mesh` |
| `sunset` | plum ground, coral and gold blooms | `mesh` |
| `lime` | ink ground, electric lime | `plus` |
| `sport` | black, volt and blaze, condensed caps | `stripes` |
| `retro` | seventies cream, orange and mustard, fat serif | `waves` |
| `diner` | cream, cherry and teal, script headline | `checker` |
| `blueprint` | graph paper, cobalt ink, serif | `graph` |
| `forest` | deep green field, peony pink, soft serif | `rings` |
| `luxe` | black and champagne gold, deco | `sunburst` |
| `capsule` | outlined pills, coral and lime | `pills` |
| `memphis` | warm white, hot pink and sky, confetti | `confetti` |
| `swiss` | off-white, black, signal red, heavy Inter | `tiles` |
| `terminal` | phosphor green monospace | `dither` |
| `vapor` | synthwave magenta and cyan | `waves` |
| `scifi` | HUD cyan, geometric display | `plus` |
| `mint` | mint sheet, coral pop | `dots` |
| `editorial` | magazine black and red, didone | `hatch` |

`volito styles` lists them all. Or pass a `DESIGN.md`:

```markdown
---
name: acme
mode: light
colors:
  accent: "#00A86B"
  accent2: "#FFD23F"
  ink: "#101418"
  paper: "#FAFAF7"
fonts:
  display: "Poppins:800"
  text: "Inter:600"
motion: bouncy
surface: glass
---
# Acme
Friendly, confident, never shouty.
```

Faces available: Inter, Space Grotesk, Space Mono, Poppins, Playfair Display, Montserrat, Anton, Outfit,
Gabarito, Caveat, Press Start 2P, Permanent Marker, Patrick Hand, Fredoka, IM Fell English, Bebas Neue,
DM Serif Display, Archivo Black, Syne, Unbounded, Righteous, Orbitron, Pacifico, Fraunces and Bricolage Grotesque.

### Patterns

A style's `texture` can name any of sixteen animated patterns, and every ground the items draw picks it
up: `dots`, `plus`, `graph`, `hatch`, `stripes`, `checker`, `halftone`, `dither`, `waves`, `rings`, `mesh`,
`confetti`, `bauhaus`, `tiles`, `pills`, `sunburst` (the editor's `grid`, `glow`, `grain`, `paper`, `board`,
`parchment`, `pixel` and `studio` still work). Programs can draw one anywhere:

```js
s += $.pattern(t, "halftone", { box: { x: 0, y: 0, w: W, h: H }, a: 1.2, scale: 1, speed: 0.5 });
```

Options: `box`, `color`, `color2`, `a` (strength), `scale`, `speed`, `angle`, `at` ([x, y] for rings,
halftone, sunburst), `count`, `seed`, `r`. They are pure functions of time like everything else — no GPU.

## Write your own

```bash
volito new promo-card        # item.json + frame.js from a template
volito sheet ./motion/promo-card
volito api                   # the whole $ runtime
volito guide                 # how items and packs are laid out
```

```js
function frame(t, $) {
  const p = $.data, k = $.k;                       // props, and the canvas scale (1 at 1080 px)
  const tin = $.beat("in", 0.2);
  return $.g($.enter(t, tin, { dy: 60 * k, ox: $.W / 2, oy: $.H / 2 }),
    $.card($.W / 2 - 320 * k, $.H / 2 - 110 * k, 640 * k, 220 * k),
    $.text($.case(p.title ?? "Hello"), { ...$.font("display"), size: 80 * k, x: $.W / 2, y: $.H / 2 - 44 * k, anchor: "middle" }));
}
```

A program is a pure function of `t`: no `Date`, `Math.random` (use `$.hash`), timers, network or DOM.
Size by `$.k`, colour from `$.c`, faces from `$.font(role)`, and a brand's `DESIGN.md` re-skins it.
A pack is a folder with `pack.json`, a `shared.js` of helpers and one folder per item; load it with
`--packs <dir>`.

## How it renders

Node runs each program in a fresh `vm` context holding the same worker source MONARC PRO uses.
Only strings and numbers cross into it, and eval, `Function`, `require`, `process` and the network are
out of reach. Text is measured with fontkit against the bundled faces; frames are rasterised by
[resvg](https://github.com/RazrFalcon/resvg); text beyond a face's Latin cut is shaped by fontkit and
drawn as outlines, and dash patterns written against `pathLength` (which resvg ignores) are scaled to
each shape's real length first. Frames that don't change are drawn once. The motion kit, the 3D kit and
the map data ship as libraries that are added to a program when it is built: items stay small, and the
60 000-character limit applies only to what an item's author (or an agent) wrote.

`vm` keeps mistakes contained, but it is not a security boundary. Run packs you trust, as you would
any npm package.

## Development

```bash
pnpm install          # Node 22.18 or newer for development (the package itself runs on Node 20.10+)
pnpm build            # fonts/ from Fontsource, then dist/
pnpm test
node dist/cli.js sheet lower-third --mood playful --seed 7 --out sheet.png
```

`node scripts/audit.mjs [packs] [aspects] [style]` runs the layout audit over the library (it must print no
warning), `node scripts/overview.mjs [packs] [aspect] [style] [--ground dark|bright|both]` draws one sheet per
pack with every item on it (overlays and captions on stand-in footage),
`node scripts/review.mjs <aspect> <style|own> [items | pack:<id>] [times]` writes contact sheets to `out/`,
`node scripts/styles.mjs [styles] [items]` one row per style, `node scripts/strip.mjs <items> <aspect> <style>
<times> '<props JSON>'` the same props across several items,
`node scripts/variants.mjs <item>` one item under many seeds, `node scripts/demo-grid.mjs <item>` a 3×3
video of nine choreographies, and `node scripts/packs-image.mjs` redraws this page's packs image from the library.

The engine in `src/engine/` (the runtime every program draws with, its sandbox and the brand styles) is the
same code MONARC PRO uses, copied from MONARC PRO's core so this repo stands alone; `src/engine/SOURCE.json`
names the commit. With a MONARC PRO checkout (`../monarc`) next to this one, `pnpm sync-engine` brings it up to date and
`node scripts/sync-engine.mjs --check` reports drift. Packs, the motion kit (`src/kit.ts`), the extra
faces (`src/fonts-extra.ts`), styles (`src/styles-extra.ts`) and patterns (`src/patterns.ts`) live here;
`src/engine.ts` splices the faces and patterns into the runtime without editing the copy.

## Licence

- The engine: [MIT](LICENSE).
- The MONARC packs: the [MONARC Packs License](PACKS-LICENSE.md). Use them in any video, personal or
  commercial, with no attribution required. Don't resell them as templates.
- Map data in `libs/`: countries from Natural Earth (public domain); United States boundaries from the U.S. Census
  Bureau (public domain) by way of us-atlas (ISC); Spain's autonomous communities © Instituto Geográfico Nacional
  (CC BY 4.0) by way of es-atlas (MIT); India's states and union territories © DataMeet India community
  (CC BY 2.5 IN) by way of geoBoundaries. The Spain and India maps print their credit beside the source line: keep it.
- Third-party notices are in `NOTICE.md`.
- The fonts: each family's SIL Open Font License, in `fonts/licenses/` of the installed package
  (`pnpm build` writes that folder in a checkout).

## Contributing

Issues and pull requests are welcome: [CONTRIBUTING.md](CONTRIBUTING.md) covers the setup, the tests and
how items and packs are written, and [volito.dev/docs/contributing](https://volito.dev/docs/contributing) walks
through it. Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md). Report security problems
privately, as [SECURITY.md](SECURITY.md) says.

Made by [MONARC STUDIOS](https://monarcpro.app), the team behind [MONARC PRO](https://monarcpro.app).
