/**
 * Editing on the canvas: a <volito-player> as the document's preview that also finds the part under the pointer,
 * keeps a selection, and moves a part while you drag it without touching the document, which changes once, as one
 * undo step, when the drag ends.
 *
 *   const preview = canvasPreview(document.querySelector("volito-player"));
 *   const g = editGraphic(json, { preview });            // the preview shows every change and commits drags to g
 *   player.addEventListener("pointerdown", (e) => {
 *     const part = preview.partAt(e.clientX, e.clientY);
 *     preview.select(part ? [part] : []);
 *     if (part) preview.beginDrag(part, e.clientX, e.clientY);
 *   });
 *   addEventListener("pointermove", (e) => preview.dragTo(e.clientX, e.clientY));
 *   addEventListener("pointerup", () => preview.commitPreview());
 */
import type { Origin, PreviewAdapter, PreviewDocument } from "./document.js";
import { type PlayerLike, playerPreview } from "./preview.js";

/** A part shown moved: graphic pixels (the graphic's own size, not the screen's). */
export interface Draft {
  part: string;
  dx: number;
  dy: number;
}

/** What canvasPreview needs from a player: the <volito-player> element of volito 0.10 and later has it. */
export interface CanvasPlayer extends PlayerLike {
  readonly graphicSize: { width: number; height: number } | null;
  toGraphicPoint(clientX: number, clientY: number, opts?: { outside?: boolean }): { x: number; y: number } | null;
  partAt(clientX: number, clientY: number, opts?: { tolerance?: number }): { part: string } | null;
  isProvablyEmptyAt(clientX: number, clientY: number): boolean;
  setDraft(d: Draft | null, opts?: { untilRebuild?: boolean }): unknown;
  setSelection(parts: readonly string[]): void;
}

export interface SelectionChange {
  selection: string[];
  previous: string[];
}

export interface CanvasPreview extends PreviewAdapter<object> {
  /** The named part at a point on the page (clientX, clientY), topmost first; null when no part is drawn there. */
  partAt(clientX: number, clientY: number): string | null;
  /** Whether nothing of the graphic is drawn at a point on the page: let the click through to what is under it. */
  isProvablyEmptyAt(clientX: number, clientY: number): boolean;
  /** The parts selected (outlined on the player). */
  readonly selection: readonly string[];
  /** Select parts ([] clears); `additive` adds them to the selection (shift-click). Fires selectionchange when it changes. */
  select(parts: readonly string[], opts?: { additive?: boolean }): void;
  /** Listen for selection changes; returns the function that stops listening. */
  onSelectionChange(fn: (e: SelectionChange) => void): () => void;
  /** Start dragging a part from a point on the page; false before the graphic loads. */
  beginDrag(part: string, clientX: number, clientY: number): boolean;
  /** The pointer moved: the part follows it on screen. The document does not change. */
  dragTo(clientX: number, clientY: number): void;
  /** Show a part moved by (dx, dy) graphic pixels, without changing the document (arrow-key nudges, your own drag maths). */
  applyDraft(d: Draft): void;
  /** The move shown and not yet kept, if any. */
  readonly draft: Draft | null;
  /**
   * Keep the move: one setMotion edit that sets the part's offset (px at 1080), one undo step, labelled "Move <part>".
   * The part never jumps back while the player rebuilds. Returns whether the document changed.
   */
  commitPreview(opts?: { label?: string; origin?: Origin }): boolean;
  /** Drop the move: the part goes back and nothing changes. */
  cancelPreview(): void;
}

