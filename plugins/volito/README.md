# Volito for Claude

Motion graphics as code, by [MONARC STUDIOS](https://volito.dev). With this plugin, Claude writes a graphic as a
small program that draws one frame for any moment, checks every frame, and renders it to a video file on your
machine: a product or launch video in scenes, an explainer, a title sequence, or the overlays a video needs —
lower thirds, captions on a voice, titles, stats, charts, maps, calls to action, transitions and 3D.

Renders come out as ProRes 4444 or HEVC with alpha (they drop straight onto an edit), WebM, MP4, GIF or PNG
frames, in 16:9, 9:16, 1:1, 4:5 or any size, in your brand from a `DESIGN.md` or one of 37 built-in styles, with
your own footage, pictures and audio drawn in.

## What is in it

- **The Volito skill.** How to write a piece (read the subject, storyboard it, write one program, lint, check,
  look, render), how to fill one of the 447 ready-made overlays in its packs, and the craft notes behind both:
  directing, type and layout, motion, brand, voice timing, media, 3D and delivery. Claude loads it when you ask
  for a video, an animation or an overlay made with code.
- **The Volito MCP server**, run on your machine. Its tools let Claude look at what it made before rendering:

| Tool | What it does |
| --- | --- |
| `motion_search`, `motion_list`, `motion_info` | find a graphic by what it does, list the packs, read an item's props and source |
| `motion_api`, `motion_moves`, `motion_styles` | everything a program can call, every move and ease, the brand styles |
| `motion_lint`, `motion_validate` | mistakes in a program or spec, each with its line and the fix, before anything runs |
| `motion_preview`, `motion_still` | a contact sheet or one frame as an image, so Claude sees the motion and the fit |
| `motion_check`, `motion_review` | the layout audit at every aspect, timing and 9:16 platform safe zones |
| `motion_render` | render to a file and return its path |
| `motion_probe`, `motion_cutout` | what a media file is; a subject cut out of footage or a picture, or a screen keyed out |

## Install

In Claude Code:

```bash
claude plugin marketplace add monarcpro/volito
claude plugin install volito@volito
```

Or from inside a session: `/plugin install volito --marketplace monarcpro/volito`. Restart the session, then ask
for something, for example:

- "Make a 20-second launch video for our app from its website, in 16:9 and 9:16."
- "A lower third for Priya Sharma, Product designer, in our brand from DESIGN.md, as a transparent .mov."
- "Karaoke captions on talk.mp4 from transcript.json."
- "Animate this chart: Q1 12, Q2 19, Q3 31, Q4 44."

## What it needs

- **Node.js 20.10 or newer**, for `npx`.
- **FFmpeg** on your `PATH` (or `VOLITO_FFMPEG`) for video files. Stills, contact sheets and PNG frames don't need
  it. Run `npx -y volito@0.10.0 doctor` to see what is ready, including which formats your FFmpeg can write.
- Where it works: Claude Code, and Cowork when the session runs on your computer, get the skill and the MCP
  server. Claude chat on the web and in the apps loads only the skill, because a local MCP server can't run
  there.

The first start downloads the `volito` package from npm, which can take a minute. If the server times out the
first time, run `npx -y volito@0.10.0 --version` once in a terminal and start a new session.

## What it runs, reads and sends

Everything happens on your machine. There is no account, no API key and no telemetry, and nothing you make is
uploaded anywhere.

- **It runs** `npx -y volito@0.10.0 mcp`, the MCP server, and the skill has Claude run the same CLI,
  `npx -y volito@0.10.0 …`, in your shell. The first run downloads the pinned `volito` package and its
  dependencies from the npm registry (registry.npmjs.org) into npm's cache.
- **It reads** only what Claude passes it: programs, Graphic specs, a `DESIGN.md`, and the footage, pictures,
  audio and `.cube` LUTs you name. A media file given as an `http(s)` URL is downloaded from that URL into
  Volito's cache (`~/.cache/volito`, or `VOLITO_CACHE`).
- **It writes** the renders, contact sheets and stills to the paths Claude asks for, and its cache.
- **It starts** FFmpeg to encode and decode video. Cutting a subject out on macOS uses Apple Vision through a
  small Swift program that Volito compiles with your Xcode command line tools the first time and keeps in its
  cache.
- **Search by meaning** is optional and off until you set it up: `npx -y volito@0.10.0 search --on-device` in a
  terminal asks before a one-time 31 MB model download from huggingface.co. The MCP server never downloads it;
  without it, search matches words.
- **Claude sees** what the tools answer, including the preview pictures of your frames, as part of your
  conversation, which Anthropic handles under its own privacy policy. Volito itself sends nothing anywhere.

## Versions

The plugin's version is the Volito release it runs. Each Volito release moves the plugin to the new version, and
`claude plugin update volito@volito` brings it in.

## Licence

This plugin (the skill and its settings) is under the MIT License, in [LICENSE](LICENSE). The `volito` package it
runs has its engine under MIT, its packs under the MONARC Packs License 1.0 (free to use in any video, not to be
resold as templates) and its fonts under each family's SIL Open Font License; see
[the repository](https://github.com/monarcpro/volito).

Docs: [volito.dev/docs](https://volito.dev/docs) · Issues: [github.com/monarcpro/volito/issues](https://github.com/monarcpro/volito/issues) · Privacy: [volito.dev/privacy](https://volito.dev/privacy)
