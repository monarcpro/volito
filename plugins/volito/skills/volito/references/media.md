# Footage, pictures and sound

When the person gives you footage, a photo, a screenshot, a logo, music or a voice, the graphic draws it by
name. A frame is still a pure function of `t`: footage is decoded frame-exact for the frame asked for, so a
still, a sheet, a check and a render all show the same picture, and the render mixes every sound the frames ask
for. `volito api` prints the whole reference.

## Measure it first

```bash
volito probe talk.mp4      # footage · 1920×1080 · 12.40 s · 29.97 fps · sound (stereo)
```

Lay the graphic out from the media's size and time it to its length. `--duration talk` (a media name) makes the
graphic exactly as long as that footage or audio. Inside a program, `$.mediaInfo("talk")` gives `{ kind, width,
height, duration, fps, audio, alpha }`, or null when nothing of that name was given.

## Give it by name

| Where | How |
|---|---|
| CLI | `--media talk=talk.mp4 --media logo=logo.svg` (repeat), `--audio music.mp3` for a soundtrack |
| Graphic spec | `"media": { "talk": "talk.mp4" }`, `"audio": [{ "src": "music.mp3", "volume": 0.5 }]`, `"duration": "talk"` |
| MCP tools | `media: { "talk": "/abs/path/talk.mp4" }`, `audio`, `mute` on preview, still, check, review and render |
| Node | `renderVideo(item, { media, audio, durationFrom: "talk" })` |
| Browser | `createPlayer(canvas, code, { media, audio })`; `<volito-player>` takes them in its `spec` |

Files (relative to the spec, or to where you run the CLI), URLs or `data:` URLs; up to 64 pieces. Pictures:
PNG, JPEG, WebP, GIF, SVG. Footage: MP4, MOV, WebM (ProRes 4444 and WebM keep their alpha). Audio: WAV, MP3,
AAC, M4A, FLAC, OGG, Opus. Colour LUTs: `.cube`.

## Draw it

```js
$.video("talk", x, y, w, h, { fit: "cover", focus: [0.5, 0.35], grade: "film" })   // footage at this frame, and its sound
$.image("shot", x, y, w, h, { fit: "contain", r: 24 })                              // a picture in a box
$.audio("music", { volume: 0.5, fadeOut: 2, until: $.dur })                         // sound alone: returns ""
$.layer({ grade: "noir", fx: ["grain"] }, markup)                                   // a grade or effects over any markup
D.video("demo", box, o) · D.image("screen", box, o) · D.audio("vo", o)              // in a scene, on the scene's clock
```

Placing: `fit` (`cover` crops to fill, `contain` shows all of it, `fill` stretches), `focus: [x, y]` (what stays
in view when cropped: a face at `[0.5, 0.3]`), `zoom` (in from the focus; animate it for a slow push-in), `flip`,
`r` (rounded corners), `op`, `blend` (`multiply`, `screen`, `overlay` …), `quality: 2` for a close zoom.

## Time

| Option | |
|---|---|
| `from: 2` | starts playing 2 s into the graphic. Before then a video shows its first frame, silent: draw it from when it should be seen |
| `start: 1.5` · `end: 6` | where it starts and stops in the source. After `end` a video holds the frame before 6 s |
| `loop: true` | goes round from `start` to `end`, seamlessly in the sound |
| `rate: 2` | twice as fast (0.0625–16); the sound keeps its pitch |
| `reverse: true` | plays backwards |
| `until: 8` | stops at 8 s on the clock |
| `time: 3.2` | the source's frame at 3.2 s outright: a freeze frame, or a remap of your own (`time: 1 + t * 0.25`); silent |

Inside `D.scenes` every time is on the scene's clock, and footage keeps moving through a transition.

## Sound

`volume` (0–4, or a function of the seconds played: `(s) => Math.min(1, s / 2)`), `fadeIn`, `fadeOut` (seconds
before its end or its `until`), `pitch` (semitones), `muted: true`. Footage plays its own sound unless muted.
The same footage drawn twice with the same timing (under and over a title) is heard once.

