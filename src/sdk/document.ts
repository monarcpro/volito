/**
 * The editing session: one immutable state, edits planned as JSON patches, batches, undo and redo, change
 * events, autosave, template overrides and a live preview. A kind of document (the Graphic spec) says which
 * edits exist and what makes it valid; everything else lives here.
 */
import { type Issue, EditError, diffOverrides } from "./fields.js";
import type { Library } from "./library.js";
import { type PatchOp, PatchError, applyPatch, freezeJson } from "./patch.js";
import { type PersistAdapter, PersistQueue } from "./persist.js";

/** Who made a change: an edit here, undo, redo, patches from elsewhere, or a name of your own ("ui:color-picker"). */
export type Origin = "local" | "undo" | "redo" | "remote" | (string & {});

/** An edit made here: a method, dispatch or batch with no origin of its own. */
export const ORIGIN_LOCAL = "local";
/** The document's own undo. */
export const ORIGIN_UNDO = "undo";
/** The document's own redo. */
export const ORIGIN_REDO = "redo";
/** Patches from elsewhere (applyPatches with no origin of its own): a teammate, a server, your own history replayed. */
export const ORIGIN_REMOTE = "remote";

/** The version of the patch event's format: a host storing patches checks it. */
export const PATCH_FORMAT_VERSION = 1;

export interface ChangeEvent<T> {
  /** The document after the change (frozen; read it, keep it, never change it). */
  doc: T;
  origin: Origin;
  /** The label given to the edit or batch, if any. */
  label?: string;
}

/** What validate() returns. */
export interface ValidationReport {
  ok: boolean;
  errors: Issue[];
  warnings: Issue[];
}

export interface PatchEvent {
  /** The format of this event, 1: check it before you store patches to replay later. */
  formatVersion: typeof PATCH_FORMAT_VERSION;
  /** What changed, as JSON Patch (RFC 6902) against the document before the change. */
  patches: PatchOp[];
  /** What turns it back, in order. */
  inversePatches: PatchOp[];
  origin: Origin;
  label?: string;
  /** The edits that made it ("setProps", "setMotion" …, once each, in order); undo and redo carry the edit's own; [] for applyPatches. */
  opTypes: string[];
}

export interface HistoryEvent {
  canUndo: boolean;
  canRedo: boolean;
  /** The labels of the edits undo and redo would act on. */
  undoLabel?: string;
  redoLabel?: string;
  /** How many steps undo and redo can go. */
  undoDepth: number;
  redoDepth: number;
}

export interface DocumentEvents<T> {
  change: ChangeEvent<T>;
  patch: PatchEvent;
  history: HistoryEvent;
  "persist:saved": { path: string };
  "persist:error": { path: string; error: Error };
}

/** What a preview may use of the document it shows: read it, and make an edit (a drag on the canvas, say). */
export interface PreviewDocument<T = unknown> {
  readonly doc: T;
  dispatch(op: { type: string }, opts?: { origin?: Origin; label?: string }): PatchOp[];
  /** End a run of quick edits: the next one is an undo step of its own. */
  checkpoint(): void;
}

/** Somewhere to show the document as it changes, such as a <volito-player> (see playerPreview and canvasPreview). */
export interface PreviewAdapter<T = unknown> {
  update(doc: T, change: { origin: Origin }): void;
  /** Called with the document once the preview is given to it (before the first update). */
  attach?(document: PreviewDocument<T>): void;
  dispose?(): void;
}

