/**
 * The names lint checks programs against. Each list is held equal to the real thing by a test
 * (test/lint.test.ts): the runtime's $ helpers, the fonts in fonts/faces.json, the sandbox's names.
 */

/** Every helper on the frame's `$`. */
export const RUNTIME_HELPERS = [
  "E", "H", "W", "_defs", "_post", "_warnings", "arrow", "at", "atOr", "audio", "bars", "beat", "boil", "bump", "burst", "button", "c", "card", "case",
  "chip", "circle", "clamp", "clay", "clip", "count", "counter", "cursor", "cutout", "data", "def", "drift", "dur", "enter", "enterPose", "esc", "fadeIn",
  "fadeOut", "flash", "font", "fps", "fx", "g", "glow", "gradient", "grain", "grid", "halftone", "hand", "hash", "headline", "icon", "icons", "image", "ink",
  "inkFrame", "jitter", "k", "layer", "lerp", "letters", "life", "lifePose", "line", "measure", "media", "mediaInfo", "meter", "mix", "on", "palette", "panel",
  "parallax", "path", "pattern", "phone", "pixelBox", "pop", "ransom", "rays", "rect", "region", "reveal", "rgba", "ridge", "ring", "scrim", "seg", "shake",
  "shift", "smooth", "space", "spring", "sprite", "sprites", "stamp", "state", "step", "strike", "style", "sync", "t", "tape", "text", "textHeight", "texture",
  "tf", "typed", "typing", "uid", "underline", "video", "vignette", "warn", "wash", "wave", "window", "words", "wrap", "write",
] as const;

/** Helpers people reach for from other tools, and what Volito calls them. */
export const HELPER_HINTS: Record<string, string> = {
  sound: "Volito stopped synthesising sound in 0.10: play a file with $.audio(name)",
  sfx: "Volito stopped synthesising sound in 0.10: play a file with $.audio(name)",
  tone: "Volito stopped synthesising sound in 0.10: play a file with $.audio(name)",
  random: "use $.hash(n) for a fixed random number per n",
  rand: "use $.hash(n) for a fixed random number per n",
  noise: "use $.hash(n), or $.jitter / $.wave for motion",
  ease: "eases are named in the kit's motion (ease: \"expo\") or computed with $.smooth / $.spring",
  img: "$.image(name, …)",
  picture: "$.image(name, …)",
  footage: "$.video(name, …)",
  rectangle: "$.rect(x, y, w, h, …)",
  square: "$.rect(x, y, w, h, …)",
  ellipse: "$.circle(cx, cy, r, …) (or an <ellipse> in markup)",
  group: "$.g(attrs, …children)",
  width: "$.W",
  height: "$.H",
  duration: "$.dur",
  time: "t, the frame's first argument",
};

/** The font families Volito ships (fonts/faces.json). */
export const BUNDLED_FONTS = [
  "Allura", "Anton", "Archivo Black", "Bebas Neue", "Bricolage Grotesque", "Caveat", "DM Serif Display", "Dancing Script", "Fraunces", "Fredoka", "Gabarito",
  "Great Vibes", "Homemade Apple", "IM Fell English", "Instrument Sans", "Instrument Serif", "Inter", "Kaushan Script", "Michroma", "Montserrat", "Mr Dafoe",
  "Orbitron", "Outfit", "Pacifico", "Parisienne", "Patrick Hand", "Permanent Marker", "Playfair Display", "Poppins", "Press Start 2P", "Righteous",
  "Sacramento", "Space Grotesk", "Space Mono", "Syne", "Unbounded", "Yellowtail",
] as const;

/** Generic families and keywords that are never a missing font. */
export const GENERIC_FONTS = ["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-sans-serif", "ui-serif", "ui-monospace", "ui-rounded", "math", "emoji", "fangsong", "inherit", "initial", "unset", "currentColor"] as const;

/** Names a frame cannot use, and what to do instead. The sandbox shadows them (or blocks the program). */
export const SANDBOX_NAMES: Record<string, string> = {
  fetch: "no network in a frame — give files as media",
  XMLHttpRequest: "no network in a frame — give files as media",
  WebSocket: "no network in a frame",
  EventSource: "no network in a frame",
  importScripts: "no loading code — libraries are added when the program uses them",
  eval: "no code generation in a frame",
  Function: "no code generation in a frame",
  require: "no modules — libraries (THREE, scene3d, worldMap, direct) are added when the program uses them",
  import: "no modules — libraries are added when the program uses them",
  postMessage: "a frame returns markup; it sends nothing",
  globalThis: "no globals — keep what frame needs in the program's own top level",
  self: "no globals — keep what frame needs in the program's own top level",
  window: "no page — return SVG markup",
  document: "no page — return SVG markup",
  navigator: "no browser — anything about the viewer belongs in props",
  location: "no page — anything about where it plays belongs in props",
  indexedDB: "no storage in a frame",
  caches: "no storage in a frame",
  Worker: "no workers in a frame",
  SharedWorker: "no workers in a frame",
  setTimeout: "no timers — time is t",
  setInterval: "no timers — time is t",
  requestAnimationFrame: "no animation loop — Volito calls frame(t) for each frame",
  performance: "no clock — time is t",
};
