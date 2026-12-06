# Writing your own items

When no item fits. `volito api` prints the whole runtime and `volito guide` the item format; this is the
craft on top.

## Start right

```bash
volito new launch-badge --dir ./motion     # item.json + frame.js from the template
volito sheet ./motion/launch-badge          # look at it
volito check ./motion/launch-badge          # every aspect: errors, warnings and the layout audit
volito new launch-claim --moment            # a full-frame passage of a film instead (see films.md)
```

## Rules that keep it renderable everywhere

- `frame(t, $)` is a pure function of `t`: no `Date`, `Math.random`, timers, network or DOM. When you need
  variety (scattered dots, jitter), derive it from a fixed number such as the element's index; the same
  `t` must always draw the same frame.
- Size everything by `$.k` (= min(W, H) / 1080) and lay out from `$.W` and `$.H`, so one design fits every
  aspect. Use `safeArea($)` for text.
- Colours only from `$.c` (bg, fg, accent, accent2, surface, mute) and faces only from
  `$.font("display" | "text" | "mono")`, so any DESIGN.md re-skins it.
- Escape text you put into raw markup with `$.esc()`; `$.text` and friends escape for you.

## Make it a good item, not just a working one

- **Parts.** Draw every element through the motion kit (`const M = motion($, t)`) as a named part with a
  `box`, and list the parts in `item.json`. Then creators (and agents) can change any part's move, and
  moods have more moves to choose from. Grounds and scrims take `vary: false`.
- **Props.** Every word a creator would change is a prop with a default and a `maxLength` the design
  holds. Numbers are `number` props so they can count.
- **Beats.** Read `$.beat("in", …)` and `$.beat("out", …)` so the entrance and exit can be moved; land text
  on spoken words when `$.words` is given.
- **Fit.** Measure text (`$.measure`, `fitFont`, `fitLines`) and shrink to the box it owns.
- **Line things up by measurement, never by eye.** `y` in `$.text` is the top of the em box, and how far the
  capitals sit below it differs from face to face — so `y: cy - size * 0.6` is centred in one brand and high
  in the next. Use `y: midY($, font, cy)` to centre a line on `cy` (in a pill, beside an icon),
  `stackY($, [nameFont, roleFont], gap, cy)` for two lines as a pair, `capTopY($, font, top)` to hang
  capitals from a line. Centre a block by adding up its heights first, then placing from its top.
- **Colour that reads.** Accent-coloured type goes through `readable($, c.accent, ground)`; text on a fill
  takes `$.on(fill)`. Over video (any overlay with bare words) use `videoColors($)` — `.text` for the words,
  `.accent` for highlights — and give the words a plate, an outline or a shadow.
- **Compose a scene.** A full-frame item is not words on a flat ground: give the ground light (a radial
  glow of the accent at low strength), one thing bigger than everything else, and at most three sizes of
  type. Sibling figures (tiles in a row) share one size.
- **Sound.** A `function sound($)` beside `frame` designs its cues off the same beats as the picture; with
  none, Volito reads the motion.

## Test like a pack item

- `volito check` passes at 16:9, 9:16, 1:1 and 4:5 with the defaults and with the longest allowed text, and
  reports no `layout` warning (off-centre labels, text over text or under a shape, low contrast, words lost on
  footage). A rule you break on purpose is allowed in `item.json`: `"audit": { "allow": ["text_covered"] }`.
- The sheet reads at every aspect you list in `aspects`.
- It renders identically twice (determinism).
- Frames that do not change are drawn once, so a long hold costs almost nothing; keep idles off parts
  that do not need them.