export interface DocumentOptions<T = unknown> {
  /** Keep an undo stack (true; or { limit } entries, 200 by default). Off when the host keeps history itself. */
  history?: boolean | { limit?: number };
  /**
   * Quick edits of the same kind are one undo step: the same edits on the same fields, with the same label and
   * origin, each within this many ms of the last (300). A slider drag is then one step, not hundreds. 0: every edit
   * is its own step. checkpoint() ends a run early.
   */
  coalesceMs?: number;
  /**
   * The origins whose edits go on the undo stack. By default every edit made here does (whatever its origin), and
   * applyPatches only when asked (history: true); given a list, only edits and patches with those origins do.
   */
  trackedOrigins?: readonly Origin[];
  /** Save after every change through this adapter. */
  persist?: PersistAdapter;
  /** Where to save (graphic.json). */
  persistPath?: string;
  /** How long to wait after a change before saving, ms (250). A burst of edits is one write. */
  persistDelay?: number;
  /** The library the document's graphic comes from: checks against the real item. */
  library?: Library;
  /**
   * Template mode: sparse changes over the document you open, as dot paths ("props.title": "…",
   * "style": "cobalt", null to remove). Later edits add to them; getOverrides() returns the set to store.
   */
  overrides?: Record<string, unknown>;
  /** Show every change here (see playerPreview). */
  preview?: PreviewAdapter<T>;
  /** Refuse an edit that leaves the document invalid where it was valid (true). */
  strict?: boolean;
}

interface Entry {
  patches: PatchOp[];
  inverse: PatchOp[];
  label?: string;
  opTypes: string[];
  /** What a quick edit after it must match to join it (none: it never takes another). */
  key?: string;
  /** When it last changed, ms. */
  at: number;
}

type Listener = (e: never) => void;

export type CanResult = { ok: true } | { ok: false; reason: string; issues: Issue[] };

export abstract class VolitoDocument<T extends object, Op extends { type: string }> {
  /** The library given when the document was opened, if any. */
  readonly library: Library | undefined;
  protected state: T;
  /** The document as opened, before overrides: what getOverrides() is measured against. */
  private readonly base: T;
  private readonly overridesMode: boolean;
  private readonly strict: boolean;
  private readonly historyLimit: number;
  private readonly coalesceMs: number;
  private readonly tracked: ReadonlySet<Origin> | null;
  private undoStack: Entry[] = [];
  private redoStack: Entry[] = [];
  /** Set by undo, redo and checkpoint(): the next edit starts a step of its own. */
  private sealed = false;
  private batching: { depth: number; start: T; patches: PatchOp[]; inverse: PatchOp[]; label?: string; origin: Origin; opTypes: string[] } | null = null;
  private readonly listeners = new Map<string, Set<Listener>>();
  private readonly persistQueue: PersistQueue | null;
  private preview: PreviewAdapter<T> | null;
  private issueCache: { state: T; errors: Issue[] } | null = null;
  private disposed = false;

  protected constructor(initial: T, options: DocumentOptions<T>, defaultPath: string) {
    this.library = options.library;
    this.strict = options.strict !== false;
    this.historyLimit = options.history === false ? 0 : typeof options.history === "object" ? Math.max(1, Math.floor(options.history.limit ?? 200)) : 200;
    this.coalesceMs = Math.max(0, Number(options.coalesceMs ?? 300) || 0);
    this.tracked = options.trackedOrigins ? new Set(options.trackedOrigins) : null;
    this.base = freezeJson(initial, "the document");
    this.state = this.base;
    this.overridesMode = options.overrides !== undefined;
    if (options.overrides) {
      const patches: PatchOp[] = [];
      let doc = this.base;
      for (const [key, value] of Object.entries(options.overrides)) {
        const step = this.overridePatches(doc, key, value);
        doc = applyPatch(doc, step).doc;
        patches.push(...step);
      }
      this.state = doc;
    }
    this.persistQueue = options.persist
      ? new PersistQueue(options.persist, options.persistPath ?? defaultPath, Math.max(0, options.persistDelay ?? 250), () => this.serialize(), (r) => (r.ok ? this.emit("persist:saved", { path: r.path }) : this.emit("persist:error", { path: r.path, error: r.error })))
      : null;
    this.preview = options.preview ?? null;
    this.preview?.attach?.(this);
    this.preview?.update(this.state, { origin: "local" });
  }

  // ------------------------------------------------------------------------------------------
  // What a document kind provides
  // ------------------------------------------------------------------------------------------

