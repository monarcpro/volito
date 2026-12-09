import { CUT_KINDS } from "./cuts.js";

/** How motion works — for creators setting it and for code using the kit. */
export const MOTION_GUIDE = `Motion: any part, any move

Every graphic is made of named parts (volito info <item> lists them). Each part enters, may idle
while it holds, may take emphasis hits, and leaves — and every one of those is yours to change:

  in / out      any move (volito moves): rise, slam, wipe, iris, glitch, scramble, typewriter,
                spin, swing, stretch, smear, blur, flip, bounce … An exit plays the move backwards.
  ease          brand, out, inOut, expo, back, elastic, bounce, snappy, punchy, bouncy, calm, wobbly,
                spring(freq, damping), steps(n), cubic(x1,y1,x2,y2)
  from          the side a move comes from (left, right, up, down, up-left …); outFrom for the exit
  dur, delay    seconds; at / outAt replace the item's own times (outAt negative = from the end)
  distance      how far it travels (px at 1080) · intensity 0–2 scales distance, size and rotation
  blur          true: motion blur on the way in and out · origin: the pivot (center, top-left, bottom …)
  idle          a loop while it holds: float, bob, pulse, breathe, wiggle, sway, drift, jitter, spin, heartbeat, shimmer
  emphasis      hits: "pulse@1.2, shake@now, jump@beatName" (a time, a beat, or a spoken word)
  split         text by lines, words or letters · order forward | reverse | center | edges | random · stagger s
  keys          your own keyframes: [{"t":0,"x":-300,"op":0},{"t":0.8,"x":0,"op":1,"ease":"bouncy"}]
                (t in clip seconds, x/y px at 1080, s scale, r degrees, skx, op, blur) — any path you like
  offset        where the part sits, moved from where the item puts it: {"x":40,"y":-20} or "40,-20" (px at 1080,
                the whole time); what dragging a part in an editor sets

Set them per part, or for every part with "*":
  CLI   --motion name.in=typewriter --motion "*.ease=bouncy" --motion plate.out=wipe --motion role.emphasis=pulse@2
  API   { motion: { "*": { ease: "bouncy" }, name: { in: "typewriter" } } }

Or let a mood choreograph it: --mood energetic | elegant | playful | cinematic | glitchy | minimal | retro | kinetic,
and --seed <n> for a new take every number (a seed alone picks a mood too). Your own settings still win.
--speed 2 plays every move twice as fast.

In your own code the same kit is there: const M = motion($, t);
  M.part(name, { at, box: {x,y,w,h}, in, out, … }, ...markup)   a part, posed by its motion
  M.text(name, { ...$.text options, at, in, split, … }, text)    text, whole or by unit
  M.layout(text, textOptions, split) → { units: [{text, x, y, w, h, line, index, box}], box }
  M.progress(name, { at, in, dur, ease }) → { in, out, at, end, outAt }  for things you draw yourself
Give every part a box when you can: wipes, iris, shutter and blinds need it, and moods pick from more moves.`;

