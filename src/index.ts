/**
 * Volito for Node: list the packs, build a graphic from an item with your text, brand
 * and aspect, and render it — a still, a contact sheet, or a video with alpha.
 *
 *   import { findItem, renderVideo } from "volito";
 *   const item = findItem("essentials/lower-third");
 *   await renderVideo(item, { props: { name: "Priya Sharma", role: "Product designer" }, style: "ember", aspect: "16:9", out: "priya.mov" });
 */
export {
  type Aspect,
  type MomentInfo,
  type MomentMechanic,
  type MomentPosition,
  type MomentProof,
  type MomentRole,
  type SlotKind,
  MOMENT_MECHANICS,
  MOMENT_POSITIONS,
  MOMENT_PROOFS,
  MOMENT_ROLES,
  SLOT_KINDS,
  momentProblems,
  type BuildOptions,
  type BuiltProgram,
  type CaptionCue,
  type Category,
  type ItemManifest,
  type MotionItem,
  type MotionPack,
  type PackManifest,
  type Placement,
  type PropSpec,
  type PropType,
  type StyleInput,
  type StyleOverrides,
  ASPECTS,
  ASPECT_NAMES,
  CATEGORIES,
  CAPTION_FRAME_MS,
  MAX_CUES,
  MOTION_FORMAT,
  MotionError,
  buildProgram,
  canvasFor,
  cueData,
  customItem,
  describeItem,
  makeItem,
  manifestProblems,
  parseAspect,
  resolveProps,
  resolveStyle,
} from "./pack.js";
export { type Library, type ItemQuery, builtinPacks, findItem, library, loadPack, packsIn, searchItems } from "./node/packs.js";
export { type RegistryEntry, type RegistryHow, type RegistryMap, type RegistryTally, REGISTRY_HOWS, REGISTRY_HOW_NOTES, describeRegistryEntry, registryEntry, registryItem, registryMap, registryProblems, registryTally, withPreset } from "./node/registry.js";
export { type GraphicSpec, type SpecIssue, GraphicSpecSchema, SPEC_SCHEMA_URL, SPEC_VERSION, parseSpec, specJsonSchema } from "./spec.js";
export { type LoadedSpec, type SpecReport, isSpecFile, itemOfSpec, loadSpecFile, specFrom, specToOptions, validateSpec } from "./node/spec.js";
export {
  type EncodePlan,
  type FrameJob,
  type MotionBlur,
  type RenderOptions,
  type SoundResult,
  type StillFormat,
  type StillResult,
  type VideoFormat,
  type VideoResult,
  FORMAT_NOTES,
  VIDEO_FORMATS,
  blurOf,
  defaultOutput,
  designSound,
  encodeFrames,
  pngEncode,
  programFrame,
  formatFromPath,
  frameDocument,
  openSession,
  renderSheet,
  renderSoundFile,
  renderStill,
  renderVideo,
  sheetTimes,
} from "./node/render.js";
export { type AspectReport, type CaptionCost, type CheckReport, captionFrameCost, checkItem, describeReport } from "./node/check.js";
export { type AuditOptions, type FrameLayout, type FrameSource, type LayoutCode, type LayoutFinding, LAYOUT_CODES, auditLayout, auditProgram, contentBox, contrastRatio, describeFindings, luminance, readFrame } from "./node/layout.js";
export { FACE_METRICS, TEXT_BASELINE, capHeight } from "./metrics.js";
export { type InkExtent, fontFilesFor, fontFilesForDocument, inkExtent, measureText } from "./node/fonts.js";
export { type SearchHit, rankItems, searchWords } from "./search.js";
export { type ActiveLayer, type FilmScene, type FilmSpec, type FilmTransition, type MixKind, type PlacedScene, type PlacedTransition, type SceneFacts, type Timeline, FILM_FORMATS, FILM_SCHEMA_URL, FilmSceneSchema, FilmSpecSchema, MIX_DIRECTIONS, MIX_KINDS, MIX_NOTES, type FilmKey, type FilmShot, type SceneDirection, FILM_EASES, FilmKeySchema, FilmShotSchema, directMarkup, easeNamed, filmJsonSchema, filmTime, isDirected, isFilmDoc, layersAt, mixMarkup, namespaceIds, parseFilm, resolveTimeline, sceneCanvas, sceneDirection, sceneTime, timelineText } from "./film.js";
export { type FilmCheck, type FilmEntry, type FilmRenderOptions, type FilmReport, type FilmSession, type LoadedFilm, checkFilm, closeFilm, describeFilmCheck, filmFrame, filmFrom, filmSheetTimes, filmSound, isFilmFile, loadFilm, loadFilmFile, openFilm, renderFilm, renderFilmSheet, renderFilmStill, validateFilm, type SceneKind, SCENE_KINDS, SCENE_KIND_NOTES, canBeBare, sceneKindAt, stockScenes } from "./node/film.js";
export { type ManifestMoment, type Moment, type MomentMeasure, type MomentQuery, type MomentSpec, type MomentsManifest, MOMENTS_FORMAT, describeMoment, isMoment, momentLine, momentOutline, momentsManifest, momentsOf, queryMoments } from "./moments.js";
export { type ExportOptions, codeFingerprint, exportMoments, libraryManifest, momentSpec, traceEvents } from "./node/moments.js";
export { ProgramError, ProgramRunner, soundHookAvailable } from "./node/sandbox.js";
export { loadImage, loadMedia, normalizeWords, readStyleArg, readWords } from "./node/inputs.js";
export { FfmpegMissing, probeFfmpeg } from "./node/ffmpeg.js";
export { fontsDir, packageVersion } from "./node/paths.js";
export { ALL_STYLES, BUILTIN_STYLES, DEFAULT_STYLE, EDITOR_STYLES, RETIRED_STYLES, MG_API_REFERENCE, MG_ICON_NAMES, MG_SPRITE_NAMES, composeDesignMd, parseDesignMd } from "./engine.js";
export { PATTERN_NAMES, PATTERN_WORDS, type PatternName } from "./patterns.js";
export { AUTHORING_GUIDE, LIBRARY_GUIDE, MOTION_GUIDE, SOUND_GUIDE } from "./guide.js";
export { type RenderedSound, type SoundBed, type SoundCue, type SoundKind, type SoundSpec, type TraceMark, SOUND_KINDS, SOUND_NOTES, bedOf, cuesFromMarks, describeCues, normalizeSoundSpec, noteHz, parseKey, renderSound, wavEncode } from "./sound.js";
export { type MotionConfig, type MotionInput, type MotionOverrides, type MotionSpec, DIRECTIONS, EASES, HITS, IDLES, MOODS, MOTION_KIT_CODE, MOVES, MOVE_NOTES, ORDERS, ORIGINS, SPLITS, normalizeMotion, parseMotionArgs } from "./kit.js";
