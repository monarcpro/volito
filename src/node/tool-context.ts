/**
 * VOLITO_TOOL_CONTEXT: how an agent harness (Claude Code, Codex, its own) tells one volito command what it
 * supports, so the command can do more for it — say which files it wrote and how far along it is, and wait its
 * turn instead of racing another command in the same project. Without the variable every command behaves as it
 * does in a terminal. Data only: no capability ever runs code the harness names, and none ever will.
 *
 *   VOLITO_TOOL_CONTEXT='{"version":1,"capabilities":{
 *     "events": {"transport": {"type": "ndjson-file", "path": "/tmp/call-42/events.ndjson"}, "progress": true},
 *     "project-lock": {"waitMs": 90000}
 *   }}'
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { dirname, extname, isAbsolute, join, resolve } from "node:path";
import { MotionError } from "../pack.js";

export const TOOL_CONTEXT_VERSION = 1;

/** What a harness declared, after reading: unknown capabilities and invalid values are left out. */
export interface ToolContext {
  events?: { path: string; progress: boolean };
  lock?: { waitMs: number };
}

/**
 * Read the declaration (VOLITO_TOOL_CONTEXT by default). A value that is not JSON, or another version, is no
 * declaration; capability names this version does not know are ignored, and so is a known one whose value is
 * invalid — a harness can declare capabilities newer than the volito it runs.
 */
export function readToolContext(raw: string | undefined = process.env.VOLITO_TOOL_CONTEXT): ToolContext {
  if (!raw?.trim()) return {};
  let doc: unknown;
  try {
    doc = JSON.parse(raw);
  } catch {
    return {};
  }
  const d = doc as { version?: unknown; capabilities?: Record<string, unknown> };
  if (!d || typeof d !== "object" || d.version !== TOOL_CONTEXT_VERSION || !d.capabilities || typeof d.capabilities !== "object") return {};
  const out: ToolContext = {};
  const ev = d.capabilities.events as { transport?: { type?: unknown; path?: unknown }; progress?: unknown } | undefined;
  if (ev?.transport?.type === "ndjson-file" && typeof ev.transport.path === "string" && isAbsolute(ev.transport.path)) out.events = { path: ev.transport.path, progress: ev.progress === true };
  const lock = d.capabilities["project-lock"] as { waitMs?: unknown } | undefined;
  if (lock && typeof lock.waitMs === "number" && Number.isFinite(lock.waitMs) && lock.waitMs >= 0) out.lock = { waitMs: Math.min(lock.waitMs, 3_600_000) };
  return out;
}

/** What a file a command wrote is for. Harnesses ignore roles they do not know; new ones come without a version change. */
export type ArtifactRole = "video" | "frames" | "frame" | "contact-sheet" | "audio" | "review-report" | "spec" | "bundle" | "source" | "cutout" | "matte";

const MEDIA_TYPES: Record<string, string> = {
  ".mov": "video/quicktime",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".gif": "image/gif",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".wav": "audio/wav",
  ".md": "text/markdown",
  ".json": "application/json",
  ".volito": "application/json",
};

export function mediaTypeOf(path: string): string {
  try {
    if (statSync(path).isDirectory()) return "inode/directory";
  } catch {
    // Not there (yet): go by its name.
  }
  return MEDIA_TYPES[extname(path).toLowerCase()] ?? "application/octet-stream";
}

/**
 * The events a command sends its harness: one JSON object per line, appended to the declared file. Its folder is
 * never created, and a write that fails prints one warning without failing the command. Several commands in one
 * shell call append to the same file; the harness reads it after the call exits.
 */
export class ToolEvents {
  private warned = false;
  private lastProgress = 0;

  constructor(
    private readonly ctx: ToolContext,
    readonly command: string,
  ) {}

  get enabled(): boolean {
    return !!this.ctx.events;
  }