/** The libraries and helpers every program can use besides the $ runtime. */
export const LIBRARY_GUIDE = `Libraries: direction, layout, patterns, 3D, three.js and maps

Direction — the director's kit: what a graphic you write is staged with, and how a long piece is put together from scenes. Call it and it comes with your program:
  const D = direct($, t);   // everything below is on D. Times: scene seconds (negative = back from the end). Sizes: canvas px — multiply by D.k.
  Time:    D.seq({ title: 1.2, type: 1.8, send: 0.5 }, 0.2) → { title: 0.2, type: 1.4, send: 3.2, end: 3.7 } (named moments end to end; --beat type=2 moves one)
           D.tween([[0, 0], [0.6, 1, "out"], [3, 1], [3.4, 0, "in"]]) → any value over time: a number, a point or list, a box {x,y,w,h}, a "#hex" colour.
             A key is [time, value, ease]; the ease (linear, in, out, inOut, expo, sine, back, elastic, bounce, the springs snappy / punchy / bouncy /
             gentle / calm, spring(f, d), cubic(x1, y1, x2, y2), steps(n)) is how it ARRIVES at the key. Keys are read in time order.
           D.p(a, b, ease) eased 0–1 through [a, b] · D.stagger(i, n, { each, from: "start" | "end" | "center" | "edges" | "random" }) · D.wave(period, phase) −1…1
  Boxes:   D.frame · D.safe (title-safe) · D.wide / D.tall / D.square · D.box(x, y, w, h) · D.pct(x%, y%, w%, h%) · D.inset(b, mx, my)
           D.cols(b, [5, 7], gap) · D.rows(b, 3, gap) (by weight, or n equal) · D.grid(b, cols, rows, gap) · D.place(b, w, h, ax, ay) · D.fit(b, ratio, "contain" | "cover")
           D.union(a, b, …) · D.center(b) → [x, y] · D.lerpBox(a, b, p)
  Motion:  D.pose({ x, y, s, sx, sy, r, skx, op, blur — each a number or keys —, box + origin | ox, oy (the pivot), clip (a box or keys of boxes), clipR }, ...markup)
           D.morph(fromBox, toBox, p, markup, { stretch }) markup drawn at one box carried to another · D.along(points, p, { smooth }) → [x, y, angle°] on a route
           D.curve(points) → path data · D.part(name, {...}, markup) / D.text(name, {...}, str) = the motion kit's parts (every move, mood and seed; --motion reaches them by name)
  Camera:  const cam = D.camera([{ box, pad } | { zoom, center: [x, y] }, { at, box, pad: 0.05, dur: 1.2, ease: "inOut", drift: 0.006, roll }, …]);
           the first shot is where it starts; each later one starts moving at \`at\` and arrives \`dur\` later. cam.wrap(...markup) draws what it sees;
           what you add outside the wrap rides with the lens. cam.layer(depth 0–1, ...markup) from further back · cam.point([x, y]) · cam.box(b) → on screen
           cam.z, cam.cx, cam.cy, cam.view. A world wider than the frame is fine: draw the wall, move the camera along it.
  Ground:  D.stage({ light: [0.7, 0.3] (or keys of points), depth: "rings" | "grid" | "beams" | "arcs" | "none", tone, strength, reach, rim, vignette })
  Type:    D.headline("Say it. *Cut.*", { box, align, valign, size, lines } | { x, y, anchor }) → { box, size, lines, word("cut") → that word's box,
             draw({ at, in, stagger, dur, distance }), end(at), m } — the biggest size that fits; a *run* in the accent
           D.label(str, { box | x, y, anchor, size }) → { m, box } · D.copy(str, { box, size, lines, align }) → { m, box, draw({ at }) }
           D.count(to, at, dur, { from, dec, prefix, suffix }) · D.typed(str, at, cps) · D.typedEnd(str, at, cps) · D.caret(x, y, h)
  Screen:  D.window(box, { title | url, r, fill }) → { m, body, bar, box } · D.card(box, { r, fill, stroke, shadow }) · D.clip(box, r, ...markup)
           D.image(name, box, o) · D.video(name, box, o) · D.audio(name, o) — media given by name (--media name=path, or the spec's "media"),
             on the scene's clock; o is what $.image / $.video / $.audio take (volito api: Media). D.logo(name, box) · D.tick(at, cx, cy, size) · D.tickBadge(at, cx, cy, r)
           D.cursor([{ at, to: [x, y] }, { at, to: box, press: true, dur }], { scale, hideAt }) → { m, x, y } — it reaches each stop AT its time
           D.ui.field(box, { placeholder, text, typed: at, cps, send, pressAt, focus, wrap }) → { m, button, end }
           D.ui.bubble(str, { x, y, maxW, side: "left" | "right", typed, size }) → { m, box } · D.ui.toast(str, x, y, { detail, tickAt | icon }) → { m, box }
           D.ui.timeline(box, [{ label, clips: [{ from, to, label, kind: "video" | "audio" | "text", image, at }] }], { length, playhead }) → { m, lanes, clip(i, j), x(sec) }
           D.ui.progress(box, p) · D.ui.toggle(box, at) · D.ui.tabs(box, labels, active) · D.ui.key(label, x, y) · D.ui.wave(box, { p, live }) · D.ui.skeleton(box, n)
  Every piece returns its box, so the next thing (a pointer's target, a camera's framing) is measured.
  Scenes:  a long piece (a launch video, an explainer) is ONE program. Each scene is a frame function of its own; D.scenes puts them in order:
             function frame(t, $) { const D = direct($, t); return D.scenes([{ id: "hook", dur: 5, draw: hook }, { id: "ask", dur: 10, draw: ask, in: "zoom" }]); }
             function hook(t, $) { const D = direct($, t); … return D.stage() + …; }   // t starts at 0 and $.dur is the scene's length
           in: how a scene comes in — a name (below), { kind, dur, direction: "left" | "right" | "up" | "down", color: "#hex" | "accent", at: [x, y] }
             or your own (p, going, coming) => markup. It plays over the scene's first moments while the one before holds its last frame, so
             the piece is as long as its scenes together: leave --duration out and it is read from them.
           Inside a scene everything is on its own clock: negative times count back from its end, parts hold to the cut (exit: true plays
             their exits), --beat ask.type=2 moves one scene's named moment, and footage and audio inside it play from the scene's start.
             $.scene → { id, index, count, start, dur, coming, going }. What you draw outside D.scenes stays through every cut.
           D.mix(how, p, going, coming) is the same change between any two pieces of markup inside a scene.
           Transitions: ${CUT_KINDS.join(", ")}
           volito check audits every scene and says how the piece is staged; volito sheet shows every scene and every transition.
  skills/volito/references/directing.md is the guide.

Layout (always there)
  safeArea($) → {x, y, w, h, tall, square, wide}: the title-safe box (on 9:16 it clears the platforms' buttons)
  fitFont($, str, role, size, maxW, extra) → a font in the brand's role, shrunk until str fits maxW
  fitLines($, str, font, maxW, maxSize, minSize, maxLines) → {size, lines, font}: the biggest size that sets in ≤ maxLines
  landOn($, str, fallback, after) → when the first spoken word of str starts (0.08 s early), else fallback
  widest($, lines, font) · avatar($, imageProp, cx, cy, r, {name, fill, ring}) · appIcon($, icon, x, y, size, {fill}) · initials(name)

Alignment (always there) — text placed by measurement, not by eye. $.text's y is the top of an em box; where the
capitals sit in it differs from face to face, so a constant like "cy - size * 0.56" is centred in one brand and
high in the next. These read each face's real capital height:
  midY($, font, cy) → the y that centres a line's capitals on cy (a label in a pill, a number in a badge, text beside an icon)
  textMid($, str, {...text options, cy}) → $.text with its capitals centred on cy
  capTopY($, font, top) → the y that puts the top of the capitals exactly at 'top' (flush with a card's or a picture's edge)
  stackY($, [fontA, fontB, …], gap, cy) → a y for each line of a stack (a name over a role) so the stack is centred on cy
  capSize($, font) → the capitals' height in px · faceMetrics($, family) → {cap, x} in em
  font is {family, size}: what $.font("display") + a size gives you. $.chip and $.button already centre their labels this way.

Colour that reads (always there) — contrast measured as WCAG does:
  readable($, color, ground, min = 4.5) → color, moved toward the brand's ink or paper just far enough to read on ground
      (3 for large type). Use it for accent-coloured text: an accent chosen for fills is often too pale to be type.
  pickReadable([colors], ground, min = 3) → the first that reads there · contrastOf(a, b) → the ratio, 1–21
  $.on(fill) picks ink or paper by the same measure; $.c.mute and accent-coloured $.text are kept readable on the ground.
  volito check reports what still does not line up or read (text_off_centre, text_off_line, text_past_edge, text_overlap,
  text_covered, text_off_frame, text_clipped, low_contrast, bare_on_video): fix those before you look at a frame.

Type on video (always there) — an overlay has no ground of its own, so its bare words must read on any footage:
  videoColors($) → a copy of $.c for words and marks set straight on the video: accent and accent2 kept when a dark frame
      would not swallow them, a deep one lifted toward white just far enough, a near-black one swapped for the brand's
      other colour; plus .text (the light colour to set words in) and .shade (the dark one, for a plate or a shadow).
  videoShadow($, size) → the shadow bare words carry over video (tight, dark, sized to the type, one cheap pass), as the
      attribute for their group: $.g({ extra: videoShadow($, font.size) }, words)
  Rules a caption or a bare title follows: words in videoColors($).text (never $.c.fg, which is dark in a light brand),
  highlights in videoColors($).accent, and something under them — a plate, an outline (stroke + sw), or videoShadow.
  volito check lays every overlay on a bright frame and a dark one and reports bare_on_video for words either would
  swallow; text_covered for letters a later shape hides.

Patterns (always there) — sixteen animated grounds in the brand's colours, pure functions of t:
  $.pattern(t, kind, {box, color, color2, a (strength), scale, speed, angle, at: [x, y], count, seed, r}) → markup
  kinds: dots · plus · graph · hatch · stripes · checker · halftone · dither · waves · rings · mesh · confetti · bauhaus · tiles · pills · sunburst
  A style whose texture names one draws it on every $.panel / $.texture ground. confetti, bauhaus and pills keep to the edges.

Faces: Inter, Space Grotesk, Space Mono, Poppins, Playfair Display, Montserrat, Anton, Outfit, Gabarito, Caveat, Press Start 2P,
  Permanent Marker, Patrick Hand, Fredoka, IM Fell English, Bebas Neue, DM Serif Display, Archivo Black, Syne, Unbounded,
  Righteous, Orbitron, Pacifico, Fraunces, Bricolage Grotesque — name them "Family:weight" (e.g. "Fraunces:900", "Syne:800").

3D — real depth, light and a camera, drawn as SVG paths (no GPU). Call it and the library comes with your program:
  const S = scene3d($, { camera: { fov: 35, distance, yaw, pitch, roll, target: [x, y, z], x, y }, light: { dir: [x, y, z], ambient, spec, shine } });
  Coordinates: x right, y down, z away from you, px at the target's depth (z = 0 draws at 1 px per unit by default).
  Meshes: S.text(str, {face: $.font("display"), size, depth, color, side, back, anchor, ls, each: (i, n, ch) => ({rotate, offset, scale, hide})})
          S.box(w, h, d, {color, side, back, radius}) · S.card(w, h, {depth, radius, color, back}) · S.disc(r, d, {...})
          S.shape(loops | "M… path data", depth, {scale, color, side}) · S.sphere(r, {color}) (smooth) or {colorAt(lat, lon)}
  Place: S.add(mesh, {position, rotate: [x°, y°, z°], scale, parent: {position, rotate, parent}, opacity, flat, decal, twoSided})
          — parent moves text with the card it is printed on; decal draws it over that card's face.
  Also: S.line(points3d, {stroke, width}) · S.at(point3d, (x, y, scale) => markup) flat labels at 3D points · S.project(p) → {x, y, z, s}
        S.measure(str, {face, size}) · S.clip(poly, normal, point)
  Finish with: return S.render();   3D text uses the brand's display face (an item lists others in "faces3d").

three.js (r187) — write the scene with the real three.js API; use THREE and the library comes with your program.
  Build it once in setup($) (scene, camera, lights, meshes; return them), move things by t in frame, then draw:
  renderThree($, scene, camera, { box, background, shadows, shading: "smooth" | "flat", toneMapping: "aces" | "neutral", exposure, environment: "room", lineWidth })
    → markup; the camera's aspect follows the box (the whole frame by default), so one scene fits every aspect.
  Everything in three.js core is there (geometries incl. TorusKnot/Extrude/Lathe/Tube, Edges, Instanced meshes, Basic/Lambert/Phong/
  Standard/Physical/Normal/Toon/Shadow materials, every light, Fog, groups, curves, maths, AnimationMixer — sample it with mixer.setTime(t)).
  No loaders that fetch (no network), no custom shaders.
  threeText($, "WORD", { face: $.font("display"), size, depth, bevel, anchor }) → ExtrudeGeometry in the brand's faces (centred)
  threeImage($, name) → a texture of one of the graphic's pictures (an image prop, or --image name=path) for material.map
  threeToScreen($, camera, point) → {x, y, depth, visible}: draw labels and callouts over the 3D with $.text, M.part, …
  Colours: new THREE.Color($.c.accent). Shadows: light.castShadow + mesh.castShadow, onto a flat mesh with receiveShadow
  (a floor or wall; ShadowMaterial for a shadow on its own). Light units are three.js's (DirectionalLight 2–3, AmbientLight 0.4–1).
  SVG route: light and fog are worked out at triangle corners, so give big planes segments (PlaneGeometry(40, 40, 32, 32)).
  How it is drawn: as SVG in the sandbox (default: smooth-shaded triangles, no GPU, same pixels everywhere), or with
  three.js's WebGLRenderer in headless Chrome when rendered with --three webgl (shadow maps, per-pixel PBR, environment light).
  WebGL only: shadowType: "vsm" (soft, light.shadow.radius) and post: { ao: { radius, intensity }, dof: { focus, aperture, maxblur },
  bloom: { strength, radius, threshold } } — film passes (GTAO, bokeh, bloom); put the backdrop in the scene (scene.background) when you use them.

Maps (Natural Earth, 177 countries). Call one and the library comes with your program:
  worldFind("India" | "UK" | "USA" | 356) → {name, id, c: [lon, lat], rings}
  const m = worldMap($, { x, y, w, h, center: [lon, lat], zoom });  m.path(country | name) → path data · m.project(lon, lat) → [x, y]
        m.countries · m.outline (the map's edge) · m.clipId() (clip to it) · m.ring(points)
  worldGlobe(S, { r, spin, tilt, colorOf: (country) => colour }) countries on a 3D globe · worldOnSphere(lon, lat, r, spin, tilt) → a 3D point

One country's regions: "us" (50 states and DC, Albers USA, Alaska and Hawaii set below the south-west), "spain"
(autonomous communities, the Canary Islands in a box off the south-west; credit "© Instituto Geográfico Nacional") and
"india" (28 states and 8 union territories with India's official boundaries; credit "© DataMeet India community"):
  const m = regionMap($, "us" | "spain" | "india", { x, y, w, h });  m.regions → [{name, code ("TX", "MH"), id}] · m.path(region | "Texas" | "TX") → path data
        m.center(region | name) → [x, y] label point · m.project(lon, lat) → [x, y] (cities, routes) · m.box · m.inset · m.credit
  regionFind("us", "CA") → a region · regionTiles() → [{code, name, col, row}] the states as equal tiles (odd rows half a step right)`;

