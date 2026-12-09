---
name: volito
description: Write motion graphics as code with Volito (npx volito), by MONARC STUDIOS, and render them to video — a product or launch video, an ad, an explainer, a title sequence, any animated scene, written scene by scene in the creator's brand with a camera, a lit stage, measured type and the product's own screen; and the standard overlays a video needs (lower thirds, captions, titles, stats, charts, maps, calls to action, transitions) from its packs. Draws the creator's own footage, pictures and audio in the graphic: trimmed, timed, colour-graded (looks, curves, LUTs), with effects, the subject cut out from its background or a green screen keyed. Renders ProRes 4444 / HEVC with alpha, WebM, MP4, GIF or PNG frames, with sound. Use when someone asks for a video or an animation made with code, a product or launch video, an animated overlay or title for their footage, text behind a speaker, a graded or cut-out clip in code, animated text, or a render of one.
---

# Volito

Motion graphics as code. A graphic is a `frame(t, $)` program that draws one SVG frame for any time `t`;
Volito runs it, checks it and renders it to video with alpha and sound. **You write the graphic.** The packs
hold the standard overlays every video needs, ready to fill; everything that is about a subject is written.

Everything below runs through the CLI (`npx -y volito …`, or just `volito …` once installed). If the
`volito` MCP server is connected, its tools do the same: `motion_api`, `motion_lint`, `motion_preview`,
`motion_check`, `motion_review`, `motion_render`, `motion_probe`, `motion_cutout`, `motion_list`,
`motion_search`, `motion_info`, `motion_moves` — the drawing tools take your own `code`, an `item` or a `spec`, and `media`,
`audio` and `mute`.

## Which job is this?

| The request | What you do |
|---|---|
| A piece **about a subject**: a product or launch video, an ad, an explainer, a title sequence, a scene that shows their thing | **Write it** (next section). Never assemble it from library graphics |
| A **standard overlay** for footage they already have: a name plate, captions on a voice, a chart of their numbers, a subscribe button, a wipe between two clips | **The packs** (*Overlays from the packs*, below) |

No library graphic knows the subject. A video made of ready-made graphics with new words dropped into them
looks like every other video made that way, whatever the product. So for the first kind of job the library is
not where you start: you read the subject, write a storyboard, and write the scenes.

## Read these when the task needs them

The references in `references/` are the craft behind the commands. Load only what the task needs:

| When | Read |
|---|---|
| Writing a piece: the storyboard, staging, the director's kit, scenes and transitions | `references/directing.md` |
| Text that has to fit, every aspect, safe zones, contrast on footage, what the layout audit reports | `references/type-and-layout.md` |
| Changing how parts move, timing, moods and seeds | `references/motion-craft.md` |
| Using or writing someone's brand (DESIGN.md, from a website) | `references/brand.md` |
| Landing on spoken words, beats, placing graphics in an edit | `references/voice-and-timing.md` |
| Before handing over any render | `references/self-review.md` |
| "Make it look like this" with a screenshot or clip | `references/matching-a-reference.md` |
| Real 3D with the three.js API (any geometry, materials, lights, a camera move) | `references/three.md` |
| Choosing a pack item, style or mood for someone | `references/art-direction.md` |
| A reusable item with props, for a pack of your own | `references/writing-items.md` |
| Their footage, photos, screenshots, music or voice in the graphic: placing, timing, sound, grading, effects, cutting out | `references/media.md` |
| Picking formats, alpha, sound, batches from data | `references/delivery.md` |

## Write it

1. **Read the subject first.** Its real screen, its real words, its real numbers: read its site or its repo,
   ask for screenshots (`--media screen=shot.png`, drawn with `D.image("screen", box)`). The site's headline is
   usually the piece's last line; its hero example is usually the demo. Never invent a number, a customer, a
   quote or a logo.
2. **Write the storyboard before any code**, one line a scene: what is on screen, where it sits, what moves,
   how it hands over to the next. Show it to the person when the piece is long.
3. **Write one program.** Each scene is a function of its own time; the director's kit puts them in order.
   `volito api` prints everything a program can call.
4. **Lint, check, then look.** `volito lint piece.js` reads it in milliseconds and names each mistake with its
   line and fix (`Math.random`, a misspelt move or helper, a media name the spec does not give): fix every
   error first. `volito check piece.js` audits every scene and says how the piece is staged;
   `volito sheet piece.js --out sheet.png` shows every scene and every transition — **open it and look**.
   Fix, and look again.
