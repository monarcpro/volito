/**
 * Every rule volito lint has: its code (stable, safe to match on in scripts and CI), how bad it is, what it
 * catches and how to fix it. The docs' rules page and `volito lint --rules` are made from this table.
 */

export type LintSeverity = "error" | "warning" | "info";

export interface LintRule {
  code: string;
  severity: LintSeverity;
  /** Which file it reads: a program (frame.js, inline code), a spec (.json), an item folder, or a project. */
  scope: "program" | "spec" | "item" | "project";
  title: string;
  /** What it catches, in a sentence. */
  catches: string;
  /** What to do about it. */
  fix: string;
}

export const LINT_RULES: readonly LintRule[] = [
  // ---- Programs ------------------------------------------------------------------------------------------
  { code: "program-empty", severity: "error", scope: "program", title: "Empty program", catches: "A program with no code in it.", fix: "Write `function frame(t, $) { return … }` returning the frame's SVG markup." },
  { code: "frame-missing", severity: "error", scope: "program", title: "No frame function", catches: "A program that never defines `frame`, so there is nothing to call for each frame.", fix: "Define `function frame(t, $)` (or `const frame = (t, $) => …`) that returns SVG markup for time t." },
  { code: "syntax-error", severity: "error", scope: "program", title: "Syntax error", catches: "Code that does not parse as JavaScript.", fix: "Fix the code at the line and column given; the message is the parser's." },
  { code: "program-too-long", severity: "error", scope: "program", title: "Program too long", catches: "A program over 400,000 characters, which Volito will not run.", fix: "Move data into props or media, and repeated markup into functions." },
  { code: "frame-async", severity: "error", scope: "program", title: "Async frame", catches: "An `async` frame, which returns a promise instead of markup.", fix: "Make frame synchronous: everything it needs is in t and $ when it is called." },
  { code: "sandbox-global", severity: "error", scope: "program", title: "Name the sandbox takes away", catches: "Network, timers, the page, workers, module loading or code generation (fetch, setTimeout, window, document, eval, performance, …). A frame is a pure function of t, so these are undefined or blocked.", fix: "Give files as media and draw them with $.image, $.video and $.audio; take time from t; return markup instead of touching a page." },
  { code: "math-random", severity: "error", scope: "program", title: "Math.random", catches: "`Math.random()`, which draws a different frame on every render (and in every worker).", fix: "Use `$.hash(n)` for a fixed random number per n, or the seed the graphic is given." },
  { code: "date", severity: "error", scope: "program", title: "Date", catches: "`Date`, which is not available in a frame: the clock would make every render different.", fix: "Take time from t (seconds into the graphic). Pass a date you want to show as a prop." },
  { code: "crypto-random", severity: "warning", scope: "program", title: "crypto randomness", catches: "`crypto.getRandomValues` or `crypto.randomUUID`, which make frames differ between renders.", fix: "Use `$.hash(n)` for fixed randomness and `$.uid()` for ids." },
  { code: "module-import", severity: "warning", scope: "program", title: "import line", catches: "A static `import` line. Volito removes them before the program runs, so whatever they bring in is undefined.", fix: "Delete the line. Libraries (THREE, scene3d, worldMap, direct) are added when the code uses them." },
  { code: "markdown-fence", severity: "warning", scope: "program", title: "Markdown fence", catches: "A program still wrapped in a ``` code fence, as a model wrote it.", fix: "Remove the fence lines. Volito strips them, but an editor, a formatter or another tool will not." },
  { code: "frame-no-return", severity: "warning", scope: "program", title: "Frame returns nothing", catches: "A frame function with no `return`, so every frame is empty.", fix: "Return the frame's SVG markup: `return $.text(…) + $.rect(…)`." },
  { code: "unknown-helper", severity: "warning", scope: "program", title: "Unknown $ helper", catches: "`$.name` where the runtime has no `name` — a typo, or a helper from another tool.", fix: "Use the name it suggests, or look the helper up with `volito api`." },
  { code: "sound-function", severity: "warning", scope: "program", title: "function sound($)", catches: "A `sound($)` function: Volito stopped synthesising sound in 0.10, so it is never called.", fix: "Play real audio with `$.audio(name)`, or give the graphic a soundtrack (`audio` in the spec, `--audio` on the command line)." },
  { code: "state-across-frames", severity: "warning", scope: "program", title: "State kept between frames", catches: "A top-level variable that frame counts up or adds to (`n++`, `x += dt`). Frames render out of order and in parallel, so it drifts.", fix: "Compute it from t: `const n = Math.floor(t * fps)`, `const x = speed * t`." },
  { code: "font-not-bundled", severity: "warning", scope: "program", title: "Font not bundled", catches: "A font family Volito does not ship. Text falls back to another face, and measures differently.", fix: "Use a bundled family (`volito api` lists them) or the style's own faces through `$.font`." },
  { code: "motion-name", severity: "warning", scope: "program", title: "Unknown motion name", catches: "A move, ease, idle, direction, origin, split or order the kit does not have (`in: \"slideup\"`). The kit drops it and the part does not move as written.", fix: "Use one of the names it lists; `volito moves` shows them all." },
  { code: "media-name", severity: "error", scope: "program", title: "Unknown media name", catches: "`$.video(\"name\")`, `$.image`, `$.audio`, `$.mediaInfo` or `lut: \"name\"` naming media the spec does not give.", fix: "Add the file under `media` (or `images`) in the spec, or fix the name." },
  { code: "data-missing", severity: "info", scope: "program", title: "Data the spec does not give", catches: "A program that reads `$.data.name` when its spec has no `props.name`.", fix: "Give the value in the spec's props, or a default in the program (`$.data.name ?? \"…\"`)." },
  { code: "svg-animation", severity: "warning", scope: "program", title: "SVG or CSS animation", catches: "SMIL (`<animate>`, `<animateTransform>`, `<set>`) or CSS animation and transitions in the markup. The renderer draws each frame as a still, so they never play.", fix: "Animate with t: compute the position, size or opacity for this frame and write it into the markup." },
  { code: "foreign-object", severity: "warning", scope: "program", title: "foreignObject", catches: "`<foreignObject>` (HTML inside SVG), which the renderer does not draw.", fix: "Draw text with $.text and shapes with SVG." },
  { code: "remote-url", severity: "warning", scope: "program", title: "Remote URL in markup", catches: "An `href` or `url(…)` pointing at the network. A frame cannot load anything.", fix: "Give the file as media (a path or URL in the spec) and draw it with $.image or $.video." },
  { code: "script-tag", severity: "error", scope: "program", title: "Script in markup", catches: "A `<script>` element in a frame's markup.", fix: "Remove it: the frame function is the only code that runs." },
  // ---- Specs ---------------------------------------------------------------------------------------------
  { code: "spec-json", severity: "error", scope: "spec", title: "Not JSON", catches: "A spec file that is not valid JSON.", fix: "Fix the JSON at the line and column given." },
  { code: "spec-version", severity: "error", scope: "spec", title: "Spec version", catches: "A spec without `\"volito\": 1`, or with a version this Volito does not read.", fix: "Start the spec with `\"volito\": 1`." },
  { code: "spec-film", severity: "error", scope: "spec", title: "Film file", catches: "A 0.6–0.8 film file (it has `scenes`). Film files were archived in 0.9.", fix: "Write the piece as one program whose scenes the director's kit puts in order (`D.scenes`), or render it with `npx volito@0.8`." },
  { code: "spec-field", severity: "error", scope: "spec", title: "Unknown or wrong field", catches: "A field the spec format does not have, or a value of the wrong type.", fix: "Use the field it suggests; `volito schema` prints the format." },
  { code: "spec-source", severity: "error", scope: "spec", title: "What to draw", catches: "A spec that names no item, program or code, or more than one.", fix: "Give exactly one of `item`, `program` and `code`." },
  { code: "spec-item", severity: "error", scope: "spec", title: "Unknown item", catches: "An `item` that is not in the library, or a `program` file that is not there.", fix: "Use the ref it suggests; `volito search` finds items by what they do." },
  { code: "spec-prop", severity: "warning", scope: "spec", title: "Prop", catches: "A prop the item does not take, a value of the wrong type, or text longer than the design fits.", fix: "`volito info <item>` lists its props, their types and lengths." },
  { code: "spec-motion", severity: "warning", scope: "spec", title: "Motion", catches: "Motion for a part the item does not have, or a move, ease or setting it does not know.", fix: "`volito info <item>` lists the parts; `volito moves` the moves and eases." },
  { code: "spec-aspect", severity: "warning", scope: "spec", title: "Aspect", catches: "An aspect the item was not designed for (a warning), or one that is not an aspect at all (an error).", fix: "Use 16:9, 9:16, 1:1, 4:5 or WIDTHxHEIGHT, and one of the item's own aspects." },
  { code: "spec-duration", severity: "warning", scope: "spec", title: "Length", catches: "A length outside what the item is designed for (a warning), or a `duration` naming media the spec does not have (an error).", fix: "Keep within the item's range, or name footage or audio under `media`." },
  { code: "spec-style", severity: "error", scope: "spec", title: "Style", catches: "A `style` that is neither a built-in style nor a DESIGN.md beside the spec.", fix: "`volito styles` lists the built-in styles." },
  { code: "spec-sound", severity: "warning", scope: "spec", title: "sound field", catches: "A `sound` field: Volito stopped synthesising sound in 0.10, so it is ignored.", fix: "Remove it. Give real audio under `media` and `audio`." },
  { code: "spec-file", severity: "error", scope: "spec", title: "File not found", catches: "A path in the spec (program, DESIGN.md, transcript, picture, media, soundtrack, image prop) with no file there.", fix: "Paths are relative to the spec file. Fix the path or add the file." },
  { code: "spec-media-name", severity: "error", scope: "spec", title: "Media name", catches: "A media name with characters a program cannot ask for.", fix: "Use letters, digits and - _ . : (up to 80)." },
  // ---- Items ---------------------------------------------------------------------------------------------
  { code: "item-manifest", severity: "error", scope: "item", title: "item.json", catches: "An item.json that is not JSON, or misses what every item needs (id, name, description, category, placement, duration, prop types).", fix: "Fix the field named; `volito new` writes a complete one." },
  { code: "item-frame", severity: "error", scope: "item", title: "No frame.js", catches: "An item folder without frame.js.", fix: "Add frame.js with `function frame(t, $)`." },
  { code: "item-prop-unused", severity: "warning", scope: "item", title: "Prop never read", catches: "A prop in item.json whose name never appears in the code, so setting it changes nothing.", fix: "Read it in frame (`$.data.name`) or remove it from item.json." },
  { code: "item-part-unused", severity: "warning", scope: "item", title: "Part never drawn", catches: "A part in item.json that the code never draws by name, so motion for it does nothing and an editor cannot pick it. A variable or a prop with the same name does not draw it.", fix: "Draw it with the kit (`M.part(\"name\", …)` or `M.text(\"name\", …)`) or remove it from item.json." },
  // ---- Projects ------------------------------------------------------------------------------------------
  { code: "project-empty", severity: "info", scope: "project", title: "Nothing to lint", catches: "A folder with no specs, programs or items in it.", fix: "Run lint in the folder that holds your .json specs, frame programs or item folders." },
];

export const RULES_BY_CODE: ReadonlyMap<string, LintRule> = new Map(LINT_RULES.map((r) => [r.code, r]));