/** Footage, pictures and audio in a graphic — what `volito api` and the MCP motion_api tool print after the libraries. */
export const MEDIA_GUIDE = `Media: footage, pictures and audio — graded, cut out, with effects

A graphic draws media it is given by name: --media clip=talk.mp4 (repeat it), "media" in a spec, or media in the
Node API (render(item, { media: { clip: "talk.mp4" } })). Pictures (PNG, JPEG, WebP, GIF, SVG, and what FFmpeg
reads), footage (MP4, MOV, WebM, MKV; ProRes 4444 and WebM keep their alpha), audio (WAV, MP3, AAC, M4A, FLAC, OGG,
Opus) and colour LUTs (.cube). Files, URLs or data: URLs. A frame stays a pure function of t: footage is decoded
frame-exact for the frame asked for, and a render mixes the sound every frame asked for.

  $.mediaInfo(name) → { kind: "image" | "video" | "audio" | "lut", width, height, duration, fps, audio, alpha } or null
  $.image(name, x, y, w, h, o)   a picture in a box
  $.video(name, x, y, w, h, o)   footage in a box at this frame, and its sound
  $.audio(name, o)               sound alone (returns ""; it plays in the render)
  $.layer(o, ...markup)          any markup with a grade, effects or a key (o.box the region, the canvas by default; o.op, o.blend)
  D.image / D.video / D.audio    the same, placed in a box of the director's kit, on the scene's clock inside D.scenes

Time (video and audio; on the scene's clock inside D.scenes, else the graphic's)
  from: 2         starts playing 2 s in. Before that a video shows its first frame, silent: draw it when it should be seen
  start: 1.5      from 1.5 s into the source · end: 6 stops there (a video holds the frame before 6 s) · loop: true goes round
  rate: 2         twice as fast (0.0625–16; sound keeps its pitch) · reverse: true · until: 8 stops at 8 s on the clock
  time: 3.2       the source's frame at 3.2 s outright: a still, or a remap of your own (time: 1 + t * 0.25); silent
  Footage plays on through a D.scenes transition: the going scene's video keeps moving while the next one comes in.
Sound (video and audio)
  volume: 0.8 (0–4), or a function of the seconds it has played: volume: (s) => Math.min(1, s / 2) · muted: true
  fadeIn: 0.5 · fadeOut: 1 (before its end, or its until) · pitch: -3 (semitones)
  A render mixes it all sample-exact (a loop joins seamlessly) into MP4, MOV and WebM (not GIF or PNG frames), held
  under full scale by a limiter only when it would clip. Soundtracks under the whole graphic: --audio music.mp3
  (--audio-volume, --audio-fade, --audio-start, --audio-loop) or "audio": [{ "src": "music.mp3", "volume": 0.6,
  "fadeOut": 2, "loop": true }] in a spec. --audio-out mix.wav writes the mix alone · --mute renders silent.
  --duration clip (a media name) makes the graphic as long as that footage or audio.
Placing (image, video)
  fit: "cover" (default) | "contain" | "fill" · focus: [0.5, 0.3] (what stays in view when cropped) · zoom: 1.2 (in
  from the focus — animate it for a push-in) · flip: "x" | "y" · r: 24 (corners) · op · blend: "multiply" | "screen"
  | "overlay" | … · quality: 2 (decoded sharper than its box, for a close zoom)
Colour (image, video, layer): grade: "teal-orange", or { preset, ...any of these } — one filter, no extra pass
  presets: teal-orange, warm, cool, film, vintage, noir, mono, sepia, bleach, vivid, matte, night, sunset, neon, brand
  exposure (stops) · temperature, tint (−1…1) · contrast, saturation, vibrance (−1…1) · hue (degrees) · brightness
  shadows, highlights, blacks, whites, fade · levels: { in: [0.04, 0.96], gamma: 1.1, out: [0, 1] }
  lift / gamma / gain: [r, g, b] · curves: { master: [[0, 0], [0.25, 0.2], [0.75, 0.82], [1, 1]], r, g, b }
  mixer: 3×3 · sepia, mono, invert (0–1) · keep: "red" or { hue: "red" | 0 | "#d02b2b", range: 30, softness: 1 } greys
  every colour but those within range degrees of that hue
  duotone: [shadowHex, lightHex] · amount: 0.6 (how much of the grade; 1 is all of it)
  lut: "name" (a .cube given as media; lutMix: 0.7) — pictures and footage
Effects (image, video, layer): fx: "grain", or a list in order: ["blur(6)", "vignette"], [{ type: "bloom", amount: 0.8 }]
  blur (px) · sharpen · bloom / glow · grain / noise (moves every frame) · rgbSplit / chroma (px) · glitch · halftone
  (dot px) · dither · posterize (levels) · pixelate (block px) · vignette · scanlines · wash
Cutting out (image, video)
  cutout: true         the subject lifted off its background (Apple Vision, on macOS: people, animals, things;
                       VOLITO_CUTOUT=person for people only) · cutout: "background" everything but the subject
                       feather: 2 (px) · choke: 0.3 (pulls the edge in; negative spreads it)
  key: "green" | "blue" | "#2bd14a" | { color, threshold: 0.08, softness: 0.16, spill: 1 }   a coloured screen
  matte: "name"        another picture's or footage's light says what shows (its alpha, when it has one);
                       { src: "name", invert, choke, feather }
  Anywhere: volito cutout talk.mp4 → talk-cutout.mov (ProRes 4444 with alpha, its sound kept) · --matte writes the
  matte (.mp4) · --key green keys a screen. The matte is then matte: "name" on any machine.
In the browser (volito/browser, <volito-player>)
  The same program plays with the same media: new MotionPlayer(item, { media: { clip: "talk.mp4" | aFile }, audio,
  durationFrom: "clip" }), or a spec's media and audio on the element. Pictures and paused footage are the frame a
  render draws; playing footage runs along with the clock, and the sound plays live (muted, volume). Grades, LUTs,
  effects, key and matte are the render's. A media URL on another site needs CORS (Access-Control-Allow-Origin).
  What a page cannot do: find the subject (cutout: true shows what is under it, so cut it out once with volito
  cutout and give the matte), play sound backwards or pitched (silent / at its own pitch).

Examples
  // A title behind the speaker: the footage, the words, then the same footage cut out over them.
  function frame(t, $) {
    const v = { grade: "teal-orange", zoom: 1 + t * 0.01, focus: [0.5, 0.35] };
    return $.video("talk", 0, 0, $.W, $.H, v)
      + $.text("BUILD", { x: $.W / 2, y: $.H * 0.3, size: 360, weight: 900, anchor: "middle", fill: $.c.accent })
      + $.video("talk", 0, 0, $.W, $.H, { ...v, cutout: true, muted: true });
  }
  // A picture in a card with a look, and a soundtrack that fades out with the graphic.
  function frame(t, $) {
    $.audio("music", { volume: 0.5, fadeIn: 1, fadeOut: 2, until: $.dur });
    return $.image("photo", 120, 120, 840, 1180, { r: 32, grade: "film", fx: ["grain", "vignette"], zoom: 1.05 + 0.03 * t });
  }`;