Soundtracks run under the whole graphic: `--audio music.mp3` with `--audio-volume 0.4`, `--audio-fade 2`,
`--audio-start 10` (from 10 s into the track), `--audio-loop`, or JSON (`--audio '{"src":"music.mp3","volume":0.4,"fadeOut":2}'`). The render
mixes everything sample-exact, with a limiter only when the sum would clip. MOV carries PCM, MP4 and HEVC carry
AAC, WebM carries Opus; GIF and PNG frames carry no sound. `--audio-out mix.wav` also writes the mix alone (an
editor's audio lane beside a ProRes overlay); `--mute` renders silent.

Keep music under a voice: a voice at 1, music at 0.25–0.4, a fade in and out of a second or two.

## Colour

`grade: "film"`, or `{ preset: "film", exposure: 0.2, amount: 0.7 }`: one filter, applied as the frame is drawn.

| Preset | Looks like |
|---|---|
| `teal-orange` | the blockbuster look: teal shadows, warm skin, more contrast |
| `warm` · `cool` | golden light · blue hour |
| `film` · `vintage` | a print film (gentle S-curve, lifted blacks) · an old print (faded, warm, sepia-washed) |
| `noir` · `mono` · `sepia` | hard black and white · black and white as it was lit · brown-toned |
| `bleach` · `vivid` · `matte` | desaturated and metallic · punchy, skin kept natural · flat and soft |
| `night` · `sunset` · `neon` | day for night · late warm sun · magenta and cyan |
| `brand` | a duotone in the brand's own colours |

Adjust on top: `exposure` (stops), `temperature` and `tint` (−1…1), `contrast`, `saturation`, `vibrance`,
`hue` (degrees), `shadows`, `highlights`, `blacks`, `whites`, `fade`, `levels: { in, gamma, out }`,
`curves: { master: [[0, 0], [0.25, 0.2], [0.75, 0.82], [1, 1]] }`, `lift` / `gamma` / `gain: [r, g, b]`,
`mixer`, `duotone: [dark, light]`, `keep: "red"` (every colour grey but those within `range` degrees of that
hue; 30 by default). `amount: 0.6` takes the grade partway: the usual fix when a look is too much.

A LUT from a colourist or a camera: `--media look=warm.cube`, then `lut: "look"` (`lutMix: 0.7` for some of it).

One piece, one grade: put the look in a const and pass it to every clip, so cuts between clips do not jump.

## Effects

`fx: "grain"` or a list applied in order: `fx: ["blur(6)", "vignette", { type: "bloom", amount: 0.8 }]`.

| Effect | |
|---|---|
| `blur` · `sharpen` | Gaussian blur (px) · an unsharp mask |
| `bloom` (`glow`) | highlights glow |
| `grain` (`noise`) | film grain that moves every frame |
| `rgbSplit` (`chroma`) | colour fringes, offset px |
| `glitch` | displaced bands and split colour, changing every few frames |
| `halftone` · `dither` · `posterize` | printed dots · 1-bit ordered dither · fewer colour levels |
| `pixelate` | blocks (pictures only) |
| `vignette` · `scanlines` · `wash` | dark edges · CRT lines · a colour laid over it |

Effects take a picture, footage or `$.layer` over any markup. Grain at 0.2–0.35 and a vignette at 0.3–0.5 are
finishing touches; glitch, halftone and pixelate are statements: use them for a moment, not a whole piece.

## Cutting out

| Option | |
|---|---|
| `cutout: true` | the subject lifted off its background (Apple Vision, macOS 14+: people, animals, things; `VOLITO_CUTOUT=person` for people only). `cutout: "background"` keeps everything but the subject. `feather` (px) softens the edge, `choke` pulls it in |
| `key: "green"` | a green or blue screen (or `"#2bd14a"`) keyed out: `{ color, threshold, softness, spill }` |
| `matte: "name"` | another picture or footage says what shows: its light (white shows), or its alpha when it has one. `{ src, invert, choke, feather }` |

Text behind the speaker is the footage, then the words, then the same footage cut out over them:

```js
const look = { grade: "teal-orange", focus: [0.5, 0.35] };
return $.video("talk", 0, 0, $.W, $.H, look)
  + $.text("BUILD", { x: $.W / 2, y: $.H * 0.3, size: 360, weight: 900, anchor: "middle", fill: $.c.accent })
  + $.video("talk", 0, 0, $.W, $.H, { ...look, cutout: true, muted: true });
```

The subject is found as the render draws, on a Mac. Off a Mac, or in the browser player, make the matte once
on a Mac and give it as media: `volito cutout talk.mp4 --matte --out talk-matte.mp4`, then
`--media talkm=talk-matte.mp4` and `matte: "talkm"`. `volito cutout talk.mp4` alone writes the subject as
ProRes 4444 with alpha (its sound kept) for an editor; `--key green` keys a screen on any machine.

## Look at it

A grade or a cutout is judged by eye. Render a still where it matters and open it:

```bash
volito still piece.js --media talk=talk.mp4 --t 3.2 --out f.png
```

Look at skin after a grade (orange or grey skin means too much), the edge of a cutout around hair and hands,
and words over moving footage: they need a plate, a shadow or `videoColors($)`. `volito check` with the same
`--media` audits frames with the footage drawn in, so `low_contrast` is measured on the footage itself.

## In the browser

`volito/browser` and `<volito-player>` play the same program with the same media: pictures and paused footage
are the frame a render draws, playing footage runs with the player's clock, and the sound plays live (`muted`,
`volume`). Media from another site needs CORS. A page cannot find the subject (`cutout: true` shows what is under
it: give a matte), and sound played backwards or pitched plays silent or at its own pitch.
