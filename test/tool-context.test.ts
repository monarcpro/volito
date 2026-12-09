import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { hostname, tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { ToolEvents, acquireProjectLock, mediaTypeOf, projectLockPath, readToolContext } from "../src/node/tool-context.js";

const dir = mkdtempSync(join(tmpdir(), "volito-tool-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const ctx = (capabilities: Record<string, unknown>, version: unknown = 1) => JSON.stringify({ version, capabilities });
const lines = (file: string) => readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l) as Record<string, unknown>);

describe("reading VOLITO_TOOL_CONTEXT", () => {
  it("is no declaration when it is missing, not JSON, or another version", () => {
    expect(readToolContext(undefined)).toEqual({});
    expect(readToolContext("{nope")).toEqual({});
    expect(readToolContext(ctx({ "project-lock": { waitMs: 10 } }, 2))).toEqual({});
  });
  it("keeps what it knows, ignores the rest and invalid values", () => {
    const events = join(dir, "e.ndjson");
    expect(readToolContext(ctx({ events: { transport: { type: "ndjson-file", path: events } }, "project-lock": { waitMs: 90000 }, "check-review": { x: true }, future: 1 }))).toEqual({ events: { path: events, progress: false }, lock: { waitMs: 90000 } });
    // A relative path, another transport, a negative wait: each left out on its own.
    expect(readToolContext(ctx({ events: { transport: { type: "ndjson-file", path: "rel.ndjson" } }, "project-lock": { waitMs: -1 } }))).toEqual({});
    expect(readToolContext(ctx({ events: { transport: { type: "socket", path: events } }, "project-lock": { waitMs: "90s" } }))).toEqual({});
    expect(readToolContext(ctx({ events: { transport: { type: "ndjson-file", path: events }, progress: true } }))).toEqual({ events: { path: events, progress: true } });
  });
});

describe("events", () => {
  it("appends one JSON object per line, with absolute paths and media types", () => {
    const file = join(dir, "a.ndjson");
    const ev = new ToolEvents({ events: { path: file, progress: true } }, "render");
    ev.artifact("video", join(dir, "out.mov"));
    ev.progress(1, 10);
    ev.progress(2, 10); // within half a second of the last: dropped
    ev.progress(10, 10); // the last one always goes
    expect(lines(file)).toEqual([
      { version: 1, type: "artifact.created", command: "render", artifact: { role: "video", path: join(dir, "out.mov"), mediaType: "video/quicktime" } },
      { version: 1, type: "progress", command: "render", done: 1, total: 10 },
      { version: 1, type: "progress", command: "render", done: 10, total: 10 },
    ]);
  });
  it("sends no progress unless asked, and never fails the command over a write", () => {
    const file = join(dir, "b.ndjson");
    new ToolEvents({ events: { path: file, progress: false } }, "render").progress(10, 10);
    expect(existsSync(file)).toBe(false);
    const orphan = new ToolEvents({ events: { path: join(dir, "no-such-folder", "e.ndjson"), progress: false } }, "still");
    expect(() => orphan.artifact("frame", "x.png")).not.toThrow();
    expect(existsSync(join(dir, "no-such-folder"))).toBe(false);
  });
  it("names what files are", () => {
    expect([mediaTypeOf("a.png"), mediaTypeOf("a.webm"), mediaTypeOf("a.wav"), mediaTypeOf("x.volito"), mediaTypeOf(dir)]).toEqual(["image/png", "video/webm", "audio/wav", "application/json", "inode/directory"]);
  });
});

describe("the project lock", () => {
  it("lets one command in at a time and names who holds it", async () => {
    const project = join(dir, "p1");
    mkdirSync(project);
    const release = await acquireProjectLock(project, "render", 0);
    const held = JSON.parse(readFileSync(projectLockPath(project), "utf8"));
    expect(held).toMatchObject({ pid: process.pid, command: "render", host: hostname() });
    await expect(acquireProjectLock(project, "still", 250, { pollMs: 20 })).rejects.toThrow(/volito render \(process \d+, since .*\) holds this project's lock; waited 0\.3 s/);
    release();
    expect(existsSync(projectLockPath(project))).toBe(false);
    const again = await acquireProjectLock(project, "still", 0);
    again();
  });
  it("waits for a lock to be let go", async () => {
    const project = join(dir, "p2");
    mkdirSync(project);
    const release = await acquireProjectLock(project, "sheet", 0);
    setTimeout(release, 150);
    const started = Date.now();
    const next = await acquireProjectLock(project, "still", 5000, { pollMs: 20 });
    expect(Date.now() - started).toBeGreaterThanOrEqual(100);
    next();
  });
  it("takes over a lock whose process has exited", async () => {
    const project = join(dir, "p3");
    mkdirSync(join(project, ".volito"), { recursive: true });
    const gone = spawnSync(process.execPath, ["-e", "process.stdout.write(String(process.pid))"], { encoding: "utf8" });
    writeFileSync(projectLockPath(project), JSON.stringify({ pid: Number(gone.stdout), command: "render", host: hostname(), startedAt: "2026-01-01T00:00:00.000Z" }));
    const release = await acquireProjectLock(project, "check", 0);
    expect(JSON.parse(readFileSync(projectLockPath(project), "utf8")).pid).toBe(process.pid);
    release();
  });
  it("is let go when the process exits", async () => {
    const project = join(dir, "p4");
    mkdirSync(project);
    const before = process.listeners("exit").length;
    const release = await acquireProjectLock(project, "render", 0);
    // Held until released, or until the process exits (a listener on "exit" lets it go).
    expect(process.listeners("exit").length).toBe(before + 1);
    release();
    expect(process.listeners("exit").length).toBe(before);
  });
});

const cli = join(import.meta.dirname, "../dist/cli.js");
describe.skipIf(!existsSync(cli))("the built CLI with a tool context", () => {
  it("reports the files it writes", () => {
    const events = join(dir, "cli.ndjson");
    const out = join(dir, "still.png");
    const r = spawnSync(process.execPath, [cli, "still", "essentials/lower-third", "--out", out, "--quiet"], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, VOLITO_TOOL_CONTEXT: ctx({ events: { transport: { type: "ndjson-file", path: events } }, "project-lock": { waitMs: 30000 } }) },
    });
    expect(r.status, r.stderr).toBe(0);
    expect(lines(events)).toEqual([{ version: 1, type: "artifact.created", command: "still", artifact: { role: "frame", path: out, mediaType: "image/png" } }]);
    // The lock was taken (its folder is there) and let go.
    expect(existsSync(join(dir, ".volito"))).toBe(true);
    expect(existsSync(projectLockPath(dir))).toBe(false);
  });
});
