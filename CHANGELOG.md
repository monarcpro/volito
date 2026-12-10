# Changelog

## Unreleased

- **A plugin for Claude.** `plugins/volito` holds the Volito skill and the MCP server, pinned to
  `volito@0.10.0`, and the repository is its marketplace: `claude plugin marketplace add monarcpro/volito`, then
  `claude plugin install volito@volito`. `pnpm plugin` (and every build) writes it from `skills/volito` and the
  version; a test fails when the copy and the source differ.
- The skill showed its render example twice; once now.

## 0.10.0 — 2026-12-09

Volito draws real media: footage, pictures and audio, graded, given effects and cut out from their background,
the same in a render and in the browser. The sound Volito synthesised itself is gone: a graphic's sound is now
the media it is given. And it gets tools for whoever builds on it: lint, search by meaning, a tool context for
agent harnesses, and editing on the player's canvas through the SDK.

- **Sound design is removed.** Gone: `--sound`, `--bed`, `--sound-level`, `--sound-out`, `volito sound`, the MCP
  tool `motion_sound` and `motion_render`'s `sound` and `bed`, a program's `function sound($)` (a program that
  still defines one is told it is not called), the `ticks` prop of 21 caption items, and from the Node API
  `designSound`, `renderSoundFile`, `renderSound`, `soundHookAvailable`, `SOUND_GUIDE`, `SOUND_KINDS`,
  `SOUND_NOTES`, `TraceMark` and the other `Sound…` names (`wavEncode` stays). Each old flag and command says what
  to use instead, and a spec's `sound` field is ignored with a warning (`validate`, the CLI, the MCP server, the
  SDK). A render's sound is its media's: footage's own, `$.audio`, and soundtracks.
- **Footage, pictures and audio by name.** `--media talk=talk.mp4` (repeat it; files, URLs or `data:` URLs),
  `"media"` in a spec, `media` in the Node API and the MCP tools; `--image` still works. `$.video(name, x, y, w,
  h, o)` draws footage at exactly the frame asked for (decoded by FFmpeg; ProRes 4444 and WebM keep their alpha),
  `$.image` a picture, `$.audio(name, o)` plays sound alone, `$.layer(o, …markup)` grades any markup and
  `$.mediaInfo(name)` measures a piece. The director's kit places them in a box on a scene's clock (`D.video`,
  `D.image`, `D.audio`), and footage keeps moving through a transition. Up to 64 pieces a graphic.
- **Timing like an editor's.** `from`, `start`, `end` (the frame before it is held), `loop`, `rate` (0.0625–16,
  pitch kept), `reverse`, `until`, and `time` for a frame outright; `volume` (a number or a function of the
  seconds played), `fadeIn`, `fadeOut`, `pitch`, `muted`. `--duration talk`, `"duration": "talk"` in a spec and
  `durationFrom` in the APIs make a graphic as long as a piece of media.
- **One mix, sample-exact.** Every sound the frames ask for and the soundtracks under the graphic (`--audio
  music.mp3` with `--audio-volume`, `--audio-fade`, `--audio-start` and `--audio-loop`, or JSON; `"audio"` in a
  spec) are mixed sample-exact: a loop joins without a click, and a limiter acts only when the sum would clip.
  MOV carries PCM, MP4 and HEVC AAC, WebM Opus. `--audio-out mix.wav` writes the mix alone; `--mute` renders
  silent.
- **Colour.** `grade` on a picture, footage or a layer: 15 looks (`teal-orange`, `warm`, `cool`, `film`,
  `vintage`, `noir`, `mono`, `sepia`, `bleach`, `vivid`, `matte`, `night`, `sunset`, `neon`, `brand`), and
  exposure, temperature, tint, contrast, saturation, vibrance, hue, shadows, highlights, blacks, whites, fade,
  levels, curves, lift / gamma / gain, a channel mixer, one colour kept (`keep`), duotone and `amount`, all in
  one filter. `.cube` LUTs come as media (`lut: "name"`, `lutMix`).
- **Effects.** `fx`, applied in order: blur, sharpen, bloom, grain, rgbSplit, glitch, halftone, dither, posterize,
  pixelate, vignette, scanlines, wash. `EFFECTS`, `GRADE_PRESETS` and `GRADE_NOTES` name them from Node and the
  browser.
- **Cutting out.** `cutout: true` lifts the subject off its background (Apple Vision, macOS 14+; `"background"`
  keeps the rest; `feather`, `choke`), `key: "green"` keys a coloured screen on any machine, and `matte: "name"`
  lets another picture or footage say what shows. `volito cutout` (MCP `motion_cutout`, Node `cutout`) writes the
  subject or a keyed screen as ProRes 4444 with alpha (its sound kept), WebM or PNG, or with `--matte` the matte
  alone, which `matte:` then uses anywhere.
- **`volito probe`** (MCP `motion_probe`, Node `probeMedia`): what a file or URL is: size, length, frame rate,
  sound and its channels, alpha.
- **The browser player plays media.** `createPlayer(canvas, item, { media, audio, mute, volume, durationFrom })`
  takes URLs, Files and Blobs, and `<volito-player>` takes them in its spec, with `muted` and `volume`
  attributes. Pictures and paused footage are the frame a render draws; playing footage runs with the player's
  clock and its sound plays live. `BrowserMedia` is the host underneath, for a page that composes frames itself
  (`FrameMarkup.audio`, `draw(t, { playing, rate })`). A page cannot find the subject (give a matte), and sound
  played backwards or pitched plays silent or at its own pitch.
- **Specs, bundles and the SDK carry media.** A spec's `media`, `audio` and `mute`, and `duration` as a media
  name; `validate` reports a missing file; `volito bundle` packs media and soundtracks (up to 200 MB a file); the
  SDK's `setMedia` and `setAudio`.
- **The check sees the footage.** `volito check` draws pictures and footage into the frames it measures, so
  contrast is measured against them, and footage playing behind still text is not taken for motion.
- **`volito api` prints the media reference** (`MEDIA_GUIDE`), and the skill has `references/media.md`.
- **Colours in MP4, WebM, ProRes and HEVC are what the graphic drew.** Frames were converted to YUV with FFmpeg's
  BT.601 default and left untagged, and browsers and most players read an untagged HD file as BT.709: in Chrome
  pure green came out `0,216,0`, red `255,24,0` and #2a6fdb `#226ee1`. Every YUV file is now converted with the
  BT.709 matrix to limited range and tagged BT.709 (primaries, transfer, matrix, range); a patch of each colour
  now comes back within one level in Chrome. Cutouts are written the same way. Greys never moved.
