/**
 * The engine Volito is built on — the same runtime, sandbox and brand styles MONARC PRO draws its
 * code graphics with, so a pack item renders here exactly as it does on a MONARC PRO timeline. src/engine/ is a copy of MONARC core's engine files (scripts/sync-engine.mjs keeps it in
 * step; SOURCE.json names the commit), so this package depends on nothing of MONARC's.
 */
import { MG_RUNTIME as ENGINE_RUNTIME } from "./engine/graphics-runtime.js";
import { programWorkerSource as engineWorkerSource } from "./engine/graphics.js";
export { MG_STD_DEFS, MG_ICON_NAMES, MG_SPRITE_NAMES } from "./engine/graphics-runtime.js";
export {
  type TitleProgram,
  type GraphicWord,
  type GraphicBox,
  type ProgramEnv,
  MG_API_REFERENCE,
  PROGRAM_LIMITS,
  normalizeProgram,
  normalizeProgramCode,
  programEnv,
  programHash,
  programProblems,
} from "./engine/graphics.js";
import { GRAPHIC_FONTS } from "./engine/graphic-fonts.js";
import { BRAND_TEXTURES, type BrandStyle, BUILTIN_STYLES as ENGINE_STYLES, composeDesignMd as engineComposeDesignMd } from "./engine/styles.js";
import { EXTRA_FONTS, withExtraFamilies } from "./fonts-extra.js";
import { PATTERN_NAMES, withPatterns } from "./patterns.js";
import { MOTION_STYLES, styleBody } from "./styles-extra.js";
import { withLabelCentring, withReadableOn } from "./metrics.js";
import { MEDIA_RUNTIME } from "./media-runtime.js";

// The package's own faces and patterns join the engine's tables before anything reads them, so
// styles, DESIGN.md files and programs can name them.
Object.assign(GRAPHIC_FONTS, EXTRA_FONTS);
for (const p of PATTERN_NAMES) if (!(BRAND_TEXTURES as readonly string[]).includes(p)) (BRAND_TEXTURES as unknown as string[]).push(p);

/**
 * $.space(box): the space text is being drawn in, when it is not the frame — a camera's world, a wall wider than
 * the screen that the lens travels along. $.text reports a line that runs off the frame from where it is drawn;
 * under a camera where it is drawn is not where it is seen, so the director's kit opens the space and leaves
 * the question to the layout audit, which reads the frame as it ends up. $.space(null) closes it again.
 */
function withOpenSpace(runtime: string): string {
  const edits: Array<[RegExp, string]> = [
    [/var box = o\.within \|\| region;/, "var box = o.within || MMSPACE || region;"],
    [/var ASC = 0\.8;/, "var ASC = 0.8; var MMSPACE = null;"],
    [/region: region, window: win,/, "region: region, space: function (b) { MMSPACE = b || null; }, window: win,"],
  ];
  let out = runtime;
  for (const [re, to] of edits) {
    if (!re.test(out)) throw new Error("Volito: the engine runtime changed shape (text overflow) — update src/engine.ts");
    out = out.replace(re, () => to);
  }
  return out;
}

/**
 * A program made of scenes runs each one on its own clock (the director's kit: D.scenes), so a scene's code says
 * "at 1.2 s" and means 1.2 s into that scene. $.shift(seconds) says how far the scene being drawn is into the
 * program, and gives back what it was (footage and audio a scene plays are on that clock unless told another).
 * $.warn(message) lets a library report what a check should show (a program whose scenes run longer than the
 * graphic is given).
 */
function withSceneClock(runtime: string): string {
  const edits: Array<[RegExp, string]> = [
    [/var uidN = 0;/, "var uidN = 0; var MMSHIFT = 0;"],
    [/uid: uid, def: def,/, "uid: uid, def: def, shift: function (s) { var was = MMSHIFT; MMSHIFT = isFinite(s) ? Number(s) : 0; return was; }, warn: function (m) { m = String(m); if (warnings.indexOf(m) < 0) warnings.push(m); },"],
  ];
  let out = runtime;
  for (const [re, to] of edits) {
    if (!re.test(out)) throw new Error("Volito: the engine runtime changed shape (scene clock) — update src/engine.ts");
    out = out.replace(re, () => to);
  }
  return out;
}

/**
 * Pictures, footage and audio by name (src/media-runtime.ts): $.image draws through the host, which fills in the
 * pixels, and $.video, $.audio, $.layer and $.mediaInfo join it. Must run after withSceneClock (footage plays on
 * the scene's clock, MMSHIFT).
 */
function withMedia(runtime: string): string {
  const anchor = /\n    return \{\n      \/\/ canvas and context/;
  const keys = /phone: phone, image: image,/;
  if (!anchor.test(runtime) || !keys.test(runtime) || !runtime.includes("var MMSHIFT = 0;")) throw new Error("Volito: the engine runtime changed shape (media) — update src/engine.ts");
  return runtime.replace(anchor, (m) => `\n${MEDIA_RUNTIME}${m}`).replace(keys, () => "phone: phone, image: mmImage, video: mmVideo, audio: mmAudio, layer: mmLayer, mediaInfo: mediaInfo,");
}

/** The runtime every program runs on: the engine's, knowing the package's extra faces and patterns, its pills and buttons centred by type metrics, and media. */
export const MG_RUNTIME = withMedia(withSceneClock(withOpenSpace(withReadableOn(withLabelCentring(withPatterns(withExtraFamilies(ENGINE_RUNTIME, GRAPHIC_FONTS)))))));
const addedLines = MG_RUNTIME.split("\n").length - ENGINE_RUNTIME.split("\n").length;

/** A program's worker source (see the engine's programWorkerSource), on Volito's runtime. */
export function programWorkerSource(code: string): { source: string; codeLine: number } {
  const built = engineWorkerSource(code);
  return { source: built.source.replace(ENGINE_RUNTIME, () => MG_RUNTIME), codeLine: built.codeLine + addedLines };
}

/**
 * Styles Volito no longer offers or falls back to. A spec or a command that names one still renders in it, so
 * nothing made earlier changes; lists, help and defaults leave it out.
 */
export const RETIRED_STYLES: readonly string[] = ["ember"];
/** Every style a name resolves to: MONARC PRO's built-ins, then the ones Volito adds (retired ones included). */
export const ALL_STYLES: readonly BrandStyle[] = [...ENGINE_STYLES, ...MOTION_STYLES];
/** The styles Volito offers. */
export const BUILTIN_STYLES: readonly BrandStyle[] = ALL_STYLES.filter((s) => !RETIRED_STYLES.includes(s.name));
/** The style a graphic is drawn in when none is asked for and its item and pack name none. */
export const DEFAULT_STYLE = "premiere";
/** A style as a DESIGN.md file (the engine's composeDesignMd, with words for the package's patterns). */
export function composeDesignMd(s: BrandStyle): string {
  return engineComposeDesignMd(s.body.trim() ? s : { ...s, body: styleBody(s) });
}

/** Styles MONARC PRO knows (a pack item meant for the editor can stay within these). */
export const EDITOR_STYLES = ENGINE_STYLES;

export { GRAPHIC_FONTS, type FontSpec, fontSpecKey, parseFontSpec } from "./engine/graphic-fonts.js";
export {
  type BrandStyle,
  type ProgramStyle,
  EXPLAINER_STYLE_NAMES,
  findStyle,
  normalizeProgramStyle,
  parseDesignMd,
  programStyleOf,
  stylePalette,
} from "./engine/styles.js";
