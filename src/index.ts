/**
 * Volito for Node: list the packs, build a graphic from an item with your text, brand
 * and aspect, and render it — a still, a contact sheet, or a video with alpha. Graphics draw
 * footage, pictures and audio by name (graded, keyed, cut out, with effects), and a render
 * mixes their sound and any soundtracks into the file.
 *
 *   import { findItem, renderVideo } from "volito";
 *   const item = findItem("essentials/lower-third");
 *   await renderVideo(item, { props: { name: "Priya Sharma", role: "Product designer" }, style: "ember", aspect: "16:9", out: "priya.mov" });
 *
 *   const film = customItem(`function frame(t, $) { return $.video("talk", 0, 0, $.W, $.H, { grade: "film" }); }`);
 *   await renderVideo(film, { media: { talk: "talk.mp4" }, audio: [{ src: "music.mp3", volume: 0.4, fadeOut: 2 }], durationFrom: "talk", format: "mp4" });
 */
export {
  type Aspect,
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
export { type GraphicSpec, type SpecIssue, GraphicSpecSchema, SPEC_SCHEMA_URL, SPEC_VERSION, SpecAudioTrackSchema, parseSpec, specJsonSchema } from "./spec.js";
export { type LoadedSpec, type SpecReport, SOUND_REMOVED, isSpecFile, itemOfSpec, loadSpecFile, specFrom, specToOptions, validateSpec } from "./node/spec.js";
export {
  type AudioResult,
  type EncodePlan,
  type FrameJob,
  type MotionBlur,
  type RenderOptions,
  type Session,
  type StillFormat,
  type StillResult,
  type VideoFormat,
  type VideoResult,
  FORMAT_NOTES,
  VIDEO_FORMATS,
  blurOf,
  closeSession,
  defaultOutput,
  encodeFrames,
  pngEncode,
  programFrame,
  formatFromPath,
  frameDocument,
  openSession,
  readMedia,
  renderSheet,
  renderStill,
  renderVideo,
  sceneSheetTimes,
  sessionFrame,
  sessionMedia,
  sheetTimes,
  soundOf,
} from "./node/render.js";
export {
  type AudioMark,
  type AudioSegment,
  type AudioTrack,
  type Lut3d,
  type MediaInfo,
  type MediaKind,
  type PictureRef,
  MEDIA_LIMIT,
  applyLut,
  audioMarks,
  audioSegments,
  cutSegment,
  fillPictures,
  kindOf,
  mediaData,
  parseCube,
  pictureRefs,
  trackSegments,
  withoutAudioMarks,
} from "./media.js";
export { type EffectName, EFFECTS, GRADE_NOTES, GRADE_PRESETS } from "./media-runtime.js";
export { type LoadedMedia, type PrepareOptions, MediaHost, imageHeader, loadMediaSource, loadMediaSources, pictureRgba, probeMedia } from "./node/media.js";
export { type Mix, SAMPLE_RATE, mixAudio, wavEncode } from "./node/audio.js";
export { type CutoutOptions, type CutoutResult, type KeyOptions, cutout, keyChannel, keyPixels } from "./node/cutout.js";
export { type MatteMode, setMatteMode } from "./node/matte.js";
export { type AspectReport, type CaptionCost, type CheckReport, captionFrameCost, checkItem, describeReport } from "./node/check.js";
export { type AuditOptions, type FrameLayout, type FrameSource, type LayoutCode, type LayoutFinding, LAYOUT_CODES, auditLayout, auditProgram, contentBox, contrastRatio, describeFindings, luminance, readFrame } from "./node/layout.js";
export { FACE_METRICS, TEXT_BASELINE, capHeight } from "./metrics.js";
export { type InkExtent, fontFilesFor, fontFilesForDocument, inkExtent, measureText } from "./node/fonts.js";
export { type SearchHit, rankItems, searchWords } from "./search.js";
export { type CatalogSearch, MEANING_MODEL, type MeaningStatus, type SearchTier, installMeaningModel, meaningConsent, meaningModelDir, meaningModelInstalled, meaningStatus, meaningText, removeMeaningModel, searchCatalog, setMeaningConsent, volitoHome } from "./node/meaning-model.js";
export { StaticEmbedder, WordPiece, cosine } from "./meaning.js";
export { type CutKind, type PlacedCut, CUT_DIRECTIONS, CUT_KINDS, CUT_NOTES, scenesLength, scenesOf, scenesText, soloOf } from "./cuts.js";
export { ProgramError, ProgramRunner } from "./node/sandbox.js";
export { loadImage, loadMedia, normalizeWords, readStyleArg, readWords } from "./node/inputs.js";
export { FfmpegMissing, probeFfmpeg } from "./node/ffmpeg.js";
export { fontsDir, packageVersion } from "./node/paths.js";
export { ALL_STYLES, BUILTIN_STYLES, DEFAULT_STYLE, EDITOR_STYLES, RETIRED_STYLES, MG_API_REFERENCE, MG_ICON_NAMES, MG_SPRITE_NAMES, composeDesignMd, parseDesignMd } from "./engine.js";
export { PATTERN_NAMES, PATTERN_WORDS, type PatternName } from "./patterns.js";
export { AUTHORING_GUIDE, LIBRARY_GUIDE, MEDIA_GUIDE, MOTION_GUIDE } from "./guide.js";
export { type MotionConfig, type MotionInput, type MotionOverrides, type MotionSpec, DIRECTIONS, EASES, HITS, IDLES, MOODS, MOTION_KIT_CODE, MOVES, MOVE_NOTES, ORDERS, ORIGINS, SPLITS, normalizeMotion, parseMotionArgs } from "./kit.js";
