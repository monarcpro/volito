/**
 * Saving a document as it is edited. An adapter reads and writes text at a path; the SDK writes the latest
 * state after a short pause, never two writes at once and always in order, so a burst of edits is one write
 * and the last edit always wins. Failures are events, not exceptions: an edit never fails because a save did.
 */

export interface PersistAdapter {
  /** The text saved at `path`, or null when there is none. */
  read(path: string): Promise<string | null>;
  /** Save `data` at `path`, replacing what is there. */
  write(path: string, data: string): Promise<void>;
}

/** An adapter that keeps files in memory: for tests, demos and sessions that need no disk. */
export interface MemoryAdapter extends PersistAdapter {
  /** What has been written, by path. */
  readonly files: Map<string, string>;
}

export function createMemoryAdapter(initial: Record<string, string> = {}): MemoryAdapter {
  const files = new Map(Object.entries(initial));
  return {
    files,
    read: async (path) => files.get(path) ?? null,
    write: async (path, data) => {
      files.set(path, data);
    },
  };
}

/**
 * The write queue behind autosave: `schedule()` after every change, `flush()` to write now and wait.
 * `snapshot()` is read when the write happens, so the newest state is what gets saved.
 */
export class PersistQueue {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;
  private running: Promise<void> | null = null;

  constructor(
    private readonly adapter: PersistAdapter,
    private readonly path: string,
    private readonly delayMs: number,
    private readonly snapshot: () => string,
    private readonly report: (event: { ok: true; path: string } | { ok: false; path: string; error: Error }) => void,
  ) {}

  schedule(): void {
    this.dirty = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.drain();
    }, this.delayMs);
  }

  /** Write anything pending now, and wait for every write to finish. */
  async flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    await this.drain();
  }

  /** Stop waiting to write (pending changes are dropped unless flushed first). */
  cancel(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.dirty = false;
  }

  private drain(): Promise<void> {
    if (this.running) {
      // A write is under way: this one goes after it, with whatever is newest by then.
      return this.running.then(() => this.drain());
    }
    if (!this.dirty) return Promise.resolve();
    this.dirty = false;
    const data = this.snapshot();
    this.running = this.adapter
      .write(this.path, data)
      .then(
        () => this.report({ ok: true, path: this.path }),
        (err: unknown) => this.report({ ok: false, path: this.path, error: err instanceof Error ? err : new Error(String(err)) }),
      )
      .finally(() => {
        this.running = null;
      });
    return this.running.then(() => (this.dirty ? this.drain() : undefined));
  }
}