/** An offset as the kit reads it: { x, y }, [x, y] or "x,y". */
function offsetOf(v: unknown): { x: number; y: number } | null {
  let x: unknown, y: unknown;
  if (typeof v === "string") [x, y] = v.split(/\s*[, ]\s*/).filter(Boolean);
  else if (Array.isArray(v)) [x, y] = v;
  else if (v && typeof v === "object") ({ x, y } = v as { x?: unknown; y?: unknown });
  else return null;
  const nx = Number(x ?? 0) || 0, ny = Number(y ?? 0) || 0;
  return { x: nx, y: ny };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * A preview on a <volito-player> for editing on the canvas: it shows every change (as playerPreview does) and adds
 * hit-testing, a selection and drafts. Give it to editGraphic as `preview` and it commits drags to that document.
 */
export function canvasPreview(player: CanvasPlayer, opts: { delay?: number } = {}): CanvasPreview {
  const base = playerPreview(player, opts);
  let doc: PreviewDocument<object> | null = null;
  let selection: readonly string[] = Object.freeze([]);
  const listeners = new Set<(e: SelectionChange) => void>();
  let draft: Draft | null = null;
  let drag: { part: string; x: number; y: number } | null = null;
  let gone = false;

  const show = (d: Draft | null, keep = false) => {
    try {
      void Promise.resolve(player.setDraft(d, keep ? { untilRebuild: true } : {})).catch(() => {});
    } catch {
      // A player that cannot show it: the document is still right.
    }
  };

  const preview: CanvasPreview = {
    update(d, change) {
      base.update(d, change);
    },
    attach(document) {
      doc = document;
    },
    dispose() {
      if (gone) return;
      gone = true;
      base.dispose?.();
      if (draft) show(null);
      draft = null;
      drag = null;
      player.setSelection([]);
      listeners.clear();
    },
    partAt(clientX, clientY) {
      return player.partAt(clientX, clientY)?.part ?? null;
    },
    isProvablyEmptyAt(clientX, clientY) {
      return player.isProvablyEmptyAt(clientX, clientY);
    },
    get selection() {
      return selection;
    },
    select(parts, o = {}) {
      if (gone) return;
      const next = [...new Set([...(o.additive ? selection : []), ...parts].filter((p) => typeof p === "string" && p))];
      if (next.length === selection.length && next.every((p, i) => p === selection[i])) return;
      const previous = [...selection];
      selection = Object.freeze(next);
      player.setSelection(selection);
      for (const fn of [...listeners]) {
        try {
          fn({ selection: [...selection], previous });
        } catch (err) {
          queueMicrotask(() => {
            throw err;
          });
        }
      }
    },
    onSelectionChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    beginDrag(part, clientX, clientY) {
      const p = gone || !part ? null : player.toGraphicPoint(clientX, clientY, { outside: true });
      if (!p) return false;
      drag = { part, x: p.x, y: p.y };
      draft = { part, dx: 0, dy: 0 };
      return true;
    },
    dragTo(clientX, clientY) {
      if (!drag) return;
      const p = player.toGraphicPoint(clientX, clientY, { outside: true });
      if (p) preview.applyDraft({ part: drag.part, dx: p.x - drag.x, dy: p.y - drag.y });
    },
    applyDraft(d) {
      if (gone || !d || typeof d.part !== "string" || !d.part) return;
      draft = { part: d.part, dx: Number(d.dx) || 0, dy: Number(d.dy) || 0 };
      show(draft);
    },
    get draft() {
      return draft ? { ...draft } : null;
    },
    commitPreview(o = {}) {
      const d = draft;
      draft = null;
      drag = null;
      if (!d) return false;
      const size = player.graphicSize;
      if (!doc || !size || (!d.dx && !d.dy)) {
        show(null);
        return false;
      }
      // Offsets are px at 1080 (the shorter side), like every distance in a part's motion.
      const k = Math.min(size.width, size.height) / 1080;
      const motion = ((doc.doc as { motion?: Record<string, Record<string, unknown> | undefined> }).motion ?? {}) as Record<string, Record<string, unknown> | undefined>;
      const had = offsetOf(motion[d.part]?.offset) ?? offsetOf(motion["*"]?.offset) ?? { x: 0, y: 0 };
      const next = { x: round2(had.x + d.dx / k), y: round2(had.y + d.dy / k) };
      // Keep showing the move until the rebuilt graphic draws it, so the part never jumps back.
      show(d, true);
      let changed = false;
      try {
        changed = doc.dispatch({ type: "setMotion", part: d.part, motion: { offset: next } } as { type: string }, { label: o.label ?? `Move ${d.part}`, ...(o.origin ? { origin: o.origin } : {}) }).length > 0;
      } catch (err) {
        show(null);
        throw err;
      }
      doc.checkpoint();
      if (!changed) show(null);
      return changed;
    },
    cancelPreview() {
      if (draft) show(null);
      draft = null;
      drag = null;
    },
  };
  return preview;
}
