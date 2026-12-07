---
name: volito
description: Make motion graphics for videos — lower thirds, title cards, kinetic headlines, subscribe/follow calls to action, social handles, callouts, stats, bar charts, step lists, quotes, news banners, end screens, logo stings, brand wipes — in the creator's brand and aspect, and render them to ProRes 4444 / HEVC with alpha, WebM, MP4, GIF or PNG frames with Volito (npx volito), by MONARC STUDIOS. Use when someone asks for an animated overlay, a graphic for their video, a title or name plate, animated text, or a render of one; also to write a new motion graphic as code.
---

# Volito

Motion graphics as code: each graphic is a small `frame(t, $)` program that draws one SVG frame. Packs of
ready-made items take props (the words), a brand style (colours, faces, motion feel) and an aspect, and
render with alpha so the result drops straight onto footage in any editor.

Everything below runs through the CLI (`npx -y volito …`, or just `volito …` once installed). If the
`volito` MCP server is connected, its tools do the same: `motion_list`, `motion_search`, `motion_info`,
`motion_preview`, `motion_check`, `motion_render`, `motion_sound`, `motion_moves`, `motion_api` — each takes `motion`, `mood`,
`seed` and `speed` — and for whole films `motion_moments`, `motion_moment` and `motion_film`.

## Read these when the task needs them

The references in `references/` are the craft behind the commands. Load only what the task needs:

| When | Read |
|---|---|
| Choosing an item, style or mood for someone | `references/art-direction.md` |
| Changing how parts move, timing, moods and seeds | `references/motion-craft.md` |
| Using or writing someone's brand (DESIGN.md, from a website) | `references/brand.md` |
| Text that has to fit, every aspect, safe zones, contrast on footage, what the layout audit reports | `references/type-and-layout.md` |
| A film of several scenes (a launch film, an explainer, an ad): Moments and film files | `references/films.md` |
| Landing on spoken words, beats, placing graphics in an edit | `references/voice-and-timing.md` |
| Before handing over any render | `references/self-review.md` |
| "Make it look like this" with a screenshot or clip | `references/matching-a-reference.md` |
| No item fits and you write one | `references/writing-items.md` |
| Real 3D with the three.js API (any geometry, materials, lights, a camera move) | `references/three.md` |
| Picking formats, alpha, sound, batches from data | `references/delivery.md` |

## The loop

1. **Find the item.** `volito search "a number that counts up"` ranks everything against what you describe;
   `volito list` shows it all. 471 items in twenty-one packs — `moments/…` are whole passages of a film (hooks,
   turns, proofs, calls to action; see *Films from Moments*), the rest are single graphics:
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
   `product/…` (43 scenes a product film is cut from: app windows, phones, chat answers, feature cards, logo
   builds, install and pricing moments), `camera/…` (15 moves over an interface: push in, pan between
   stations, tilt reveal, filmed screen), `code/…` (editor, terminal, diff, typed snippets), `orbs/…` (voice
   and assistant orbs) and `sketch/…` (hand-drawn: a title that writes itself, speech bubble, whiteboard,
   decision tree, checklist card, stitched lettering). `data/…` also draws one country by region:
   `us-map`, `india-map`, `spain-map`, `us-bubbles`, `india-bubbles`, `us-flows`, `india-flows`, `us-hex-map`.
   Coming from HyperFrames? Every name in its registry resolves here: `volito registry <name>` says what it is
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

## Films from Moments

For anything longer than one graphic — a launch film, a product ad, an explainer — do not render clips and
stitch them: write a film. Moments are passages that already work, with slots for the subject:

```bash
volito moments "someone typing a question"      # or --role hook|turn|proof|cta, --slot logo|stat|quote|screenshot…
volito moment question-typed                    # why it works, its slots, its timeline
volito film question-typed product-reveal metric-wall cta-button --out film.json
# fill every scene's props with the person's own words, numbers and name, then:
volito validate film.json    # warns for each slot still on its example
volito sheet film.json       # look at it: every scene and every transition
volito render film.json --sound --out film.mp4
```