  /** The patches an operation makes on `doc`; throws EditError when it cannot apply. */
  protected abstract plan(op: Op, doc: T): PatchOp[];
  /** The errors in a document (for strict mode): an edit may not add any. */
  protected abstract errorsOf(doc: T): Issue[];
  /** Operations that add, remove, move or rename parts, which template mode refuses. */
  protected abstract structural(op: Op): boolean;
  /** Patches for one override key on `doc`. */
  protected abstract overridePatches(doc: T, key: string, value: unknown): PatchOp[];
  /** The overrides that turn `base` into `doc`. */
  protected overridesOf(base: T, doc: T): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    diffOverrides(base, doc, [], out);
    return out;
  }

  // ------------------------------------------------------------------------------------------
  // Reading
  // ------------------------------------------------------------------------------------------

  /** The document now: a frozen snapshot that never changes (each edit makes a new one). */
  get doc(): T {
    return this.state;
  }

  toJSON(): T {
    return this.state;
  }

  /** The document as JSON text (two-space indent and a final newline, as Volito writes files). */
  serialize(space: number | string = 2): string {
    return `${JSON.stringify(this.state, null, space)}\n`;
  }

  /** Template mode: the sparse changes over the template, to store instead of the whole document. */
  getOverrides(): Record<string, unknown> {
    return this.overridesOf(this.base, this.state);
  }

  // ------------------------------------------------------------------------------------------
  // Editing
  // ------------------------------------------------------------------------------------------

  /** Apply an edit operation; returns the patches it made (none when nothing changed). Throws EditError when it cannot apply. */
  dispatch(op: Op, opts: { origin?: Origin; label?: string } = {}): PatchOp[] {
    this.alive();
    const { doc, patches, inverse } = this.prepare(op, this.state);
    if (!patches.length) return [];
    const origin = opts.origin ?? ORIGIN_LOCAL;
    this.commit(doc, patches, inverse, origin, opts.label, this.tracks(origin), [op.type]);
    return patches;
  }

  /** Whether an operation would apply now, and why not when it would not. Changes nothing. */
  can(op: Op): CanResult {
    try {
      this.alive();
      this.prepare(op, this.state);
      return { ok: true };
    } catch (err) {
      if (err instanceof EditError) return { ok: false, reason: err.message, issues: err.issues };
      if (err instanceof PatchError) return { ok: false, reason: err.message, issues: [] };
      throw err;
    }
  }

  /**
   * Run several edits as one: one undo step, one change event and one save. If `fn` throws, every edit in it is
   * undone and the error is passed on.
   */
  batch<R>(fn: () => R, opts: { label?: string; origin?: Origin } = {}): R {
    this.alive();
    if (this.batching) {
      this.batching.depth++;
      try {
        return fn();
      } finally {
        this.batching.depth--;
      }
    }
    this.batching = { depth: 1, start: this.state, patches: [], inverse: [], label: opts.label, origin: opts.origin ?? ORIGIN_LOCAL, opTypes: [] };
    let result: R;
    try {
      result = fn();
    } catch (err) {
      this.state = this.batching.start;
      this.batching = null;
      throw err;
    }
    const b = this.batching;
    this.batching = null;
    if (b.patches.length) this.commit(this.state, b.patches, b.inverse, b.origin, b.label, this.tracks(b.origin), b.opTypes, true);
    return result;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /** Undo the last edit or batch. Returns false when there is nothing to undo. */
  undo(): boolean {
    return this.step(this.undoStack, this.redoStack, "undo");
  }

  /** Redo the last undone edit or batch. Returns false when there is nothing to redo. */
  redo(): boolean {
    return this.step(this.redoStack, this.undoStack, "redo");
  }

  clearHistory(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.emitHistory();
  }

  /** End a run of quick edits (see coalesceMs): the next edit is an undo step of its own, however soon it comes. Call it when a gesture ends. */
  checkpoint(): void {
    this.sealed = true;
  }

  /**
   * Apply patches made elsewhere: a collaborator's edits, or your own history replayed. They are not checked
   * against the document's rules and, unless `history` is true, not added to the undo stack. The change event
   * carries `origin` ("remote" by default), so a host can skip the patches it sent itself.
   */
  applyPatches(patches: readonly PatchOp[], opts: { origin?: Origin; label?: string; history?: boolean } = {}): void {
    this.alive();
    if (this.batching) throw new EditError("applyPatches cannot run inside a batch");
    const { doc, inverse } = applyPatch(this.state, patches);
    const origin = opts.origin ?? ORIGIN_REMOTE;
    this.commit(doc, [...patches], inverse, origin, opts.label, opts.history ?? (this.tracked ? this.tracked.has(origin) : false), []);
  }

  // ------------------------------------------------------------------------------------------
  // Events, saving, the end
  // ------------------------------------------------------------------------------------------

  /** Listen for an event; returns the function that stops listening. */
  on<K extends keyof DocumentEvents<T>>(type: K, fn: (e: DocumentEvents<T>[K]) => void): () => void {
    let set = this.listeners.get(type);
    if (!set) this.listeners.set(type, (set = new Set()));
    set.add(fn as Listener);
    return () => set!.delete(fn as Listener);
  }

  /** Save anything not yet saved, and wait for it. */
  async flush(): Promise<void> {
    await this.persistQueue?.flush();
  }

  /** Show changes somewhere else from now on (replaces the preview given when opening). */
  setPreview(preview: PreviewAdapter<T> | null): void {
    this.preview?.dispose?.();
    this.preview = preview;
    preview?.attach?.(this);
    preview?.update(this.state, { origin: ORIGIN_LOCAL });
  }

  /**
   * End the session: listeners and the preview are released, and edits after this throw. A save that is still
   * waiting is started, not awaited: call flush() first to be sure the last edit is on disk.
   */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.persistQueue) void this.persistQueue.flush();
    this.preview?.dispose?.();
    this.preview = null;
    this.listeners.clear();
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  // ------------------------------------------------------------------------------------------
  // Inside
  // ------------------------------------------------------------------------------------------

  private alive(): void {
    if (this.disposed) throw new EditError("this document was disposed");
  }

  private prepare(op: Op, from: T): { doc: T; patches: PatchOp[]; inverse: PatchOp[] } {
    if (!op || typeof op !== "object" || typeof op.type !== "string") throw new EditError("an edit is an object with a type", op);
    if (this.overridesMode && this.structural(op)) throw new EditError(`${op.type} changes the template's structure, which template mode keeps as it is`, op);
    const patches = this.plan(op, from);
    if (!patches.length) return { doc: from, patches, inverse: [] };
    let applied: { doc: T; inverse: PatchOp[] };
    try {
      applied = applyPatch(from, patches);
    } catch (err) {
      if (err instanceof PatchError || err instanceof TypeError) throw new EditError(err.message, op);
      throw err;
    }
    if (this.strict) {
      const before = new Set(this.errors(from).map(issueKey));
      const fresh = this.errors(applied.doc).filter((i) => !before.has(issueKey(i)));
      if (fresh.length) throw new EditError(`${op.type} would leave the document invalid: ${fresh.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join("; ")}`, op, fresh);
    }
    return { doc: applied.doc, patches, inverse: applied.inverse };
  }

  private errors(doc: T): Issue[] {
    if (this.issueCache?.state === doc) return this.issueCache.errors;
    const errors = this.errorsOf(doc);
    this.issueCache = { state: doc, errors };
    return errors;
  }

  /** Whether an edit with this origin goes on the undo stack. */
  private tracks(origin: Origin): boolean {
    return this.tracked ? this.tracked.has(origin) : true;
  }

  private commit(doc: T, patches: PatchOp[], inverse: PatchOp[], origin: Origin, label: string | undefined, record: boolean, opTypes: string[], closingBatch = false): void {
    this.state = doc;
    if (this.batching && !closingBatch) {
      this.batching.patches.push(...patches);
      this.batching.inverse.unshift(...inverse);
      for (const t of opTypes) if (!this.batching.opTypes.includes(t)) this.batching.opTypes.push(t);
      return;
    }
    if (record && this.historyLimit > 0) {
      const now = Date.now();
      const key = opTypes.length ? `${origin}\u0000${label ?? ""}\u0000${opTypes.join(",")}\u0000${[...new Set(patches.map((p) => p.path))].sort().join("\u0001")}` : undefined;
      const top = this.undoStack[this.undoStack.length - 1];
      if (key && top && top.key === key && !this.sealed && !this.redoStack.length && this.coalesceMs > 0 && now - top.at <= this.coalesceMs) {
        // A quick edit of the same kind: one step with the last (undo turns both back).
        top.patches = [...top.patches, ...patches];
        top.inverse = [...inverse, ...top.inverse];
        top.at = now;
      } else {
        this.undoStack.push({ patches, inverse, ...(label ? { label } : {}), opTypes, ...(key ? { key } : {}), at: now });
        if (this.undoStack.length > this.historyLimit) this.undoStack.shift();
      }
      this.redoStack = [];
      this.sealed = false;
    }
    this.announce(patches, inverse, origin, label, opTypes);
    if (record) this.emitHistory();
  }

  private step(from: Entry[], to: Entry[], origin: "undo" | "redo"): boolean {
    this.alive();
    if (this.batching) throw new EditError(`${origin} cannot run inside a batch`);
    const entry = from.pop();
    if (!entry) return false;
    const patches = origin === "undo" ? entry.inverse : entry.patches;
    let doc: T;
    let inverse: PatchOp[];
    try {
      ({ doc, inverse } = applyPatch(this.state, patches));
    } catch (err) {
      // The document moved on in a way this history does not know (patches from elsewhere): start it afresh.
      this.undoStack = [];
      this.redoStack = [];
      this.emitHistory();
      throw new EditError(`cannot ${origin}: the document changed outside this history (${(err as Error).message}); the history was cleared`);
    }
    this.state = doc;
    to.push(entry);
    this.sealed = true;
    this.announce(patches, inverse, origin, entry.label, entry.opTypes);
    this.emitHistory();
    return true;
  }

  private announce(patches: PatchOp[], inverse: PatchOp[], origin: Origin, label: string | undefined, opTypes: string[]): void {
    this.emit("patch", { formatVersion: PATCH_FORMAT_VERSION, patches, inversePatches: inverse, origin, ...(label ? { label } : {}), opTypes: [...opTypes] });
    this.emit("change", { doc: this.state, origin, ...(label ? { label } : {}) });
    this.persistQueue?.schedule();
    if (this.preview) {
      try {
        this.preview.update(this.state, { origin });
      } catch (err) {
        queueMicrotask(() => {
          throw err;
        });
      }
    }
  }

  private emitHistory(): void {
    const u = this.undoStack[this.undoStack.length - 1], r = this.redoStack[this.redoStack.length - 1];
    this.emit("history", { canUndo: !!u, canRedo: !!r, ...(u?.label ? { undoLabel: u.label } : {}), ...(r?.label ? { redoLabel: r.label } : {}), undoDepth: this.undoStack.length, redoDepth: this.redoStack.length });
  }

  private emit<K extends keyof DocumentEvents<T>>(type: K, event: DocumentEvents<T>[K]): void {
    const set = this.listeners.get(type);
    if (!set?.size) {
      if (type === "persist:error") console.warn(`volito sdk: saving ${(event as { path: string }).path} failed: ${(event as { error: Error }).error.message}`);
      return;
    }
    for (const fn of [...set]) {
      try {
        (fn as (e: DocumentEvents<T>[K]) => void)(event);
      } catch (err) {
        // A listener's own error must not break the edit that triggered it.
        queueMicrotask(() => {
          throw err;
        });
      }
    }
  }
}

const issueKey = (i: Issue) => `${i.path}\u0000${i.message}`;
