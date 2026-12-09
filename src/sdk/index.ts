/**
 * @monarcpro/volito-sdk: edit Volito Graphic specs from code. Open a spec, change it with typed edits or
 * data-shaped operations, undo and redo, mirror every change as JSON Patch, autosave through an adapter, keep a
 * template's changes as sparse overrides, show it live in a <volito-player> and edit it there (select a part,
 * drag it). Read it back as an inspector needs: source, props, parts, media. Headless and framework
 * neutral: it runs in browsers, Workers and Node, and never renders (the volito CLI and Node API do).
 *
 *   import { editGraphic } from "@monarcpro/volito-sdk";
 *   const g = editGraphic({ volito: 1, item: "essentials/lower-third", props: { name: "Priya Sharma" } });
 *   g.batch(() => {
 *     g.setProps({ role: "Product designer" });
 *     g.setStyle("cobalt");
 *   });
 *   const saved = g.serialize();
 */
export {
  type CanResult,
  type ChangeEvent,
  type DocumentEvents,
  type DocumentOptions,
  type HistoryEvent,
  type Origin,
  type PatchEvent,
  type PreviewAdapter,
  type PreviewDocument,
  type ValidationReport,
  ORIGIN_LOCAL,
  ORIGIN_REDO,
  ORIGIN_REMOTE,
  ORIGIN_UNDO,
  PATCH_FORMAT_VERSION,
  VolitoDocument,
} from "./document.js";
export { type GraphicEditOp, type GraphicSource, type MediaView, type PartView, type PropView, type SpecAudioTrack, GRAPHIC_FIELDS, GraphicDocument, SPEC_SCHEMA_URL, checkGraphic, editGraphic, partsInCode } from "./graphic.js";
export type { GraphicSpec } from "./graphic.js";
export { type Issue, EditError } from "./fields.js";
export { type Catalog, type ItemFacts, type Library, type PropFacts, CATALOG_BASE, VOLITO_VERSION, libraryFromCatalog, libraryFromItems, loadLibrary } from "./library.js";
export { type PatchOp, PatchError, applyPatch, getAt, jsonEqual, parsePointer, pointer } from "./patch.js";
export { type MemoryAdapter, type PersistAdapter, createMemoryAdapter } from "./persist.js";
export { type PlayerLike, playerPreview } from "./preview.js";
export { type CanvasPlayer, type CanvasPreview, type Draft, type SelectionChange, canvasPreview } from "./canvas.js";
export { parseSpec } from "../spec.js";
export { type CutKind, CUT_DIRECTIONS, CUT_KINDS, CUT_NOTES } from "../cuts.js";
export { EASES, HITS, IDLES, MOODS, MOVES } from "../motion-names.js";
