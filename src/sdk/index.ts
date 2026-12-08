/**
 * @monarcpro/volito-sdk: edit Volito Graphic specs from code. Open a spec, change it with typed edits or
 * data-shaped operations, undo and redo, mirror every change as JSON Patch, autosave through an adapter, keep a
 * template's changes as sparse overrides, and show it live in a <volito-player>. Headless and framework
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
export { type CanResult, type ChangeEvent, type DocumentEvents, type DocumentOptions, type HistoryEvent, type Origin, type PatchEvent, type PreviewAdapter, type ValidationReport, VolitoDocument } from "./document.js";
export { type GraphicEditOp, GRAPHIC_FIELDS, GraphicDocument, SPEC_SCHEMA_URL, checkGraphic, editGraphic } from "./graphic.js";
export type { GraphicSpec } from "./graphic.js";
export { type Issue, EditError } from "./fields.js";
export { type Catalog, type ItemFacts, type Library, type PropFacts, CATALOG_BASE, VOLITO_VERSION, libraryFromCatalog, libraryFromItems, loadLibrary } from "./library.js";
export { type PatchOp, PatchError, applyPatch, getAt, jsonEqual, parsePointer, pointer } from "./patch.js";
export { type MemoryAdapter, type PersistAdapter, createMemoryAdapter } from "./persist.js";
export { type PlayerLike, playerPreview } from "./preview.js";
export { parseSpec } from "../spec.js";
export { type CutKind, CUT_DIRECTIONS, CUT_KINDS, CUT_NOTES } from "../cuts.js";
export { EASES, HITS, IDLES, MOODS, MOVES } from "../motion-names.js";