A film is hook → turn → proof(s) → call to action; 15–30 s is four to six scenes. One style for the whole
film (`"style"` at the top), one transition as the default and a different one only where the story turns.
`references/films.md` has the file format, placing scenes against each other, transitions and motion blur.

## Keep the recipe

When a graphic is right, save it as a spec so it can be rendered again, reviewed and changed later:
`volito spec <item> [the same options] --out name.volito.json`, then `volito render name.volito.json`
(options you add on the command line win). `volito validate name.volito.json` checks it against its item.
With MCP, pass `spec: "name.volito.json"` to any tool and `motion_validate` checks one.

## Voice sync

Give a transcript and items land their text on the spoken words: `--words transcript.json` (`[{w, s, e}]`
or Whisper JSON; `--offset 12.5` when the graphic starts 12.5 s into it). Without one, `--beat in=0.4`
and `--beat out=-0.6` move the entrance and exit.

## Sound

Any render can carry a sound track Volito synthesises itself (no sample library): `--sound` reads the
graphic's motion and gives every move its sound — a spring pops, a move across the frame whooshes, letters
tick, a typewriter types, a slam hits, a glitch zaps. `--bed Dm` lays a pad under it in a key (it ducks under
hits on its own); `--sound-level 1.2` sets the level; `--sound-out track.wav` also writes the track alone for
an editor's timeline (ProRes overlays carry PCM, MP4 AAC, WebM Opus; PNG and GIF none). `volito sound <item>
--out track.wav` renders the track by itself and prints the cue list. A program you write designs its own:
define `function sound($)` beside `frame` and return `{ cues: [{ at, kind, dur, level, pitch, pan, note }],
bed, auto }` — `volito api` lists the kinds (whoosh, hit, stamp, pop, tick, click, riser, fall, sub, shimmer,
ding, swell, zap, type, scratch, tone, chord). Time cues off the same beats the picture uses; one riser into
the biggest moment, a hit when it lands, ticks for small things, silence between.

## When no item fits: write one

`volito api` prints the whole runtime (timing, springs, text, cards, charts, icons, brand colours and faces)
and the libraries: layout helpers, `scene3d` for real 3D (extruded text, cards, boxes, spheres, a camera
and light), three.js itself (`THREE` + `renderThree`, see `references/three.md`) and `worldMap` / `worldGlobe` for maps.
Write `function frame(t, $) { … return svg; }` in a `.js` file and use it anywhere an item goes:
`volito check my.js`, `volito sheet my.js`, `volito render my.js --duration 4 --out my.mov`. Draw elements through the
motion kit (`const M = motion($, t); M.part("card", { at, in: "pop", box }, markup)`, `M.text(...)`) and
they take every move, mood and seed too. Place text by measurement, never by eye: `midY($, font, cy)` centres
a line's capitals on a line, `stackY($, [fontA, fontB], gap, cy)` a name over a role, `readable($, color,
ground)` keeps an accent legible, and words over video take `videoColors($)` and a plate, outline or shadow.
`volito check my.js` then has nothing to report. For a reusable item
with props, `volito new my-item` scaffolds `item.json` + `frame.js`; `volito guide` explains the format.

Rules that keep a program renderable: a pure function of `t` (no `Date`, `Math.random`, timers, network,
DOM); size everything by `$.k`; colours from `$.c` (bg, fg, accent, accent2, surface, mute) and faces from
`$.font(role)` so a DESIGN.md re-skins it; escape text you put in raw markup with `$.esc()`.

## Good to know

- `volito init` sets a project up for Claude Code, Cursor and VS Code (the MCP server and this skill);
  `volito doctor` says what is ready, including which video formats this machine's FFmpeg can write.
- Overlays render transparent; `full` items draw their own ground. MP4 has no alpha.
- Hindi (Devanagari), Cyrillic, Greek, Vietnamese and Latin-extended text are supported.
- Video needs ffmpeg on PATH (or `VOLITO_FFMPEG`); stills, sheets and PNG frames do not.
- Packs are free to use in any video; they may not be resold as templates.
