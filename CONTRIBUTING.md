# Contributing to Volito

Thanks for helping. Bug reports, new graphics, styles and fixes are all welcome. Everyone taking part follows
the [code of conduct](CODE_OF_CONDUCT.md).

## Set up

```bash
pnpm install          # Node 22.18 or newer for development (the package itself runs on Node 20.10+)
pnpm build            # fonts/ from Fontsource, then dist/
pnpm typecheck
pnpm test
```

Video formats need [ffmpeg](https://ffmpeg.org) on your `PATH` (WebM needs one built with libvpx);
stills, sheets and PNG frames do not.

## Look at what you change

Graphics are judged by eye, so check them before you open a pull request:

```bash
node dist/cli.js check lower-third                     # errors and warnings at every aspect
node dist/cli.js sheet lower-third --style cobalt      # frames across time, one PNG
node scripts/review.mjs 9:16 own pack:essentials       # contact sheets for a whole pack in out/
node scripts/audit.mjs essentials                      # the layout audit: it must print no warning
node scripts/overview.mjs captions --ground both       # every item of a pack on one sheet; overlays on dark and bright footage
```

Attach a sheet or a still to the pull request when it changes how something looks.

A change to the browser player (`src/browser/`, `src/player/`) is checked in a real browser:

```bash
pnpm build && node scripts/player-check.mjs   # plays examples/piece.html in headless Chrome (VOLITO_CHROME, or a puppeteer headless shell)
```

It plays the example piece (one program of three scenes), plays a Graphic spec at two aspects, and checks the
errors, then leaves frames in `out/player-check/` to compare with `node dist/cli.js still examples/piece.js --t <seconds>`.

## Where things live

- `packs/<pack>/<item>/` — one graphic: `item.json` (props, parts, duration, aspects) and `frame.js`
  (`function frame(t, $)`). `volito guide` explains the layout and `volito api` the runtime.
- `src/kit.ts` — the motion kit (moves, eases, idles, hits), `src/three.ts` the 3D kit,
  `src/patterns.ts` the animated patterns, `src/styles-extra.ts` the styles, `src/fonts-extra.ts` the faces.
- `libs/direct.js` — the director's kit (`direct($, t)`): staging, the camera, scenes and the transitions between
  them. It runs inside a program, like the other files in `libs/`; `src/cuts.ts` names its transitions and reads a
  program's scenes back out of a frame, for the CLI, the checks and the browser player.
- `src/spec.ts` — the Graphic spec (zod schema).
- `src/browser/` — the browser player (`MotionPlayer`); `src/player/` the `<volito-player>` element.
- `src/sdk/` — `@monarcpro/volito-sdk`: documents (`document.ts`), Graphic specs (`graphic.ts`), JSON
  Patch (`patch.ts`), saving (`persist.ts`, `adapters/fs.ts`) and the library (`library.ts`). It may import the
  pure modules above, never `src/node/` or the engine.
- `packages/sdk`, `packages/player` — what is published as `@monarcpro/volito-sdk` and `@monarcpro/volito-player`: a
  package.json, a README and a licence each. `pnpm build` writes their `dist/` and keeps their version equal to
  volito's.
- `src/engine/` — a copy of the runtime from MONARC PRO's core. Don't edit it here: changes go to MONARC PRO
  first and come over with `pnpm sync-engine` (`src/engine/SOURCE.json` names the commit).

A program is a pure function of `t`: no `Date`, `Math.random` (use `$.hash`), timers, network or DOM. Size
by `$.k`, colour from `$.c` and faces from `$.font(role)`, so every brand style and aspect works.

## Pull requests

- Keep each one to one change, with a sentence on what it fixes or adds and how you checked it.
- `pnpm typecheck` and `pnpm test` pass (CI runs them, plus an install-and-render check).
- New items check clean at 16:9, 9:16, 1:1 and 4:5 in the built-in styles.

## Releases

volito, `@monarcpro/volito-sdk` and `@monarcpro/volito-player` are released together, at one version. A change goes under
"Unreleased" in [CHANGELOG.md](CHANGELOG.md); a release bumps `package.json` (and `server.json`), builds, publishes
volito to npm, then the two packages from `packages/sdk` and `packages/player`, then tags and pushes. The build
also moves the Claude plugin in `plugins/volito` to the new version (`pnpm plugin` does only that): it runs
`npx -y volito@<version>`, so the version has to be on npm before the commit reaches main. The skill in
`skills/volito` is the source; the plugin's copy is written from it, and a test fails when they differ. The Graphic
spec carries its own version (`"volito": 1`): a minor release only adds optional fields, and a new format version
comes with a migration.

## Licence of contributions

Contributions are accepted under the licence of the part they change: MIT for the engine, CLI and tools
([LICENSE](LICENSE)), the MONARC Packs License for anything in `packs/` ([PACKS-LICENSE.md](PACKS-LICENSE.md)).
