# @monarcpro/volito-sdk

Edit [Volito](https://volito.dev) Graphic specs from code. Open a spec, change it with typed edits or with
operations as data, undo and redo, mirror every change as JSON Patch, save as you go through an adapter, keep a
template's changes as sparse overrides, and show it live in a `<volito-player>`.

Headless and framework-neutral: it runs in browsers, Workers and Node, and never renders. Render with the
[`volito`](https://www.npmjs.com/package/volito) CLI or Node API; play with
[`@monarcpro/volito-player`](https://www.npmjs.com/package/@monarcpro/volito-player).

```bash
npm install @monarcpro/volito-sdk
```

Docs: [volito.dev/docs/sdk](https://volito.dev/docs/sdk) · reference: [volito.dev/docs/sdk/reference](https://volito.dev/docs/sdk/reference)

## Open, edit, save

```js
import { editGraphic } from "@monarcpro/volito-sdk";

const g = editGraphic({
  volito: 1,
  item: "essentials/lower-third",
  props: { name: "Ada Lovelace", role: "Engineer" },
  style: "premiere",
});

g.setProps({ role: "First programmer" });
g.setMotion("name", { in: "typewriter" });
g.set({ aspect: "9:16", duration: 5 });
g.undo();

const json = g.serialize(); // save it, render it with volito, or hand it to a player
```

A Graphic spec is one JSON document that says everything about one graphic: a pack item or your own program,
its words, brand, shape, timing, motion, and the media it draws (footage, pictures, audio, LUTs) with the
soundtracks under it. A long piece (a launch video written as one program of scenes) is a spec too:
`{ "volito": 1, "program": "launch.js", "placement": "full", "media": { … }, "audio": [ … ] }`.

## Edits

| Edit | What it does |
| --- | --- |
| `set({ aspect, duration, fps, width, background, words, beats, mood, seed, speed, mute, render … })` | spec fields; `null` removes one (`duration` also takes a media name: as long as that footage) |
| `setMedia({ talk: "talk.mp4" }, { replace? })` · `setAudio([{ src: "music.mp3", volume: 0.5, fadeOut: 2 }])` | the media a program draws by name (`null` removes one) · the soundtracks under it (`null` none) |
| `setItem(item, props?)` · `setCode(code, placement?)` | what it shows: a pack item, or your own `frame(t, $)` program |
| `setProps(props, { replace? })` | merges props; `null` removes one |
| `setMotion(part, motion, { replace? })` | how one part moves (`"*"` for every part); `null` clears it |
| `setStyle(style)` · `setColors(colors, { replace? })` | the brand |

Reading: `doc` (a frozen snapshot), `toJSON()`, `serialize()`, `validate()`, `getOverrides()`.

## The same edits as data

For an agent, a form or a command palette:

```js
g.dispatch({ type: "setProps", props: { name: "Grace Hopper" } });

g.can({ type: "setGraphic", set: { duration: -1 } });
// { ok: false, reason: "setGraphic would leave the document invalid: duration: Too small: expected number to be >0", issues: [...] }

g.batch(() => {
  g.setStyle("cobalt");
  g.setColors({ accent: "#FF6A3D" });
}, { label: "restyle" }); // one change, one undo step; nothing if it throws
```

An edit that would leave the spec invalid where it was valid throws an `EditError` that says why, and nothing
changes.

## History and patches

```js
g.on("patch", ({ patches, inversePatches, origin }) => sendToTeammates(patches));
g.on("change", ({ doc, origin, label }) => render(doc));
g.undo(); g.redo();                  // origin "undo" / "redo"
g.applyPatches(patchesFromElsewhere); // origin "remote", not in the undo stack
```

`applyPatch(doc, patches)` applies JSON Patch to any document without a session.

## Saving

```js
import { editGraphic } from "@monarcpro/volito-sdk";
import { createFsAdapter } from "@monarcpro/volito-sdk/adapters/fs";

const g = editGraphic(json, { persist: createFsAdapter({ root: "./project" }), persistPath: "launch.volito.json" });
g.on("persist:error", ({ error }) => console.error(error));
g.setProps({ name: "Saved as you type" });
await g.flush(); // before the process ends
```

A burst of edits is one write. The file adapter writes whole files (never half of one) and keeps the last
versions; `createMemoryAdapter()` is the same thing in memory, and an adapter of your own is `{ read, write }`.

## Templates

Keep one spec as a template and store only what each customer changed:

```js
const g = editGraphic(template, {
  overrides: { "props.name": "Sam Rivera", style: "cobalt" },
});
g.setColors({ accent: "#FF6A3D" });
g.getOverrides(); // only the changes, field by field: store these per customer
```

## The library

Edits need nothing else. With the library, the SDK checks items, props, aspects and style names against the
real catalog:

```js
import { editGraphic, loadLibrary } from "@monarcpro/volito-sdk";

const library = await loadLibrary(); // the catalog of the matching volito release, from the CDN
const g = editGraphic(json, { library });
g.validate();  // { ok, errors, warnings }
```

In Node, `libraryFromItems((await import("volito")).library().items)` builds it from the installed package.
`CUT_KINDS` and `CUT_NOTES` name the transitions a program's scenes can come in with, for an editor's menus.

## Live preview

```js
import { editGraphic, playerPreview } from "@monarcpro/volito-sdk";
import "@monarcpro/volito-player";

const g = editGraphic(json, { preview: playerPreview(document.querySelector("volito-player")) });
```

Every change reaches the player once per burst; the player rebuilds the graphic in place.

## Render what you made

Save the spec and run `npx volito render launch.volito.json --out launch.mp4` (the
[`volito`](https://www.npmjs.com/package/volito) package renders; its Node API does the same from code).

## Films

Film files (several graphics on a timeline) and `editFilm` were archived in 0.9.0, with the film format itself:
a long piece is now one program you write. `@monarcpro/volito-sdk@0.8` still edits film files for `volito@0.8`.

## Versions and licence

The SDK is released with `volito`, at the same version. MIT licence; the graphics it names come from
volito's packs, under the [MONARC Packs License](https://github.com/monarcpro/volito/blob/main/PACKS-LICENSE.md).
Made by [MONARC STUDIOS](https://monarcpro.app).