- **Footage keeps its colours.** Footage is read with the matrix and range it is tagged with (an untagged file as
  players read it: BT.709 from 720 lines up, BT.601 below), and its frames are written as JPEG the way JFIF
  readers expect; a BT.709 clip drawn by `$.video` came back up to 24 levels off before, and within 4 now.
- **`volito lint`** finds mistakes before anything renders, in programs, specs, item folders and packs: 42 rules
  (`Math.random` and `Date`, names the sandbox takes away, state kept between frames, `$` helpers and motion
  names that do not exist, media a spec does not give, a spec's fields, item, props, motion, style and files …),
  each finding with its file, line, column, a stable code and the fix. It exits 1 on an error; `--strict` fails on
  warnings too, `--json` prints the result, `--rules` every rule. The MCP server has `motion_lint`, and its
  instructions and the skill lint before looking. `volito/lint` lints from Node (`lintProject`, `lintFile`,
  `lintPaths`) and `volito/lint/browser` runs the same rules with no Node in it (`lintProgram`, `lintSpec`,
  `lintItem`).
- **Search by meaning, on your machine.** `volito search` matches words as before, compounds now both ways
  ("count down" finds countdown), and once a person agrees to a one-time 31 MB download (potion-base-8M, MIT,
  from Hugging Face at a pinned revision, each file checked by SHA-256) it ranks by meaning: "ask viewers to
  follow" finds the follow card and the subscribe button. It asks once, in a terminal; never from an agent, in CI
  or with `--json`. `--on-device`, `--yes`, `--tier words`. **`search --json` now prints an object**, `{ query,
  tier, top_score?, note?, results }`, where it printed a list. The MCP tool `motion_search` and Node's
  `searchCatalog` search by meaning when the model is there and never download it; `volito doctor` says whether
  it is.
- **`VOLITO_TOOL_CONTEXT`**, for agent harnesses that run the CLI: `artifact.created` events naming every file a
  command wrote (its role and media type) and `progress` events, appended to an NDJSON file the harness names, and
  a project lock (`.volito/project.lock`) so `render`, `still`, `sheet`, `review`, `check` and `cutout` take turns.
  Versioned and data only; without it nothing changes.
- **A part can be moved: `offset`.** A part's motion takes `offset: { x, y }` (or `[x, y]`, `"x,y"`; `--motion
  name.offset=40,-20`): pixels at 1080, the whole time and on top of its own motion. Every part the motion kit
  draws is now a group named after it (`<g data-part="name">`) in the frame; no item's pixels changed.
- **The player is a canvas.** `<volito-player>` finds the part under the pointer (`partAt`, `partsShown`,
  `partRect`), outlines a selection (`setSelection`, styled with `::part(selection)`), shows a part moved without
  changing the graphic (`setDraft`), and says where nothing is drawn (`isProvablyEmptyAt`), with `graphicSize` and
  `toGraphicPoint`. Parts are found in an inert copy of the frame, with no scripts, handlers, styles, links or
  pictures. A click the page handled (`preventDefault()` in a capture listener) no longer plays or pauses it.
- **A field taken out of a player's spec is gone.** Setting `<volito-player>`'s `spec` merged it into the options
  before, so a field the new spec left out stayed (an undo that removed a part's motion did not show).
  `MotionPlayer.update(options, { replace: true })` sets the options outright, and the element uses it.
- **The SDK: history, reading, the canvas.** Quick edits of the same kind are now one undo step (the same edits on
  the same fields, with the same label and origin, each within `coalesceMs` of the last: 300 ms by default;
  `checkpoint()` ends a run; `coalesceMs: 0` keeps one step an edit). Patch events carry `formatVersion: 1` and
  `opTypes`, history events `undoDepth` and `redoDepth`; `trackedOrigins` chooses which origins can be undone;
  `ORIGIN_LOCAL`, `ORIGIN_UNDO`, `ORIGIN_REDO`, `ORIGIN_REMOTE` and `PATCH_FORMAT_VERSION` are exported. A document
  reads the way an inspector needs: `get(path)`, `source`, `props()`, `parts()`, `motionOf(part)`, `media()`, and
  `partsInCode(code)`. `canvasPreview(player)` picks, selects, drags and nudges parts on the player, and a drop is
  one `setMotion` edit setting the part's `offset`, one undo step. A preview adapter can `attach` to its document.
- **Every part an item lists is drawn as that part.** Twelve parts in nine items were in item.json but never drawn
  by name, so motion for them did nothing and an editor could not pick them: `labels` (3d/bars-3d), `routes`
  (3d/globe), `edge` (broadcast/lt-color-block), `ask` and `answer` (product/answer-rank), `selection`
  (type/caret-swap), `headline` (type/headline-slam), `block`, `word` and `sub` (type/invert), `word`
  (type/shutter-slam) and `ticker` (type/ticker-takeover). They look as they did; the globe's routes now draw over
  it whole, a few pixels at their ends. `item-part-unused` now counts a part only when the code draws it by name:
  a variable or a prop with the same name hid four of these.

## 0.9.0 — 2026-12-08

Volito goes back to what it was for: you write the graphic. Films and Moments, added in 0.6, made it easy to
assemble a video from ready-made passages with new words in them, and videos made that way looked alike whatever
the subject. They are archived, and a long piece is now one program you write.

- **Films and Moments are archived.** Gone from this version: the `moments` pack (24 items), `volito moments`,
  `volito moment`, `volito film`, `volito scene`, `volito timeline`, `volito new --moment`, film files as an input
  to `render`, `still`, `sheet`, `check` and `validate`, `volito schema film`, the MCP tools `motion_moments`,
  `motion_moment`, `motion_film` and `motion_scene`, the `moment` block of an item, the six example films, and
  from the Node API everything named `Film…`, `Moment…` and `MIX_…`. Each old command and a film file given to a
  command say where they went. Nothing is deleted from history: the code is on the `archive/films-moments` branch,
  and `volito@0.8` still renders a film file (`npx volito@0.8 render film.json`).
- **A long piece is one program.** `const D = direct($, t); return D.scenes([{ id, dur, draw, in }, …])` lays
  scenes end to end. A scene's `draw(t, $)` is a frame function like any other, on its own clock: `t` starts at 0,
  `$.dur` is the scene's length, negative times count back from its end, its parts hold to the cut (`exit: true`
  plays their exits), `$.beat("type")` reads `--beat ask.type=2` first, and `$.scene` says where it is in the
  piece. What is drawn outside `D.scenes` stays through every cut. The piece is as long as its scenes together:
  with no `--duration`, the length is read from them (in a render, a check, a sheet and the browser player).
- **38 transitions, in the program.** A scene's `in` is `cut`, `fade`, `flash`, `wipe`, `push`, `slide`, `iris`,
  `zoom`, `diagonal`, `clock`, `diamond`, `blinds`, `doors`, `grid`, `halftone`, `uncover`, `zoom-out`, `swap`,
  `spin`, `flip`, `cube`, `fall`, `elastic`, `whip`, `split`, `shatter`, `through`, `blur`, `zoom-blur`,
  `light-leak`, `dissolve`, `burn`, `glitch`, `chromatic`, `warp`, `ripple`, `swirl`, `thermal` or `lens` (with
  `dur`, `direction`, `color` and a point `at`), or a function of your own, `(p, going, coming) => markup`. It
  plays over the scene's first moments while the one before holds its last frame. `D.mix(how, p, a, b)` makes the
  same change between any two pieces of markup inside a scene. `CUT_KINDS` and `CUT_NOTES` name them from Node,
  the browser and the SDK.
- **The director's kit.** `const D = direct($, t)` gives any program what a scene is staged with: a lit ground
  (`D.stage`), boxes to lay the frame out in (`D.safe`, `D.cols`, `D.rows`, `D.grid`, `D.place`, `D.fit`), any
  value keyed in time on any ease or spring (`D.tween`, `D.seq`, `D.stagger`), any markup posed, carried from one
  box to another or sent along a route (`D.pose`, `D.morph`, `D.along`), a camera that frames any box and travels
  between framings (`D.camera`, with `wrap`, `layer` for depth and `point` for what rides outside it), type set by
  measurement (`D.headline` with its words' boxes, `D.label`, `D.copy`, `D.count`, `D.typed`) and a product's
  screen piece by piece (`D.window`, `D.card`, `D.cursor`, `D.ui.field`, `bubble`, `timeline`, `progress`,
  `toggle`, `tabs`, `toast`, `key`, `wave`). It is a library like `scene3d` and the maps: a program that calls it
  gets it. `volito api` lists it.
- **The tools read a piece's scenes.** `volito check` prints them as bars, runs the layout audit over the stretch
  each scene has the frame to itself (a finding names its scene and is timed on the piece's clock), and says how
  the piece is staged: a scene whose content is small in an empty frame (`small_in_frame`), four or more scenes in
  a row that are each a block centred in the frame (`same_staging`). `volito sheet` shows every scene settled and
  every transition mid-way, each frame labelled with its scene. `--sound` hears each scene's motion at its second
  of the piece, and every transition as it starts. A length given that is not the scenes' is reported.
- **An agent is told to write.** The skill, the MCP server's instructions and the README now say which job is
  which: a piece about a subject (a product or launch video, an ad, an explainer) is written, never assembled
  from library graphics; the packs are the standard overlays for footage. The skill's `directing.md` is the
  guide: the storyboard, staging, the kit, scenes and the cuts between them.
- **A program's pictures in its spec.** A Graphic spec takes `"images": { "screen": "assets/shot.png" }` for a
  program or code (paths beside the spec, or URLs), drawn with `$.image` / `D.image`; `validate` says when one is
  missing, a bundle carries them, and the CLI and the MCP server load them. An item still takes its pictures as
  props.
- **Programs up to 400 000 characters** (it was 60 000): a piece of many scenes is one file.
- **The browser player loads a library for a program of your own.** A page that played only its own code (no item
  from the catalog) could not load the kit or the maps: every library is now a file of its own in `dist/libs/`,
  fetched by the program that calls it.
- **`@monarcpro/volito-sdk` and `@monarcpro/volito-player` 0.9.0 drop films.** The SDK edits Graphic specs
  (`editGraphic`, with everything a session had: typed edits, `dispatch` / `can` / `batch`, undo and redo, JSON
  Patch, saving, template overrides, a live preview, checks against the library); `editFilm`, `FilmDocument`,
  `checkFilm`, `timelineOf`, `SCENE_ID` and the film types are gone, and switching a spec to an item drops a
  program's `images`. The player plays items, programs and specs; its `film` attribute and property,
  `createFilmPlayer` and `FilmPlayer` are gone. `MotionPlayer.scenes` lists the scenes of a program made of them.
  The 0.8.0 packages keep working with `volito@0.8`.
- **The registry holds 454 names.** The six example films are gone; the five names that pointed at a Moment are
  answered by a graphic that does the job (`cta-close` and `cta-lockup` by `promo/cta`, `testimonial-card` and
  `testimonial-proof-card` by `essentials/quote`, `logo-outro` by `essentials/logo-sting`); a `transition` entry
  names a transition of the director's kit.
- **447 graphics in 20 packs.** The product and camera packs are described as what they are: graphics of a
  product on screen and of camera moves, not scenes to cut a video from.
- **A frame that could abort a render, fixed.** The renderer's SVG library aborts the process on a layer inside a
  layer whose own extent runs far past the canvas: a scene whose camera has travelled, fading, while one line
  inside it is still fading in. Inside anything that makes a layer, what lies wholly off the canvas is now left
  out (it could not be seen).
- **Text under a camera is judged where it is seen.** A program that calls the kit draws under cameras and poses,
  so the runtime's warning for text drawn off the frame is stood down (`$.space`) and the layout audit, which reads
  the finished frame, reports what actually runs off it.

## 0.8.0 — 2026-12-07

- **`@monarcpro/volito-sdk`: edit films and Graphic specs from code.** A new package, released with volito at its version.
  `editFilm` and `editGraphic` open a document as an editing session: typed edits that name scenes by id (add,
  remove, move, duplicate, rename, props, item or code, timing, transitions, motion, style and colours), the same
  edits as data (`dispatch`, `can`, `batch`), undo and redo, JSON Patch events and `applyPatches`, saving as you go
  through an adapter (in memory, or files on disk with the last 20 versions kept), template mode (sparse overrides
  over a template, field by field), a live preview in a `<volito-player>`, and, given the library, an exact timeline
  and checks against the real items, props, aspects and styles. An edit that would make a valid film invalid (a
  negative rate, a start that names no scene, a circle of starts) is refused with the reason, and renaming a scene
  rewrites the starts that name it. Pure: it runs in browsers, Workers and Node; zod is its only dependency.
- **`@monarcpro/volito-player`: the element on its own.** `<volito-player>` as a package with no dependencies (the same
  module as `volito/dist/player.js`), for pages that play graphics and need none of the renderer, CLI or MCP server.
- **Films play in the browser.** `<volito-player film="launch.film.json">` (or its `film` property) and
  `createFilmPlayer(canvas, film)` in `volito/browser`: each scene runs in its own worker, started as the playhead
  nears it, and the scenes are layered and mixed by the same timeline and transition code the renderer uses, so
  a frame matches `volito still` at the same time. Setting `film` again restarts only the scenes that changed. Paths
  in a film loaded from a URL (program files, DESIGN.md styles, transcripts, pictures) are fetched from beside it.
  Films play silent in the browser; a render carries the sound.
- **`<volito-player>` plays a Graphic spec.** Its `spec` property takes a whole spec; setting it again with the same
  graphic rebuilds it in place, laid out again when the aspect changed.
- **`<volito-player>` and frameworks.** React 19 sets a custom element's attributes as properties once the element is
  defined, which overwrote the player's own `base` and fed `props` a string: `base` is now a property that reflects
  the attribute, `props` takes JSON text as well as an object, and `film` takes a URL. A player with nothing to play
  yet waits quietly instead of showing an error, and plays what is set on it later.
- **`dist/catalog.json`**: every item's facts without its code (578 KB, 108 KB gzipped, beside the registry's 7.8
  MB), read by the SDK's `loadLibrary()`.
- `volito/browser`: `MotionPlayer.markup(t)` gives a frame as SVG parts to compose yourself, and the `offscreen`
  option runs a graphic without drawing it; `STD_DEFS`. A `base` relative to the page (`"/volito/"`) now works in
  the JavaScript API too, not only on the element.
- Inside, with every old import still working: the motion vocabulary's names moved to `src/motion-names.ts`, the
  film timeline and mixes to `src/film-timeline.ts` (no zod: the browser player stays 430 KB, not 1.2 MB) and
  `normalizeWords` to `src/words.ts`.
- In the repo: `pnpm build` also builds `packages/sdk` and `packages/player`; `node scripts/player-check.mjs` plays
  the browser player in headless Chrome and checks films, specs and errors; `examples/film.html` with
  `examples/launch.film.json`; a code of conduct.

## 0.7.0 — 2026-12-07

- **A registry of names, and 230 new graphics behind it.** The registry holds 460 names a graphic is known by
  (238 components, 213 blocks and 9 example films) and each resolves here: `volito registry` lists them,
  `volito registry <name>` says what one is in Volito, and the name itself works wherever an item does
  (`volito render us-map-bubble`). 228 are answered by graphics written for them, 99 by graphics Volito already
  had, 78 by one look of a graphic (its props filled in), 42 by a film transition, 6 by example films in
  `examples/films/` and 7 by the motion kit itself; an entry's note says where Volito does a thing another way.
  Five new packs came with it — `product` (43 scenes a product film is cut from), `camera` (15 moves over an
  interface), `code` (10), `orbs` (14) and `sketch` (13 hand-drawn graphics: titles that write themselves, a speech
  bubble, a whiteboard, a decision tree, stitched lettering) — and the others grew: 471 graphics in 21 packs. Films
  gained 30 transitions (`shatter`, `cube`, `whip`, `burn`, `ripple`, `lens` … 38 kinds and `cut`). Node:
  `registryMap`, `registryEntry`, `registryTally`.
- **Maps of one country: the United States, India and Spain.** A `regions` library beside `world`:
  `regionMap($, "us" | "india" | "spain", box)` fits the 50 states and DC, India's 28 states and 8 union territories
  (drawn with India's official boundaries) or Spain's autonomous communities into a box, with paths, label points
  and a projection for cities. On it: `data/us-map`, `data/india-map` and `data/spain-map` (choropleths with a
  ranking and a legend), `us-bubbles`, `india-bubbles` (cities sized by value), `us-flows`, `india-flows` (routes as
  arcs) and `us-hex-map` (the states as equal tiles). Names as people write them resolve (`Orissa`, `UP`, `J&K`,
  `Cataluña`, `TX`). The Spain and India maps credit their sources on the frame. Also new in `data`: `combo-chart`,
  `decline`, `chart-story`, `stat-track`, `money-count`, `oscilloscope`, `bounce-race` and `country-focus`.
- **A scene now holds to its cut.** In 0.6.0 every part of a moment faded out in its last quarter second, in a film
  and alone, although a moment's `out` beat is past its end: the motion kit pulled a late exit back inside the clip
  before checking that there was none. An exit that begins at the clip's end or after it is now no exit; one that
  begins inside the clip but would be cut off still starts early enough to finish.
- **A cross zoom no longer aborts the render.** `zoom` drew the outgoing scene as a faded group at up to 1.9× its
  size, and resvg aborts the process on such a group when it holds a layer of its own (a faded word, a clip, a
  filter) and shapes that reach far past the frame, as a lit stage's beams do. The outgoing scene is now drawn whole
  under the incoming one, which fades in over it, and is dropped once it is covered. The picture is the same cross
  zoom without the dip toward the film's ground.
- **A faded card with words on it can leave the frame.** resvg aborts the whole process on an element that needs a
  layer of its own (anything faded, clipped, masked or filtered) once it lies more than two frame sizes off the
  frame, so Volito cuts such elements out before drawing. It never cut one that held text: the runtime writes
  every line as a `tspan` with its own `x`, and a text placed by its tspans was treated as unmeasurable. Lines are
  now bounded one by one, so a faded group goes with its label. `camera/zoom-cards` at 9:16 found it: its
  neighbour cards slide far past the edges as the camera closes in. `node scripts/raster-sweep.mjs` draws every
  item at every aspect and several moments, each in a process of its own: run it before a release.
- **Example text names no one else's product.** `data/bar-race`'s sample rows had a real company among them, and
  `product/signup-flow`'s first button named a sign-in provider; both are plain now. `3d/logo-3d` and
  `essentials/logo-sting` spell `VOLITO` by default, and `social/notification`, `data/bar-race` and `data/versus`
  write the editor's full name, MONARC PRO.

## 0.6.0 — 2026-12-06

- **Moments: a library of film passages.** A sixteenth pack, `moments`, with 24 composed full-frame scenes that
  each do one job in a launch film — 6 hooks (`question-typed`, `stat-punch`, `three-word-cut`, `headline-reveal`,
  `static-caption`, `problem-stack`), 6 turns (`product-reveal`, `one-click`, `old-new-wipe`, `word-swap`,
  `whip-to-answer`, `window-pullback`), 8 proofs (`browser-demo`, `feature-trio`, `checklist-run`, `metric-wall`,
  `logo-wall`, `testimonial`, `steps-flow`, `speed-race`) and 4 calls to action (`cta-button`, `logo-lockup`,
  `url-type`, `recap-close`). Each is lit and staged (a ground with light, depth and a camera), holds to its cut,
  works at 16:9, 9:16, 1:1 and 4:5, and carries a `moment` block in its `item.json`: its role, position, mechanics
  (`counter`, `typewriter`, `camera-push`, `wipe-reveal` … 33 in all), why it works, its timeline labels, and its
  *slots* — the props that carry your own subject (a name, a stat, a logo, a screenshot, a quote, a list).
  `volito moments [words] [--role --mechanic --slot]` browses it, `volito moment <id>` prints one's spec with its
  timing measured from its own frames (when it settles, how long it holds, what moves when), and
  `volito moments --json` / `--export <dir>` give a manifest (`volito-moments/1`) with a fingerprint of each
  moment's code and, with `--export`, a clip, a still, a contact sheet and a spec for each. MCP: `motion_moments`,
  `motion_moment`. Any pack item can declare a `moment` block, and `volito new <id> --moment` starts one from a
  template.
- **Films: several graphics on one timeline.** A film file (`{ "volito": 1, "scenes": [...] }`) renders as one video
  with one sound track. Full-frame scenes follow one another and overlays ride on top; a `start` is seconds or a
  place on another scene (`"hook"`, `"hook - 0.4"`, `"turn.start + 1.2"`, `"prev"`); `track`, `from`, `rate` and
  `duration` layer, offset, speed and cut a scene. Transitions the film draws itself — `cut`, `fade`, `flash`,
  `wipe`, `push`, `slide`, `iris`, `zoom` — or any item of the transitions pack laid over the cut; the outgoing
  scene holds its last frame under the incoming one. `volito film <item>…` starts a film from moments with their
  slots written out, and every command takes the file: `validate` (shape, each scene's props, the timeline, and
  any slot still on the example its moment ships with), `timeline`, `sheet` (every scene and transition), `still`,
  `check`, `render` (mp4 by default; `--sound` places every scene's own cues at film time over an optional bed).
  `volito schema film` prints its JSON Schema. A film with one scene draws the same frames as the graphic alone.
  MCP: `motion_film`. Node: `loadFilm`, `validateFilm`, `openFilm`, `filmFrame`, `renderFilm`, `renderFilmSheet`,
  `filmFrom`, `resolveTimeline`.
- **A layout audit in `volito check`.** The check now measures the frames themselves, on the frame's own SVG
  (transforms, clips and nested viewports followed; every line's real ink box from the font files), at moments
  where the picture holds still: `text_off_centre` (a label high or low in its pill, button or box),
  `text_off_line` (an icon not level with its text), `uneven_padding`, `text_past_edge`, `text_clipped`,
  `text_off_frame`, `text_overlap`, `text_covered` (letters under a shape drawn after them), `low_contrast`
  (WCAG, measured on the pixels really behind the text), `bare_on_video` (an overlay laid on a bright and a dark
  stand-in frame: words either would swallow) and `text_small`. Warnings are what a viewer would notice; notes
  are worth a look. `--strict-layout` makes warnings errors, `--no-layout` skips it, and an item that breaks a
  rule on purpose lists it in `item.json` (`"audit": { "allow": [...] }`). Node: `auditProgram`, `auditLayout`,
  `readFrame`. Every graphic in the library passes with no warning at every aspect, and a test keeps it so.
- **Text centred by measurement.** The kit knows each bundled face's capital height and x-height (measured from
  the font files; a test compares them), and gives every program `midY($, font, cy)`, `capTopY`, `capSize`,
  `stackY($, fonts, gap, cy)` and `textMid($, str, { cy })`. `$.chip` and `$.button` centre their labels on the
  capitals in any face. About 190 labels across the packs that were set by eye — and sat a few pixels high or
  low depending on the brand's face — are now centred: leaderboard, versus, agenda, chat, notifications, slot,
  stream, word-swap, bell, name tags, steps, bubble, flipboard, karaoke and more.
- **Colour that reads.** `readable($, color, ground)`, `pickReadable`, `contrastOf` in the kit; `$.on(fill)` keeps
  its choice only when it reads (3:1), accent-coloured text too pale or too dark for the brand's ground is moved
  just far enough, and `$.c.mute` reaches 4.5:1 on mid-tone grounds.
- **Type on video.** `videoColors($)` gives the brand's colours as they read on footage (a deep accent lifted, a
  near-black one swapped, plus `text` and `shade`), and `videoShadow($, size)` the shadow bare words carry there. Every caption uses it: in the captions pack's own style the
  emphasised word was near-black on the video, and with a dark-blue brand it was close to it; it is now always a
  colour dark footage cannot swallow. Captions carry that shadow (tight, dark, sized to the type, and no dearer
  to draw than the card shadow it replaces) so white words hold on bright footage. `promo/cta` and
  `social/milestone` no longer set dark type straight on the video; `social/story` has the dark fall at its top
  and bottom that the apps draw; `social/live-chat`, `cursors/drag-drop`, `effects/chromatic`, `effects/warp`
  and `captions/crawl` got a plate, a shadow or a stronger band.
- **Motion blur and ranges.** `--motion-blur` (`--shutter`, `--blur-samples`; `motionBlur` in the API, MCP and
  film files) averages sub-frames across a shutter: fast movers and transitions streak, and a frame that does
  not move is drawn once and stays byte-identical. `--from` / `--to` render a stretch of a graphic or a film.
- **Search.** `volito search <words>` (MCP `motion_search`) ranks every graphic and moment against a description:
  words are stemmed, matched with their relatives (stat finds number, counter, metric) and weighed by how rare
  they are; `volito list <words>` falls back to it when nothing matches exactly.
- **Styles.** Two film styles, `premiere` (dark) and `matinee` (light). `premiere` is the default for a graphic
  with no style of its own; `ember` still resolves by name but is no longer offered or used as a default (the 3D
  and broadcast packs moved to `premiere`).
- Fixed in the packs: `promo/launch`'s sticker sat over the last letter of the name (it now sits off the corner,
  and the block is fitted to the safe area); `data/kpi-grid` set each tile's figure at its own size (one size
  now, long figures abbreviated: 1.24M); `3d/iso-blocks` blocks stood in front of one another (a shallower angle
  and a wider step, quiet blocks with one in the accent); `essentials/title-card`'s outlined chapter numeral ran
  through the subtitle (a soft watermark now); `effects/glass` frosts with the ground colour; 3D words no longer
  lose letters when a prop changes their text (glyph subsets cover printable ASCII).

## 0.5.0 — 2026-12-02

- **three.js in Volito.** A `three` library (three.js r187 core, MIT) comes with any program that uses `THREE`: build a
  scene with the real three.js API in `setup($)`, move it by `t`, and `renderThree($, scene, camera, opts)` draws it.
  By default it is drawn as SVG in the sandbox — every triangle clipped at the near plane, culled, lit with three.js's
  own light maths (physical units; Lambert, Blinn-Phong, GGX), Gouraud-shaded with one gradient per triangle, fogged,
  tone mapped and sorted far to near — so it renders with no GPU, the same on every machine, and plays live in
  `<volito-player>`. Flat floors and walls are drawn first and take soft shadows from `castShadow` meshes (directional,
  point and spot lights; `ShadowMaterial` works); InstancedMesh, multi-material groups, vertex colours, lines
  (GridHelper, EdgesGeometry, wireframes), points and three.js's AnimationMixer (`mixer.setTime(t)`) all draw.
  `threeText($, str, opts)` extrudes text in the brand's faces, `threeImage($, name)` puts one of the graphic's
  pictures on a mesh (mapped per triangle, split where perspective bends it), `threeToScreen` places labels over it.
- **The WebGL route:** `--three webgl` (or `gpu`, MCP `three`, `VOLITO_THREE`) hands each scene to three.js's own
  `WebGLRenderer` in headless Chrome over the DevTools pipe — shadow maps, per-pixel PBR, `environment: "room"`,
  anti-aliasing — and lays the picture into the frame where `renderThree` was called. `webgl` uses SwiftShader
  (byte-identical frames run to run); `gpu` the graphics card. Geometry is sent once per render, then only what
  moves. `volito doctor` reports the Chrome it found. Film passes for that route: `shadowType: "vsm"` (soft
  shadows, `light.shadow.radius`) and `post: { ao, dof, bloom }` (three.js's GTAO, bokeh depth of field and bloom,
  each `true` or its own settings); put the backdrop in `scene.background` when you use them.
- A program you write can take pictures: `--image name=path` (CLI) or `images: { name: path }` (MCP, with `code`)
  for `$.image(name, …)` or `threeImage($, name)` — before, a bare `.js` program dropped them ("unknown prop").
- `<volito-player>` fetches big libraries (three) from `dist/libs/` only when a program uses them; the registry
  stays the size it was.
- Caption looks for editors. An editor that keeps captions as a track of cues (each cue's words, edited and
  translated there) can now draw that track with a captions item: build it with the words and `cues`
  (`[{ s, e }]`, clip seconds; Node and browser API) and the item shows one cue at a time, on screen exactly while
  the cue is, never putting words of two cues together; a cue longer than the look holds is shown in parts, and
  words said in no cue are not captioned. Without `cues` nothing changes.
- 62 of the 67 captions items are marked `captionLook: true` in their manifest (and `describeItem` says so). Left
  out: `stacked`, `lyrics`, `messages` and `crawl`, which show several cues at once by design, and
  `camera-follow`, which costs about 80 ms a frame at 1080 × 1920.
- `CAPTION_FRAME_MS` (25 ms): the speed budget a caption look keeps, a 1080 × 1920 frame (its program and resvg)
  on one core; `captionFrameCost(item, opts)` measures it. The captions tests hold every caption look to it
  (skipped on CI, whose shared machines are not the measure). Measured on an M-series Mac: medians 1–23 ms.
- `cueData` and `MAX_CUES` (400): the cues as the pack's helpers read them (`$.data.__cues`), valid, in order, bounded.
- `MOTION_KIT_CODE` is exported (Node and browser): the kit's source, for a host that runs items in its own sandbox
  (MONARC PRO puts it in front of a caption look's code).
- Fix: a render no longer dies when a faded, clipped, masked, filtered or blended part of a graphic leaves the frame.
  resvg 2.6.2 (and the 2.7 alphas) abort the whole process — "fatal runtime error: failed to initiate panic" —
  on an element that needs a layer of its own (opacity below 1, clip-path, mask, filter, mix-blend-mode,
  isolation) and lies wholly off the canvas; confetti fading as it falls out of the frame was enough. Before
  rasterising, Volito now cuts such elements out (they draw nothing): bounds follow nested transforms, path curves
  and arcs, stroke, text size and length, and a filter's own region, so a shadow thrown onto the canvas keeps its
  element; anything it cannot bound (use, a nested svg, CSS transforms) is left alone.


## 0.4.0 — 2026-11-08

- A captions pack, timed to the voice from a transcript (`--words`, Whisper JSON or `[{w, s, e}]`):
  `captions/camera-follow` writes each sentence across a canvas far bigger than the frame while a camera
  follows the words — every word a step bigger with the camera pulling back to keep it the same size, or
  lines of text the camera glides along — with motion blur on its moves and a pull-back to show each
  sentence whole; `captions/karaoke` shows a line or two with the spoken word lit by a sliding pill, the
  accent colour or an underline; `captions/pop` lands a few big words at a time; `captions/subtitles` sets
  clean, balanced two-line subtitles on a box or a shadow; and fifty-three more styles — `marker` (a highlighter
  swipes under each word and stays lit), `neon-tubes` (unlit tubes that flicker on with a glow), `scramble`
  (scrambled characters settle into the word), `slam` (one huge word at a time from alternating sides with
  motion blur), `typed` (letters across the spoken time, a blinking caret), `editorial` (key words far
  bigger in the accent face), `stacked` (lines stacking up, older ones shrinking and fading), `blur-in` (calm
  blur-to-sharp rise), `gradient-fill` (gradient-filled words with an elastic bounce), `wipe-on` (each word wiped on
  behind an accent edge), `rgb-split` (RGB split, jitter and a torn slice as each word lands), `burst` (particle
  bursts on the key words), `boxes` (every word on its own block), `sticker` (die-cut white borders, slapped on
  at a tilt), `focus-pull` (the spoken word sharp, the rest blurred), `wave` (letters rise and ride a wave),
  `outline` (hollow words that fill as they are said), `bubble` (speech bubbles that alternate sides),
  `crawl` (a news crawl with the spoken word at the reading point), `extrude` (retro 3D words),
  `two-tone` (each word split white over accent), `drop` (words fall and bounce onto the line), `punch-in`
  (phrases zoom in out of a blur), `flipboard` (split-flap tiles that flip to each letter), `progress` (a bar
  that fills with the voice), `lyrics` (the sung line big in the middle, the view scrolling), `messages` (a chat
  thread taking turns), `striped` (moving stripes in the brand's accents), `icons` (an icon pops above words
  that have one) and `scribble` (handwritten, key words underlined or circled); 23 social caption looks
  on a shared look engine — line styles (`index-card`, `weight-shift`, `italic-aside`, `tile-step`, `soft-rise`,
  `ember-caps`, `aura-caps`, `tape-bars`, `punch-outline`, `wide-pair`, `signed-line`, `spaced-serif`,
  `night-script`) and lockups built around each phrase's key word (`headline-word`, `flare-word`, `zine-stack`,
  `type-medley`, `tube-light`, `tide-poster`, `block-justify`, `circled-word`, `notebook`, `loop-script`); and ten
  script captions — `pen-write` (a signature script written on as it is said, a glowing nib leading), `cursive-neon`
  (script neon tubes that buzz on, words still to come in dark glass), `groovy-script` (seventies script with
  stacked offset shadows), `script-sandwich` (a huge formal script key word between spaced capitals and fine rules),
  `swash-mark` (the key word in script on a paint swash), `vow-script` (fine lowercase script out of a soft blur over
  a hairline rule), `brush-ribbon` (brush script on a ragged painted ribbon), `script-fill` (outlined script that
  fills as it is said), `doodle-script` (handwriting with scribbled underlines and sparks) and `script-duet` (every
  other word in script) — each in its own colours or, with `palette: brand`, the brand's accents: 67 styles in all. Each takes the
  transcript's own words, or `text`
  timed to it (or paced evenly without one), with *starred* or listed accent words, in the brand's faces.
  The item category list gains `captions`.
- Thirty more items in six packs, and a redesign of the ones that looked thin. Essentials: `chapter`,
  `logo-wall`, `progress-bar`, `before-after`, `agenda`. Data: `heatmap`, `gauge`, `kpi-grid`, `waffle`,
  `leaderboard`. Social: `poll`, `milestone`, `story`, `live-chat`, `joined`. Annotate: `bracket`, `box-label`,
  `cursor`, `measure`, `check`. Type: `slot`, `outline-draw`, `flex`, `shimmer`, `stream`. Backdrops: `halftone`,
  `waves`, `orbits`, `dot-grid`, `paper-cut`. `data/world-map` is now a full choropleth (one colour scale from a
  pale tint to the accent, countries filling west to east, a gradient legend, `subtitle` and `source`, and a ranked
  list under the map on tall frames); `data/timeline` puts each milestone on a card and lights the newest;
  `data/flight` marks the destination from the start and ends on a boarding-pass card; `essentials/end-card`
  draws designed tiles when no pictures are given; `backdrops/starfield` and `backdrops/bokeh` use the accents
  (not ink) on light grounds.
- A pack's `style` is now the default for its items, as `pack.json` always said (items were shown in the
  engine's default, ember, unless a style was passed). Essentials, Data, Social, Annotate, Type and Backdrops
  default to light styles: studio, cream, pastel, candy, pop and memphis. Pass `--style` for any other.
- Two new packs. `carousels/…`: `ring-carousel` (cards round a ring, sized by depth, swinging card to card),
  `orbit-carousel` (cards orbiting a title), `path-carousel` (a conveyor along an S-curve), `text-ring` (words
  set round a circle, a second ring inside turning the other way) and `cover-flow` — each card your picture
  (`image1` … `image8`) or a designed tile in the brand's colours. `cursors/…`: `agent-cursor` (an AI agent's
  cursor whose name tag types each step as it clicks through them), `multiplayer` (several named cursors at once),
  `drag-drop` (a file card carried to a drop zone), `text-select` (an I-beam selection and its toolbar) and
  `context-menu` (a right-click menu, an item chosen). And `3d/exploded-stack` (isometric layers that spread apart
  with labels, light up in turn and close again), `3d/iso-blocks` (an isometric block chart) and `type/tile-flip`
  (a headline that flips tile by tile to a second one).
- The README's pack image shows all 217 graphics in 15 packs.
- Twelve more bundled faces for them (SIL Open Font License, from Fontsource): Instrument Sans, Instrument Serif
  (with italic), Kaushan Script, Parisienne, Michroma, Great Vibes, Dancing Script, Yellowtail, Mr Dafoe,
  Sacramento, Homemade Apple and Allura.

## 0.3.1 — 2026-11-01

- The MCP server's instructions, which an agent reads before its first call, named only five of the
  twelve packs. They now list every pack the server can render with its item count, read from the
  library (so packs added with `--packs` or `VOLITO_PACKS` are named too), and mention `motion_review`,
  Graphic specs and `motion_validate`.
- The README says which MCP tools take `item`, `code` or `spec` (the preview, still, check, review,
  render and sound tools; not every tool), and its pack image shows all 107 graphics in 12 packs.
- The MCP Registry listing (`io.github.monarcpro/volito`) is published by a GitHub Actions workflow
  with GitHub OIDC once a version is on npm.

## 0.3.0 — 2026-11-01

One-step agent setup, Graphic specs, a review before rendering, interactive states, and two new packs.

- `volito init` sets a project up for coding agents in one step: it adds the Volito MCP server to
  Claude Code's `.mcp.json`, Cursor's `.cursor/mcp.json` and VS Code's `.vscode/mcp.json` (merged,
  never replacing another server; `--force` replaces an existing volito entry), puts the Volito skill
  in `.claude/skills/volito`, and prints the `codex mcp add` line for Codex, whose config is global.
  It picks the agents a project already uses (`--agent` chooses), and `--dry-run` shows the changes.
- `volito doctor` says what is ready: Node, FFmpeg, the encoders behind each format, HEVC with alpha,
  the bundled fonts, and each agent's MCP config and skill, with the fix for anything missing.
- The agent skill moved to `skills/volito/SKILL.md`, where `npx skills add monarcpro/volito` finds it;
  the item template for `volito new` moved to `templates/item`. It gained nine craft references (art
  direction, motion craft, brand, type and layout, voice and timing, self-review, matching a reference,
  writing items, delivery) that an agent loads only when a task needs them.
- Graphic specs: one JSON document for one graphic (`{ "volito": 1, "item": …, "props": …, "style": …,
  "aspect": …, "motion": …, "sound": … }`). Every command takes a spec file in place of an item, with
  command-line options on top. `volito spec <item> [options]` writes one, `volito validate` checks it
  against its item (shape, props, parts, files, aspect, length; unknown fields get a "did you mean"),
  and `volito schema` prints its JSON Schema. The MCP tools take `spec`, and `motion_validate` checks one.
  Node: `parseSpec`, `validateSpec`, `loadSpecFile`, `specToOptions`, `specJsonSchema`.
- `volito review` measures a graphic before anyone renders it: the check at each aspect, when it settles,
  how long it holds still and when it leaves (read from the frames themselves, so it works for any
  program), a warning when the entrance is slow or the hold too short for its words, how much of an
  overlay sits under Instagram Reels', YouTube Shorts' and TikTok's interface at 9:16, and a contact sheet
  per aspect written beside a review.md. The MCP tool `motion_review` returns the sheets as images.
- Interactive states in `<volito-player>`: a graphic's timeline cut into named stretches (enter, idle,
  hover, press, loading, done…), each played once (then held, or handed on to `next`), looped or held,
  with times as seconds or the item's beat names. The `on` attribute maps page events to states
  (`"pointerenter(idle): hover; pointerleave(hover): idle; click: press"`, with optional guards), code sets
  `player.state`, and a `statechange` event reports every change. Items can declare `states` and `on` in
  item.json so they work with no setup; readers who prefer reduced motion see each state's resting frame.
- A new pack, MONARC UI (`ui`): a button that breathes, lifts on hover, presses, spins while it loads and
  lands on a check; a toggle; a like with a rolling count; a loader that succeeds or fails; and a
  notification bell. Each declares its states, plays live in a page and renders to video like any item.
- A new pack, MONARC Effects (`effects`): film grain that re-rolls every film frame, a light leak, a frosted
  glass card over drifting colour, a chromatic split title, a liquid warp title and a neon sign. All are
  SVG filters (turbulence, displacement, blur, colour matrices), so the live player and a render match
  with no GPU.
- `.volito` bundles: `volito bundle spec.json` packs a spec with every file it uses (a DESIGN.md, a
  program, a transcript, images) into one file; every command and MCP tool takes a bundle where it takes a
  spec, and renders it byte for byte the same anywhere.

## 0.2.0 — 2026-10-26

Sound, a web component, and a much faster browser player.

- Sound: every render can carry a stereo track Volito synthesises itself, with no samples. `--sound`
  reads the graphic's motion and gives each move its sound (a spring pops, a move across the frame
  whooshes, letters tick, a slam hits, a glitch zaps); `--bed Dm` lays a pad in a key that ducks under
  hits; `--sound-level` sets the level; `--sound-out file.wav` also writes the track alone for an
  editor's timeline. A program can design its own cues with `function sound($)` beside `frame`
  (17 kinds: whoosh, hit, stamp, pop, tick, click, riser, fall, sub, shimmer, ding, swell, zap, type,
  scratch, tone, chord). ProRes `.mov` carries PCM, MP4 and HEVC carry AAC, WebM Opus or Vorbis; PNG
  and GIF none. New: `volito sound <item>` (the track alone, with its cue list), `renderSoundFile()`
  and the `motion_sound` MCP tool; `renderVideo`, `volito render` and `motion_render` take the sound
  options. Every one of the 96 items has a track; transitions, the wipe, word by word, reactions,
  emphasis and the gradient backdrop got cues of their own. Renders without sound are byte-identical
  to 0.1.x. Example: `examples/volito-intro` (32 cues).
- `<volito-player>`, a web component for any page: `import "volito/player"`, or one
  `<script type="module">` from a CDN (`dist/player.js`, self-contained). Aspect tabs, controls,
  autoplay, loop, playback rate, a play range, posters, events (`ready`, `play`, `pause`, `ended`,
  `timeupdate`, `aspectchange`, `warnings`, `error`), keyboard control and CSS theming. It loads
  near the screen, pauses off screen, and respects reduced motion. Example: `examples/player.html`.
- The browser player embeds only the font faces each frame draws with (matched as CSS matching
  would, in latin plus the scripts its text needs) instead of every face of every family, and
  fetches each font file once for the worker, the frames and 3D glyphs. Across all 96 items: font
  downloads before the first frame 30 files / 1.7 MB → 4 files / 209 KB, each frame's SVG 2.3 MB →
  118 KB, and 18.4 → 3.3 ms per frame, with every frame pixel-identical (`bench/`).
- The MCP server can be listed in the official MCP Registry as `io.github.monarcpro/volito`:
  `package.json` carries `mcpName`, and `server.json` at the repo root describes the server
  (`npx -y volito mcp` over stdio).

## 0.1.1 — 2026-10-26

Security patch: two dependency updates and nothing else. Volito's code, graphics and MCP tools are
unchanged from 0.1.0.

- `@modelcontextprotocol/sdk` 1.30.0 → 1.32.2, for GHSA-6qxp-vccf-f47h, GHSA-22jm-h49p-29qw,
  GHSA-6prh-2h8m-c8cw, GHSA-46jr-4wx8-v453 and GHSA-rvq5-wwqv-78pq. `volito mcp` runs over stdio and
  uses none of the OAuth, HTTP transport, bearer auth or tasks code these cover, but installs no
  longer pull in the affected versions.
- `zod` 4.6.2 → 4.6.7, for GHSA-mrhx-c7xc-m3w5.

## 0.1.0 — 2026-10-24

First release as `volito` (it was first published as `@monarcpro/motion` 0.1.0, now deprecated).

- 96 graphics in 10 packs: Essentials, Broadcast, Social, Data, 3D, Transitions, Annotate, Type,
  Backdrops and Promo.
- 36 brand styles, or your own `DESIGN.md`; 16 animated patterns; 16:9, 9:16, 1:1 and 4:5 from one item.
- The motion kit: 38 moves for any part, eases and springs, idles, hits on beats or spoken words,
  keyframes, moods and seeds.
- Real 3D (extruded type, lit meshes, a globe) and world maps, drawn as SVG with no GPU.
- Renders in Node to ProRes 4444 or HEVC with alpha, WebM, MP4, GIF, PNG frames or SVG.
- CLI (`volito`), Node API, browser player (`volito/browser`) and an MCP server (`volito mcp`) for
  Claude Code, Cursor and other agents.