/** How Volito items and packs are written — what `volito guide` and the MCP motion_api tool print after the API. */
export const AUTHORING_GUIDE = `Writing Volito graphics

A graphic is a program: plain JavaScript that defines function frame(t, $) and returns the SVG markup of
one frame (no <svg> root). It is a pure function of t — any frame can be drawn alone, in any order — so it
renders the same in MONARC PRO, in a browser and from this CLI.

Props and moments
  An item's props arrive as $.data (const p = $.data; p.name, p.role …). Never hard-code text a creator
  would change: make it a prop with a default and a maxLength the design can hold.
  Named moments come from $.beat(name, fallback). Pack items read "in" (when the entrance starts) and
  "out" (when the exit starts) so a creator can move them: --beat in=0.4 --beat out=-0.6.
  When words are given (a transcript), land each element 0.04–0.12 s before the word that says it:
  $.words.length ? $.atOr(firstWord, fallback) : fallback. Without words, use the beats.

Parts
  Draw each element through the motion kit (const M = motion($, t)) as a named part, with the item's own
  motion as defaults: M.part("plate", { at, in: "wipe", box }, markup), M.text("name", { ...font, at, in: "rise" }, text).
  List the parts in item.json ("parts": { "plate": "the card" }) so creators know what they can move.
  Backgrounds (scrims, panels) pass vary: false so a mood leaves them still.

Shape of a good item
  - Enter in the first ~0.8 s, hold, leave in the last ~0.4 s (or hold to the end when out ≥ duration).
  - Lay out from $.W, $.H and scale every size by $.k (= min(W, H) / 1080): one design fits 16:9, 9:16, 1:1, 4:5.
  - Keep text inside the title-safe area: ~5% of the width at the sides on 16:9; on 9:16 leave ~13% at the
    top and ~22% at the bottom for platform UI (captions, buttons).
  - Size text to fit: measure it ($.measure) and shrink the size until it fits the box it owns; wrap long
    text with maxW. The check reports any line that runs off the frame.
  - Colour comes from the brand: $.c.bg / $.c.fg for ground and text, $.c.accent for the one thing that
    matters, $.c.accent2 for markers, $.c.surface for cards. Faces from $.font("display" | "text" | "mono").
    $.case(str) applies the brand's case. Never invent colours — a creator's DESIGN.md re-skins the item.
  - overlay items draw nothing behind themselves (footage shows through); put a $.scrim under text that sits
    on footage. full items draw their own ground with $.panel(t, { box: { x: 0, y: 0, w: $.W, h: $.H } }).
  - Escape any text you put in raw markup with $.esc(); $.text, $.chip and friends escape for you.

An item on disk
  my-item/item.json   { "id": "my-item", "name": "…", "description": "…", "category": "title",
                        "placement": "overlay" | "full", "duration": { "default": 5, "min": 2, "max": 20 },
                        "aspects": ["16:9", "9:16", "1:1", "4:5"],
                        "props": { "title": { "type": "text", "default": "Hello", "maxLength": 28 } },
                        "beats": { "in": 0.15, "out": -0.45 } }
  my-item/frame.js    function frame(t, $) { const p = $.data; … return svg; }
  Prop types: text, longtext (line breaks kept), number (min, max, step), boolean, choice (options),
  color (#hex, "" = the brand's), list (rows of text, or of {field: "text" | "number"}; maxItems),
  image (a path or URL the caller loads; draw it with $.image(propName, x, y, w, h)), icon (an icon name).

A pack
  my-pack/pack.json   { "format": 1, "id": "my-pack", "name": "…", "version": "1.0.0", "description": "…",
                        "author": "…", "license": "…", "style": "ember", "shared": "shared.js",
                        "items": ["my-item", …] }
  my-pack/shared.js   helpers prepended to every item's code (function declarations only).
  Load extra packs with --packs <dir> or VOLITO_PACKS=<dir>.

The loop
  volito new my-item          a template to start from
  volito check ./my-item      errors and warnings at every aspect
  volito sheet ./my-item      frames across time in one PNG — look at it
  volito render ./my-item --format mov
  Agents: motion_check, then motion_preview, fix what you see, then motion_render.`;