5. **Render.** `volito render piece.js --out piece.mp4` (with their music: `--audio music.mp3`).

```js
// piece.js — one program, three scenes. Its length is its scenes' together: nobody passes --duration.
function frame(t, $) {
  const D = direct($, t);
  return D.scenes([
    { id: "hook", dur: 4.5, draw: hook },
    { id: "ask", dur: 9, draw: ask, in: "zoom" },                       // how it comes in: 38 transitions, or your own
    { id: "close", dur: 5, draw: close, in: { kind: "through", dur: 0.8 } },
  ]);
}

// A scene is a frame function like any other: t starts at 0, $.dur is the scene's length.
function ask(t, $) {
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

What makes it look made for its subject (`references/directing.md` has the whole kit and worked patterns —
read it before a piece of more than one scene):

- **Stage every scene differently.** Words left and the subject right, a close-up, a screen that fills the
  frame, a wall the camera travels along. Something in every frame is big. Scenes that are each a block in the
  middle of the frame are a slideshow, and the check says so.
- **One scene, several beats, one camera.** A demo is one shot the camera moves through — the request typed,
  the press, the result — not three cuts.
- **Draw their product, not a product.** Its layout, its words, its colours (a `DESIGN.md` from their site:
  `references/brand.md`). Put what several scenes share — the app's window — in one function and call it.
- **Motion says something.** A thing moves because it arrives, changes or leaves; nothing loops for decoration.
- **Any motion at all is yours to write.** `D.tween` keys any value on any ease, `D.pose` moves any markup,
  `D.camera` frames any box, raw SVG goes anywhere. The named moves (`volito moves`) are a vocabulary, not a
  limit.
- The packs can still help a written piece in two ways: as **source to read** (`volito info <item> --code`
  shows how a chart, a globe or a terminal is drawn), and for the rare thing that is its own craft and not about
  the subject (captions on a voice-over). A scene that shows the subject is never a pack item.

A single graphic is the same thing, shorter: one `frame(t, $)`, no `D.scenes`, `--duration 4`. Without the
kit, draw elements through the motion kit (`const M = motion($, t); M.part("card", { at, in: "pop", box },
markup)`, `M.text(...)`) and they take every move, mood and seed. Place text by measurement, never by eye:
`midY($, font, cy)` centres a line's capitals on a line, `stackY($, [fontA, fontB], gap, cy)` a name over a
role, `readable($, color, ground)` keeps an accent legible, and words over video take `videoColors($)` and a
plate, outline or shadow. `volito api` lists the runtime (timing, springs, text, cards, charts, icons, brand
colours and faces) and the libraries: the director's kit, layout helpers, `scene3d` for real 3D, three.js
itself (`THREE` + `renderThree`, see `references/three.md`) and `worldMap` / `worldGlobe` for maps.

Rules that keep a program renderable: a pure function of `t` (no `Date`, `Math.random`, timers, network,
DOM); size everything by `$.k`; colours from `$.c` (bg, fg, accent, accent2, surface, mute) and faces from
`$.font(role)` so a DESIGN.md re-skins it; escape text you put in raw markup with `$.esc()`.

## Overlays from the packs

For the standard graphics that sit on someone's footage, an item takes props (the words), a brand style and an
aspect, and renders with alpha so it drops straight onto the edit.

1. **Find the item.** `volito search "a number that counts up"` ranks everything against what you describe;
   `volito list` shows it all. 447 items in twenty packs:
   `essentials/…` (lower third, title card, headline, stat, chart, steps, quote, end card, logo sting, chapter, logo wall, progress bar, before/after, agenda …), `broadcast/…` (lower thirds, ticker, live badge, score bug, location, countdown),
   `social/…` (follow card, notifications, comments, chat, post, now playing, rating, poll, milestone, story frame,
   live chat, joined), `data/…` (line, donut, bar race, goals, versus, timeline, funnel, world map choropleth, flight route,
   heatmap, gauge, KPI tiles, waffle, leaderboard) and `3d/…` (3D logo, title,
   number, card flip, word cube, 3D bars, globe, exploded stack, isometric blocks), `carousels/…` (ring, orbit, path,
   text ring, cover flow — `image1`…`image8` for pictures), `transitions/…` (iris, blinds, doors, glitch, ink, clock,
   tiles, pixels, stripes, slices, whip — cut your clips at the midpoint), `annotate/…` (arrow, circle,
   spotlight, focus, highlight, stamp, reactions, pointer, emphasis, numbered markers, bracket, box with label,
   cursor click, dimension line, tick or cross — places in % of the frame), `cursors/…` (agent cursor, multiplayer,
   drag and drop, text select, context menu), `type/…` (typewriter, word swap,
   split-flap, marquee, echo, liquid fill, decode, word by word, key phrase, editorial stack, slot reel, outline
   draw, weight flex, shimmer, streaming answer, tile flip), `captions/…` (camera follow, karaoke, pop, subtitles, marker, neon tubes, scramble, slam,
   typed, editorial, stacked, blur-in, gradient fill, wipe-on, RGB split, burst, boxes, sticker, focus pull,
   wave, outline, speech bubble, news crawl, extrude, two-tone, drop, punch-in, flipboard, progress,
   lyrics, messages, striped, icons, scribble, social caption looks — index-card, weight-shift,
   italic-aside, tile-step, soft-rise, ember-caps, aura-caps, tape-bars, punch-outline, wide-pair, signed-line,
   spaced-serif, night-script, headline-word, flare-word, zine-stack, type-medley, tube-light, tide-poster,
   block-justify, circled-word, notebook, loop-script — and script captions — pen-write, cursive-neon,
   groovy-script, script-sandwich, swash-mark, vow-script, brush-ribbon, script-fill, doodle-script, script-duet
   (`palette: brand` swaps in the brand's accents) — on the voice with `--words transcript.json`), `backdrops/…` (any pattern, aurora, Bauhaus field, synthwave grid, lava
   blobs, colour sweep, starfield, bokeh, topographic, halftone, waves, orbits, dot grid, paper-cut hills) and `promo/…` (sale badge, price card, coupon, offer
   countdown, feature list, call to action, launch, tape ribbons), `ui/…` (button, toggle, like, loader, bell —
   each with interactive states for `<volito-player>`), `effects/…` (film grain, light leak, glass card,
   chromatic split, liquid warp, neon sign, vignette, confetti, screen looks, ASCII and dither passes),
   `product/…` (a product on screen: app windows, phones, chat answers, feature cards, logo builds, install
   and pricing cards), `camera/…` (15 moves over an interface: push in, pan between stations, tilt reveal,
   filmed screen), `code/…` (editor, terminal, diff, typed snippets), `orbs/…` (voice
   and assistant orbs) and `sketch/…` (hand-drawn: a title that writes itself, speech bubble, whiteboard,
   decision tree, checklist card, stitched lettering). `data/…` also draws one country by region:
   `us-map`, `india-map`, `spain-map`, `us-bubbles`, `india-bubbles`, `us-flows`, `india-flows`, `us-hex-map`.
   Know a graphic by another name? The registry holds 454 of them: `volito registry <name>` says what it is
   in Volito, and the name works wherever an item does (`volito render us-map-bubble`).
2. **Read its props.** `volito info lower-third` — every prop's type, default and length limit.
3. **Fill it in.** Repeat `--prop name=value`. Lists take `"a; b; c"`; chart rows take `"Label: 42; Other: 17"`.
4. **Pick the look.** `--style <name>` (`volito styles` lists all 37: the film styles premiere (dark, the
   default) and matinee (light), the editor's cream, mono, neon, pop, studio and eight explainer art styles,
   plus colour fields and modern looks — cobalt, tomato, acid, candy,
   riso, aurora, sunset, lime, sport, retro, diner, blueprint, forest, luxe, capsule, memphis, swiss, terminal,
   vapor, scifi, mint, editorial — each with an animated pattern ground), or `--style path/to/DESIGN.md` for
   the creator's own brand (its `texture:` can name a pattern: halftone, dither, bauhaus, mesh, …).
   Fine-tune with `--accent "#hex" --display "Poppins:800"`.
5. **Pick the frame.** `--aspect 16:9 | 9:16 | 1:1 | 4:5` (or `WIDTHxHEIGHT`) and `--duration <s>`.
6. **Choreograph it.** Motion is open-ended: `volito info <item>` lists its parts, and any part takes any
   move — `--motion name.in=typewriter --motion plate.in=iris --motion "*.ease=bouncy" --motion role.emphasis=pulse@2`.
   `volito moves` lists every move, ease, idle loop, hit and mood. For fresh ideas, `--mood playful --seed 7`
   (any number is a new take; try several and show the user the sheets), `--speed` to retime it.
7. **Look before rendering.** `volito sheet <item> … --out sheet.png`, then **open the PNG and look at it**:
   does the text fit, read on footage, land in time? `volito check <item> …` measures the frames and reports
   what does not line up or read — a label off-centre in its pill, text over text or past its card, letters
   under a sticker, low contrast, an overlay's words that bright or dark footage would swallow. Fix every
   `layout` warning before you look; the notes are worth a glance.
8. **Render.** `volito render <item> … --out name.mov` (ProRes 4444 with alpha — the default for editors).
   `.webm` for the web, `.mp4` for a flat file (add `--bg "#000000"`), `--format hevc` for small alpha
   files on Apple, `--format png --out frames/` for a frame sequence. Tell the user the file path.

```bash
npx -y volito render lower-third --prop name="Priya Sharma" --prop role="Product designer" --style premiere --aspect 16:9 --out priya.mov
```

```bash
npx -y volito render lower-third --prop name="Priya Sharma" --prop role="Product designer" --style premiere --aspect 16:9 --out priya.mov
```

## Keep the recipe

When a graphic is right, save it as a spec so it can be rendered again, reviewed and changed later:
`volito spec <item or piece.js> [the same options] --out name.volito.json`, then `volito render
name.volito.json` (options you add on the command line win). A piece's spec holds its program, its brand, its
media (`"media": { "screen": "assets/shot.png", "music": "assets/music.mp3" }`) and its soundtracks
(`"audio": [{ "src": "music", "volume": 0.4, "fadeOut": 2 }]`).
`volito validate name.volito.json` checks it. With MCP, pass `spec: "name.volito.json"` to any tool and
`motion_validate` checks one.

## Voice sync

Give a transcript and items land their text on the spoken words: `--words transcript.json` (`[{w, s, e}]`
or Whisper JSON; `--offset 12.5` when the graphic starts 12.5 s into it). Without one, `--beat in=0.4`
and `--beat out=-0.6` move the entrance and exit.

## Footage, pictures and sound

What the person gives you is drawn by name: `--media talk=talk.mp4` (repeat it; pictures, footage, audio and
`.cube` LUTs, files or URLs), then `$.video("talk", x, y, w, h, o)`, `$.image(…)`, `$.audio("vo", o)` in the
program, or `D.video` / `D.image` / `D.audio` in a box of the director's kit. `volito probe talk.mp4` first: its
size, length, frame rate, sound and alpha; `--duration talk` makes the graphic as long as it. Footage is
frame-exact and takes `from`, `start`, `end`, `loop`, `rate`, `reverse` and `time`; sound takes `volume`,
`fadeIn`, `fadeOut`, `pitch` and `muted`. Colour: `grade: "teal-orange"` (15 looks) or exposure, temperature,
levels, curves and more, `lut: "name"`. Effects: `fx: ["grain", "vignette"]`. Cutting out: `cutout: true` (the
subject, on macOS), `key: "green"`, `matte: "name"`. `--audio music.mp3` lays a soundtrack under the whole
graphic; the render mixes every sound sample-exact (`--audio-out mix.wav` writes it alone, `--mute` none).
Read `references/media.md` before writing with media. Volito makes no sound of its own: a graphic's sound is the
media it was given.

## Good to know

- `volito init` sets a project up for Claude Code, Cursor and VS Code (the MCP server and this skill);
  `volito doctor` says what is ready, including which video formats this machine's FFmpeg can write.
- Overlays render transparent; `full` items draw their own ground. MP4 has no alpha.
- Hindi (Devanagari), Cyrillic, Greek, Vietnamese and Latin-extended text are supported.
- Video needs ffmpeg on PATH (or `VOLITO_FFMPEG`); stills, sheets and PNG frames do not. Footage and audio in a
  graphic need it too.
- Finding a subject to cut out uses Apple Vision (macOS 14+); keys and mattes work anywhere.
- Packs are free to use in any video; they may not be resold as templates.
