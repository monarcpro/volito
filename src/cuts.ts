/**
 * How one scene of a program gives way to the next. A long piece is one program whose scenes the director's kit
 * puts in order (D.scenes); each scene says how it comes in with one of these, or with a function of its own.
 * The drawing is in libs/direct.js (it runs inside the program); this is the list the CLI, the registry and the
 * docs name them from. Pure: no Node APIs.
 */
export const CUT_KINDS = [
  "cut", "fade", "flash", "wipe", "push", "slide", "iris", "zoom",
  // reveals: the next scene is uncovered through a growing shape
  "diagonal", "clock", "diamond", "blinds", "doors", "grid", "halftone",
  // moves: the scenes travel, turn or change size
  "uncover", "zoom-out", "swap", "spin", "flip", "cube", "fall", "elastic", "whip", "split", "shatter",
  // light and focus
  "through", "blur", "zoom-blur", "light-leak",
  // noise and distortion
  "dissolve", "burn", "glitch", "chromatic", "warp", "ripple", "swirl", "thermal", "lens",
] as const;
export type CutKind = (typeof CUT_KINDS)[number];

export const CUT_NOTES: Record<CutKind, string> = {
  cut: "the next scene replaces this one on a frame",
  fade: "the next scene fades in over this one",
  flash: "a flash of colour between the two (white, or the brand's accent)",
  wipe: "the next scene is uncovered from one side",
  push: "the next scene pushes this one out of the frame",
  slide: "the next scene slides in over this one",
  iris: "the next scene opens from a point as a growing circle",
  zoom: "a cross zoom: this scene rushes toward the camera and the next settles back from close up",
  diagonal: "the next scene is uncovered by an edge that sweeps corner to corner",
  clock: "the next scene is swept on like a clock hand going round",
  diamond: "the next scene opens from the middle as a growing diamond",
  blinds: "the next scene opens in slats, like a blind",
  doors: "the next scene opens from the middle, like two doors parting",
  grid: "the next scene arrives tile by tile in a diagonal wave",
  halftone: "the next scene comes through dots that grow until they join",
  uncover: "this scene slides away and the next is already under it",
  "zoom-out": "this scene shrinks back into the distance as the next comes up behind it",
  swap: "this scene shrinks away and the next grows out of the same spot",
  spin: "this scene spins off as the next spins in",
  flip: "the frame turns over like a card: this scene on the front, the next on the back",
  cube: "the two scenes are faces of a cube turning a quarter",
  fall: "this scene swings down off its hinge and drops away",
  elastic: "this scene strains against a pull, then snaps off the frame as the next settles",
  whip: "a whip pan: both scenes streak past in one direction and the next is caught sharp",
  split: "this scene parts in two halves and the next grows in the gap",
  shatter: "this scene breaks into strips that fall away",
  through: "this scene fades to black, then the next comes up out of it",
  blur: "this scene goes out of focus as the next comes into it",
  "zoom-blur": "a cross zoom through a blur",
  "light-leak": "warm light floods across the frame and leaves the next scene behind it",
  dissolve: "the next scene comes through fine grain until it is solid",
  burn: "the next scene eats through this one behind a glowing edge",
  glitch: "the picture breaks into bands of the two scenes, then locks on the next",
  chromatic: "the colours pull apart, the scenes change places inside the split, and it closes",
  warp: "the picture bends like liquid, and what settles is the next scene",
  ripple: "waves cross the picture and carry the next scene in",
  swirl: "the picture twists round its middle and untwists as the next scene",
  thermal: "a heat haze rises over the picture and clears on the next scene",
  lens: "this scene is pulled down into a point, and the next opens out of it",
};
export const CUT_DIRECTIONS = ["left", "right", "up", "down"] as const;

/** One scene of a program, as the kit placed it on the program's time. */
export interface PlacedCut {
  id: string;
  /** Seconds on the program's time. The scene before it is still on screen until start + mix. */
  start: number;
  end: number;
  /** How it comes in, and how long that takes (0 for a cut or the first scene). */
  kind: string;
  mix: number;
}

/** What the kit writes into a frame so the tools can read a program's scenes: `<g data-volito-scenes="…"></g>`. */
const SCENES_MARK = /data-volito-scenes="([^"]*)"/;

/**
 * The scenes a frame says its program is made of (empty when it has none): the kit's D.scenes leaves them in every
 * frame as `id@start+length~kind:mix` joined by ";".
 */
export function scenesOf(svg: string): PlacedCut[] {
  const m = SCENES_MARK.exec(svg);
  if (!m || !m[1]) return [];
  const out: PlacedCut[] = [];
  for (const part of m[1].split(";")) {
    const q = /^([^@]+)@(-?[\d.]+)\+([\d.]+)(?:~([a-z-]+):([\d.]+))?$/.exec(part.trim());
    if (!q) continue;
    const start = Number(q[2]), len = Number(q[3]);
    if (!Number.isFinite(start) || !Number.isFinite(len) || len <= 0) continue;
    out.push({ id: q[1]!, start, end: start + len, kind: q[4] ?? "cut", mix: q[5] ? Number(q[5]) : 0 });
  }
  return out;
}

/** How long a program of scenes runs: the end of its last one. */
export function scenesLength(cuts: readonly PlacedCut[]): number {
  return cuts.reduce((m, c) => Math.max(m, c.end), 0);
}

/**
 * The stretch a scene has the frame to itself: after it has come in, before the next starts coming in. Short
 * scenes between long transitions may have none; then the middle of the scene stands in.
 */
export function soloOf(cuts: readonly PlacedCut[], i: number): { from: number; to: number } {
  const c = cuts[i]!, next = cuts[i + 1];
  const from = c.start + c.mix, to = next ? next.start : c.end;
  if (to - from >= 0.2) return { from, to };
  const mid = (c.start + c.end) / 2;
  return { from: Math.max(c.start, mid - 0.1), to: Math.min(c.end, mid + 0.1) };
}

/** The scenes as bars of text: one row a scene, time running left to right. */
export function scenesText(cuts: readonly PlacedCut[], width = 56): string {
  const total = scenesLength(cuts);
  if (!cuts.length || total <= 0) return "";
  const w = Math.max(...cuts.map((c) => c.id.length), 5);
  const rows = cuts.map((c) => {
    const a = Math.round((c.start / total) * width), b = Math.max(a + 1, Math.round((c.end / total) * width));
    return `  ${c.id.padEnd(w)}  ${" ".repeat(a)}${"█".repeat(b - a)}${" ".repeat(Math.max(0, width - b))}  ${c.start.toFixed(1).padStart(5)} – ${c.end.toFixed(1)} s${c.kind !== "cut" && c.mix > 0 ? `  ${c.kind} ${c.mix.toFixed(1)} s` : ""}`;
  });
  return `${rows.join("\n")}\n  ${cuts.length} scenes · ${total.toFixed(1)} s`;
}