  /** A file the command wrote (absolute path; it stays where the command saved it). */
  artifact(role: ArtifactRole, path: string, mediaType?: string): void {
    const abs = resolve(path);
    this.write({ version: TOOL_CONTEXT_VERSION, type: "artifact.created", command: this.command, artifact: { role, path: abs, mediaType: mediaType ?? mediaTypeOf(abs) } });
  }

  /** How far along it is (only when the harness asked for progress): at most twice a second, and the last one always. */
  progress(done: number, total: number): void {
    if (!this.ctx.events?.progress) return;
    const now = Date.now();
    if (done < total && now - this.lastProgress < 500) return;
    this.lastProgress = now;
    this.write({ version: TOOL_CONTEXT_VERSION, type: "progress", command: this.command, done, total });
  }

  private write(event: Record<string, unknown>): void {
    const path = this.ctx.events?.path;
    if (!path) return;
    try {
      if (!existsSync(dirname(path))) throw new Error(`no folder ${dirname(path)}`);
      appendFileSync(path, `${JSON.stringify(event)}\n`);
    } catch (e) {
      if (this.warned) return;
      this.warned = true;
      process.stderr.write(`volito: could not write tool events to ${path} (${(e as Error).message}); the command goes on\n`);
    }
  }
}

/** The lock file of a project folder. */
export function projectLockPath(dir: string): string {
  return join(resolve(dir), ".volito", "project.lock");
}

interface LockHolder {
  pid: number;
  command: string;
  host: string;
  startedAt: string;
}

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Take the project's lock (.volito/project.lock in `dir`) for one command, waiting up to waitMs for whoever
 * holds it. A lock whose process has exited on this machine is taken over; after waitMs the call throws,
 * naming the command and process that hold it. Returns the release (also run when the process exits).
 */
export async function acquireProjectLock(dir: string, command: string, waitMs: number, opts: { pollMs?: number } = {}): Promise<() => void> {
  const path = projectLockPath(dir);
  mkdirSync(dirname(path), { recursive: true });
  const me: LockHolder = { pid: process.pid, command, host: hostname(), startedAt: new Date().toISOString() };
  const deadline = Date.now() + waitMs;
  let poll = opts.pollMs ?? 100;
  let holder: LockHolder | undefined;
  for (;;) {
    try {
      writeFileSync(path, `${JSON.stringify(me)}\n`, { flag: "wx" });
      break;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    }
    try {
      holder = JSON.parse(readFileSync(path, "utf8")) as LockHolder;
    } catch {
      holder = undefined;
    }
    if (holder && holder.host === me.host && Number.isInteger(holder.pid) && !alive(holder.pid)) {
      // Its process is gone: the lock is stale. Take it over.
      try {
        unlinkSync(path);
      } catch {
        // Someone else took it over first; go round again.
      }
      continue;
    }
    if (Date.now() >= deadline) {
      const who = holder ? `volito ${holder.command} (process ${holder.pid}${holder.host !== me.host ? ` on ${holder.host}` : ""}, since ${holder.startedAt})` : "another volito command";
      throw new MotionError(`${who} holds this project's lock; waited ${Math.round(waitMs / 100) / 10} s. Run this again when it finishes${holder ? `; if that process is gone, delete ${path}` : ""}.`);
    }
    await sleep(Math.min(poll, Math.max(1, deadline - Date.now())));
    poll = Math.min(500, poll * 1.5);
  }
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    process.off("exit", release);
    try {
      const now = JSON.parse(readFileSync(path, "utf8")) as LockHolder;
      if (now.pid === me.pid && now.startedAt === me.startedAt) unlinkSync(path);
    } catch {
      // Already gone.
    }
  };
  process.on("exit", release);
  return release;
}

/** Run fn holding the project lock when the harness asked for one; as it is when not. */
export async function withProjectLock<T>(ctx: ToolContext, command: string, dir: string, fn: () => Promise<T>): Promise<T> {
  if (!ctx.lock) return fn();
  const release = await acquireProjectLock(dir, command, ctx.lock.waitMs);
  try {
    return await fn();
  } finally {
    release();
  }
}
