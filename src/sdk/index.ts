/**
 * @monarcpro/volito-sdk: edit Volito films and Graphic specs from code. Open a document, change it with typed
 * edits or data-shaped operations, undo and redo, mirror every change as JSON Patch, autosave through an
 * adapter, keep a template's changes as sparse overrides, and show it live in a <volito-player>. Headless and
 * framework neutral: it runs in browsers, Workers and Node, and never renders (the volito CLI and Node API do).
 *
 *   import { editFilm } from "@monarcpro/volito-sdk";
 *   const film = editFilm(json);
 *   film.setProps("hook", { question: "Still editing by hand?" });
 *   film.batch(() => {
 *     film.setTransition("turn", "push");
 *     film.setStyle("cobalt");
 *   });
 *   const saved = film.serialize();
 */
export { type CanResult, type ChangeEvent, type DocumentEvents, type DocumentOptions, type HistoryEvent, type Origin, type PatchEvent, type PreviewAdapter, VolitoDocument } from "./document.js";
export { type FilmEditOp, type FilmOptions, type FilmTiming, type SceneInfo, type SceneQuery, type ScenePlace, type ValidationReport, FILM_FIELDS, FILM_SCHEMA_URL, FilmDocument, SCENE_FIELDS, checkFilm, editFilm, timelineOf } from "./film.js";
export type { FilmScene, FilmSpec, FilmTransition, Timeline } from "./film.js";
export { type GraphicEditOp, GRAPHIC_FIELDS, GraphicDocument, SPEC_SCHEMA_URL, checkGraphic, editGraphic } from "./graphic.js";
export type { GraphicSpec } from "./graphic.js";
export { type Issue, EditError } from "./fields.js";
export { type Catalog, type ItemFacts, type Library, type PropFacts, CATALOG_BASE, VOLITO_VERSION, libraryFromCatalog, libraryFromItems, loadLibrary } from "./library.js";
export { type PatchOp, PatchError, applyPatch, getAt, jsonEqual, parsePointer, pointer } from "./patch.js";
export { type MemoryAdapter, type PersistAdapter, createMemoryAdapter } from "./persist.js";
export { type PlayerLike, playerPreview } from "./preview.js";
export { SCENE_ID } from "./refs.js";
export { MIX_KINDS, MIX_DIRECTIONS, MIX_NOTES, parseFilm, resolveTimeline } from "../film.js";
export type { MixKind, PlacedScene, PlacedTransition } from "../film.js";
export { parseSpec } from "../spec.js";
export { EASES, HITS, IDLES, MOODS, MOVES } from "../motion-names.js";
