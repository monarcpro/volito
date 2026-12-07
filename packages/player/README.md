# @monarcpro/volito-player

`<volito-player>`: [Volito](https://volito.dev) motion graphics, Graphic specs and whole films playing live in
any web page. One self-contained ES module with no dependencies: each graphic runs in a sandboxed Web Worker
and draws through the same SVG path a render uses, so what plays on the page is what renders.

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@monarcpro/volito-player"></script>

<volito-player item="essentials/lower-third"
  props='{"name":"Ada Lovelace","role":"First programmer"}'
  brand="cobalt" aspects="all" controls autoplay loop></volito-player>

<volito-player film="/films/launch.film.json" controls></volito-player>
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
| `film="url"` or the `film` property | a film: scenes on one timeline with their transitions |

```js
const player = document.querySelector("volito-player");
player.spec = { volito: 1, item: "essentials/lower-third", props: { name: "Grace Hopper" }, style: "riso", aspect: "9:16" };
player.film = await (await fetch("/films/launch.film.json")).json();
```

Setting `spec` again with the same graphic rebuilds it in place; setting `film` again restarts only the scenes
that changed, which is what makes it a live preview for an editor
([`@monarcpro/volito-sdk`](https://www.npmjs.com/package/@monarcpro/volito-sdk) drives it with `playerPreview`).

A film plays in its own aspect unless you give `aspect` or `aspects` (then every scene is laid out again for it);
`brand` and the colour attributes restyle every scene. Paths inside a film loaded from a URL (program files,
DESIGN.md styles, transcripts, pictures) are fetched from beside it. Films play silent here; a render carries
their sound.

## Attributes

| Attribute | What it does |
| --- | --- |
| `item` · `film` | what plays: `pack/id` or an id · a film's URL |
| `props` | the item's props as JSON |
| `brand` | a built-in style; the `brand` property also takes DESIGN.md text. `accent`, `accent2`, `ink`, `paper`, `mode` override colours |
| `aspect` · `aspects` | the aspect shown (`16:9`, `9:16`, `1:1`, `4:5`, `WIDTHxHEIGHT`) · the tabs to offer (`all` or a list) |
| `duration` `speed` `mood` `seed` `motion` `beats` | as on the volito CLI; `motion` takes `part.setting=value` separated by `;` |
| `controls` `autoplay` `loop` | play/pause, a scrubber and the time; start when shown; play again at the end |
| `playback-rate` · `range-start` `range-end` | faster or slower · play only `[start, end)` seconds |
| `states` · `state` · `on` | interactive states: named stretches of the timeline and the page events that switch them |
| `poster` · `posters` | an image until the first frame · per-aspect images as JSON |
| `ground` · `background` | behind a transparent graphic: `footage`, `checker`, `none` or a colour · a colour drawn into the frame |
| `base` · `loading` · `resolution` | where `fonts/` and `dist/registry.json` live · `eager` to load at once · the canvas's longest side (1920) |

Properties and methods: `play()`, `pause()`, `seek(t)`, `load()`, `currentTime`, `duration`, `paused`, `ended`,
`ready`, `playbackRate`, `props`, `brand`, `aspect`, `spec`, `film`, `program`, `options`, `state`, `warnings`
and `player` (the `MotionPlayer` or `FilmPlayer` underneath). Events, none of which bubble: `ready`, `play`,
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

Types ship with it (`VolitoPlayer`, `PlayerSpec`, `FilmDoc`, the event map), and `document.querySelector("volito-player")`
is typed. It is a standard custom element, so it works in React 19, Vue, Svelte and plain HTML; in React set
`film` and `spec` through a ref, as you would any property that takes an object.

## Licence

MIT. The graphics it plays come from volito's packs, under the
[MONARC Packs License](https://github.com/monarcpro/volito/blob/main/PACKS-LICENSE.md): free in any video,
personal or commercial; not to be resold as templates. Made by [MONARC STUDIOS](https://monarcpro.app).
