# @monarcpro/volito-sdk

Edit [Volito](https://volito.dev) films and Graphic specs from code. Open a document, change it with typed
edits or with operations as data, undo and redo, mirror every change as JSON Patch, save as you go through an
adapter, keep a template's changes as sparse overrides, and show it live in a `<volito-player>`.

Headless and framework-neutral: it runs in browsers, Workers and Node, and never renders. Render with the
[`volito`](https://www.npmjs.com/package/volito) CLI or Node API; play with
[`@monarcpro/volito-player`](https://www.npmjs.com/package/@monarcpro/volito-player).

```bash
npm install @monarcpro/volito-sdk
```

Docs: [volito.dev/docs/sdk](https://volito.dev/docs/sdk) · reference: [volito.dev/docs/sdk/reference](https://volito.dev/docs/sdk/reference)

## Open, edit, save

```js
import { editFilm } from "@monarcpro/volito-sdk";

const film = editFilm({
  volito: 1,
  aspect: "16:9",
  scenes: [
    { id: "hook", item: "moments/question-typed", props: { question: "Still editing by hand?" } },
    { id: "title", item: "essentials/title-card", props: { title: "Meet Volito" }, transition: "push" },
  ],
});

film.setProps("hook", { question: "Still keyframing by hand?" });
const end = film.addScene({ item: "essentials/end-card" }, { after: "title" }); // "end-card"
film.setTransition(end, { kind: "zoom", duration: 0.6 });
film.undo();

const json = film.serialize(); // save it, render it with volito, or hand it to a player
```

Every scene gets an id when a film is opened (the one it has, else `s1`, `s2` … as the timeline already calls
it), and every edit names scenes by id, so reordering never points an edit at the wrong scene. Renaming a scene
rewrites the starts that name it (`"hook - 0.4"`, `"hook.start + 1"`), and removing one that others are placed by
is refused.

## Edits

| Film | What it does |
| --- | --- |
| `set({ aspect, style, colors, transition, sound, fps, width, background, name, render })` | film fields; `null` removes one |
| `addScene(scene, { index \| after \| before })` | adds a scene, returns its id |
| `removeScene(id)` · `moveScene(id, place)` · `duplicateScene(id)` · `renameScene(id, to)` | the list |
| `setScene(id, fields)` | any scene field; `null` removes one |
| `setItem(id, item, props?)` · `setCode(id, code, placement?)` | what the scene shows |
| `setProps(id, props, { replace })` | merged; a `null` prop is removed |
| `setTiming(id, { start, duration, from, rate, track, hold })` | where and how long it plays |
| `setTransition(id \| null, transition)` | how a scene comes in, or the film's default |
| `setMotion(id, part, settings, { replace })` | how one part moves (`"*"` for all) |
| `setStyle(style, id?)` · `setColors(colors, id?)` | the brand, for the film or one scene |

`editGraphic(spec)` opens one Graphic spec with the same session: `set`, `setItem`, `setCode`, `setProps`,
`setMotion`, `setStyle`, `setColors`.

Reading: `doc` (a frozen snapshot), `scenes()`, `scene(id)`, `indexOf(id)`, `find({ item, pack, text, track,
placement, transition, code })`, `referencesTo(id)`, `timeline()`, `duration`, `validate()`,
`sceneAsGraphic(id)`, `serialize()`.

## Operations as data

Each method is one operation an agent or a remote client can send as JSON:

```js
film.dispatch({ type: "setProps", scene: "hook", props: { question: "Why so slow?" } });

film.can({ type: "setTiming", scene: "hook", rate: -1 });
// { ok: false, reason: "setTiming would leave the document invalid: scenes.0.rate: Too small: expected number to be >0", issues: [...] }

film.batch(() => {
  film.setStyle("cobalt");
  film.moveScene("title", { index: 0 });
}, { label: "Restyle" }); // one undo step, one change event, one save
```

An edit that would leave the film invalid where it was valid (a negative rate, a transition kind that does not
exist, a start naming no scene, a circle of starts) throws an `EditError` that says why, and nothing changes.
`strict: false` lets anything through; `validate()` reports it.

## Undo, redo and patches

```js
film.on("patch", ({ patches, inversePatches, origin }) => sendToTeammates(patches));
other.applyPatches(patchesFromTeammate); // origin "remote"; not on the local undo stack
film.undo(); film.redo();               // origin "undo" / "redo"
```

Patches are standard JSON Patch (RFC 6902) against the document before the change; applying them to a copy
rebuilds the same document. `history: false` leaves undo to the host.

## Saving

```js
import { editFilm } from "@monarcpro/volito-sdk";
import { createFsAdapter } from "@monarcpro/volito-sdk/adapters/fs";

const film = editFilm(json, { persist: createFsAdapter({ root: "./project" }), persistPath: "launch.film.json" });
film.on("persist:error", ({ error }) => console.error(error));
film.setProps("hook", { question: "Saved as you type" });
await film.flush(); // before the process ends
```

Writes wait a moment (250 ms) after the last edit, never overlap, and always save the newest state. The file
adapter replaces the file in one step and keeps the last 20 versions in `.volito-versions/`. `createMemoryAdapter()`
keeps files in memory; anything with `read(path)` and `write(path, text)` works (IndexedDB, an HTTP API, S3).

## Templates

```js
const film = editFilm(template, {
  overrides: { "scenes.hook.props.question": "Tired of keyframes?", style: "cobalt" },
});
film.setColors({ accent: "#FF6A3D" });
film.getOverrides(); // only the changes, field by field: store these per customer
```

In template mode the template's scenes stay as they are (adding, removing, moving and renaming scenes is refused).

## The library

Edits need nothing else. With the library, the SDK places scenes exactly (an overlay rides on the scene before
it; a full-frame scene follows) and checks items, props, aspects and style names:

```js
import { editFilm, loadLibrary } from "@monarcpro/volito-sdk";

const library = await loadLibrary(); // the catalog of the matching volito release (or pass your own folder)
const film = editFilm(json, { library });
film.timeline();  // { scenes: [{ id, start, end, track, transition … }], duration, errors, warnings }
film.validate();  // { ok, errors, warnings }
```

In Node you can build it from an installed `volito` instead: `libraryFromItems(library().items)`.

## A live preview

```js
import { editFilm, playerPreview } from "@monarcpro/volito-sdk";
import "@monarcpro/volito-player";

const film = editFilm(json, { preview: playerPreview(document.querySelector("volito-player")) });
```

Every change reaches the player once per burst; the player restarts only the scenes that changed.

## Render what you made

```js
import { loadFilm, renderFilm } from "volito";
await renderFilm(loadFilm(film.toJSON()), undefined, { out: "launch.mp4" });
```

or save it and run `npx volito render launch.film.json`.

## Versions and licence

The SDK is released with `volito`, at the same version. MIT licence; the graphics it names come from
volito's packs, under the [MONARC Packs License](https://github.com/monarcpro/volito/blob/main/PACKS-LICENSE.md).
Made by [MONARC STUDIOS](https://monarcpro.app).
