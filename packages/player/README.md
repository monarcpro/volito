# @monarcpro/volito-player

`<volito-player>`: [Volito](https://volito.dev) motion graphics and Graphic specs playing live in any web
page. One self-contained ES module with no dependencies: each graphic runs in a sandboxed Web Worker
and draws through the same SVG path a render uses, so what plays on the page is what renders.

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@monarcpro/volito-player"></script>

<volito-player item="essentials/lower-third"
  props='{"name":"Ada Lovelace","role":"First programmer"}'
  brand="cobalt" aspects="all" controls autoplay loop></volito-player>
```

Or from npm, in a bundled app:

```bash
npm install @monarcpro/volito-player
```

```js
import "@monarcpro/volito-player"; // registers <volito-player>
```

Docs: [volito.dev/docs/player](https://volito.dev/docs/player)

This is the same element as `volito/player` in the [`volito`](https://www.npmjs.com/package/volito) package,
on its own: a page that only plays graphics does not need volito's renderer, CLI and MCP server.

## What it plays

| Say it with | It plays |
| --- | --- |
| `item="pack/id"` (+ `props`, `brand`, `aspect` …) | one graphic from the catalog |
| the `program` property | your own `function frame(t, $) { … }` |
| the `spec` property | a whole Graphic spec: `{ volito: 1, item, props, style, aspect, motion … }` |

```js
const player = document.querySelector("volito-player");
player.spec = { volito: 1, item: "essentials/lower-third", props: { name: "Grace Hopper" }, style: "riso", aspect: "9:16" };
```

Setting `spec` again with the same graphic rebuilds it in place, which is what makes it a live preview for an
editor ([`@monarcpro/volito-sdk`](https://www.npmjs.com/package/@monarcpro/volito-sdk) drives it with
`playerPreview`).

A long piece is a program too: one made of scenes (the director's kit's `D.scenes`) plays at the length of its
scenes, and `player.player.scenes` lists them. Film files were archived in 0.9.0:
`@monarcpro/volito-player@0.8` still plays them.

## Media

A spec's media plays here too: footage, pictures, audio and `.cube` LUTs by name, and soundtracks under the
graphic.

```js
player.spec = {
  volito: 1,
  code: "function frame(t, $) { return $.video('talk', 0, 0, $.W, $.H, { grade: 'film' }); }",
  media: { talk: "https://cdn.example.com/talk.mp4" },
  audio: [{ src: "music.mp3", volume: 0.4, fadeOut: 2 }],
  duration: "talk", // as long as the footage
};
player.muted = false;
```

Pictures and paused footage are the exact frame a render draws, playing footage runs with the player's clock
and the sound plays live; grades, LUTs, effects, keys and mattes are the render's. Media from another site needs
CORS. Browsers start sound only after the reader has interacted with the page, so a graphic that autoplays plays
its sound after their first click. A page cannot find a subject to cut out (`cutout: true` shows what is under
it): cut the footage out once with `volito cutout --matte` and give the matte.

## Attributes

| Attribute | What it does |
| --- | --- |
| `item` | what plays: `pack/id` or an id |
| `props` | the item's props as JSON |
| `brand` | a built-in style; the `brand` property also takes DESIGN.md text. `accent`, `accent2`, `ink`, `paper`, `mode` override colours |
| `aspect` · `aspects` | the aspect shown (`16:9`, `9:16`, `1:1`, `4:5`, `WIDTHxHEIGHT`) · the tabs to offer (`all` or a list) |
| `duration` `speed` `mood` `seed` `motion` `beats` | as on the volito CLI; `motion` takes `part.setting=value` separated by `;` |
| `muted` · `volume` | no sound · how loud (0–1) |
| `controls` `autoplay` `loop` | play/pause, a scrubber and the time; start when shown; play again at the end |
| `playback-rate` · `range-start` `range-end` | faster or slower · play only `[start, end)` seconds |
| `states` · `state` · `on` | interactive states: named stretches of the timeline and the page events that switch them |
| `poster` · `posters` | an image until the first frame · per-aspect images as JSON |
| `ground` · `background` | behind a transparent graphic: `footage`, `checker`, `none` or a colour · a colour drawn into the frame |
| `base` · `loading` · `resolution` | where `fonts/` and `dist/registry.json` live · `eager` to load at once · the canvas's longest side (1920) |

Properties and methods: `play()`, `pause()`, `seek(t)`, `load()`, `currentTime`, `duration`, `paused`, `ended`,
`ready`, `playbackRate`, `props`, `brand`, `aspect`, `spec`, `program`, `options`, `state`, `muted`, `volume`,
`warnings` and `player` (the `MotionPlayer` underneath; its `mediaInfo` says what each piece of media is). Events, none of which bubble: `ready`, `play`,
`pause`, `ended`, `timeupdate`, `durationchange`, `aspectchange`, `statechange`, `warnings` and `error`.

It loads when it nears the screen, pauses off screen and in a hidden tab, and does not autoplay for readers who
prefer reduced motion. Style it with CSS custom properties (`--volito-accent`, `--volito-stage`,
`--volito-stage-padding`, `--volito-max-height`, `--volito-radius`, `--volito-font`) or `::part()`.

## Fonts and graphics

The element is code only. Fonts and the catalog's graphics load from `base`: the matching `volito` release on
jsDelivr by default. To stay offline or on your own CDN, serve `fonts/` and `dist/registry.json` from the
`volito` package and point `base` at their folder:

```html
<volito-player base="/volito/" item="essentials/headline"></volito-player>
```

## TypeScript and frameworks

Types ship with it (`VolitoPlayer`, `PlayerSpec`, the event map), and `document.querySelector("volito-player")`
is typed. It is a standard custom element, so it works in React 19, Vue, Svelte and plain HTML; in React set
`spec` and `program` through a ref, as you would any property that takes an object.

## Licence

MIT. The graphics it plays come from volito's packs, under the
[MONARC Packs License](https://github.com/monarcpro/volito/blob/main/PACKS-LICENSE.md): free in any video,
personal or commercial; not to be resold as templates. Made by [MONARC STUDIOS](https://monarcpro.app).
