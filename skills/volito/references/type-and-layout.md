# Type and layout

## Fitting words

- Every text prop has a `maxLength` (`volito info <item>`). It is the most the design holds at its
  largest size; fewer words always look better. Shorten copy before shrinking type.
- Long names: use the person's preferred short form ("Dr. Priya Sharma" → "Priya Sharma"), move titles
  to the role line.
- Line breaks: `longtext` props keep `\n`; plain `text` props wrap on their own. Break lines at phrase
  boundaries, never between an adjective and its noun.
- Numbers: give the number as a number prop (`--prop value=3.2 --prop suffix=×`) so it can count up.

## Every aspect from one item

Items lay out from the frame, so 16:9, 9:16, 1:1 and 4:5 come from the same props. Still check each
aspect you will deliver: a role line that fits at 16:9 may wrap at 9:16.

```bash
volito check lower-third --prop name="Priya Sharma" --prop role="Head of product design, EMEA"
```

`check` renders every aspect and measures the frames (see *What the check measures*).

## Safe zones

- 16:9: keep text 5% in from the left and right edges.
- 9:16 for Reels, Shorts and TikTok: keep the top ~13% and the bottom ~22% clear of text (platform UI:
  captions, usernames, the like and share column on the right). Volito's items already lay out inside
  this; your own programs should use `safeArea($)`.
- Lower thirds sit low in the frame, where captions also go. If the video has burned-in captions, check a
  still over a captioned frame; when they collide, move the captions up in the edit or use an item that
  sits elsewhere (callout, location pin, social handle).

## Contrast on footage

- Overlays render transparent. Text sitting straight on footage needs a plate (most lower thirds have a
  `look` or plate option), an outline, or a shadow. Light text on bright footage is the most common failure;
  dark text on dark footage is the second (in a light brand `$.c.fg` is dark — never set it bare on video).
- `volito check` lays every overlay on a bright frame and a dark one and reports `bare_on_video` for words
  either would swallow. In your own program use `videoColors($)`: `.text` for the words, `.accent` /
  `.accent2` for highlights (kept, lifted or swapped so a dark frame cannot swallow them), `.shade` for a plate;
  and wrap bare words in `$.g({ extra: videoShadow($, font.size) }, words)` so they hold on bright footage.
- Check the sheet over something like the real footage, not over black: render a still with
  `--bg "#808080"` or over a frame of the video when you have one.

## What the check measures

`volito check <item or file>` reads every frame's SVG at moments where the picture holds still — real ink
boxes from the font files, transforms and clips followed — and reports:

| Finding | What a viewer sees | Fix |
|---|---|---|
| `text_off_centre` | a label high or low in its pill, button or box | `y: midY($, font, centreY)`; `$.chip` and `$.button` do it for you |
| `text_off_line` | an icon or dot not level with the text beside it | centre both on one line; a name over a role with `stackY` |
| `uneven_padding` | more room on one side of a label | size the shape from `$.measure(text, font)` plus equal padding |
| `text_past_edge` · `text_clipped` · `text_off_frame` | text past its card, cut by its clip, off the canvas | `fitFont`, `fitLines`, `maxW`, or shorter copy |
| `text_overlap` · `text_covered` | text over text; letters under a shape drawn after them | lay out from measured heights; draw text last or move the shape |
| `low_contrast` | text that does not stand out from what is behind it | `$.c.fg`, `$.on(fill)`, `readable($, color, ground)` |
| `bare_on_video` | an overlay's words lost on bright or dark footage | `videoColors($)` and a plate, outline or shadow |
| `text_small` | text a phone cannot read | at least 2.2% of the frame's short side (24 px at 1080p) |

Warnings are what a viewer would notice — fix them all. Notes are worth a look. A rule broken on purpose
(a ticker running under its label) is allowed in `item.json`: `"audit": { "allow": ["text_covered"] }`.
`--strict-layout` fails the check on any warning.

## Hierarchy

One size jump between levels (name vs role, title vs kicker) of at least 1.6×. Two weights, not three.
Mono for labels and numbers that should line up; the display face for the one thing that matters.
