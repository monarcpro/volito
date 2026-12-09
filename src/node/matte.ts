/**
 * Finding the subject of a picture or a frame (cutout): Apple Vision on macOS, through a small Swift program
 * (src/node/matte-swift.ts) compiled the first time it is needed and kept in Volito's cache. Elsewhere a graphic
 * takes a matte made another way (matte: "name": a picture or footage where white is the subject) or keys a
 * coloured screen (key: "green").
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MotionError } from "../pack.js";
import { MATTE_SWIFT } from "./matte-swift.js";
import { cacheDir } from "./paths.js";

/** How the subject is found: "any" foreground thing (Vision's lift subject, macOS 14+) or "person". */
export type MatteMode = "any" | "person";

let mode: MatteMode = (process.env.VOLITO_CUTOUT as MatteMode) === "person" ? "person" : "any";

/** Find people only (person) or any subject (any, the default) in cutouts from here on. */
export function setMatteMode(m: MatteMode): void {
  mode = m === "person" ? "person" : "any";
}

let helper: string | null = null;

/** The compiled helper (compiling it the first time: about half a minute). */
export function matteHelper(): string {
  if (helper && existsSync(helper)) return helper;
  if (process.platform !== "darwin")
    throw new MotionError('finding the subject (cutout) uses Apple Vision, on macOS — on this machine give a matte instead (matte: "name", a picture or footage where white is the subject) or key a green screen (key: "green")');
  const hash = createHash("sha1").update(MATTE_SWIFT).digest("hex").slice(0, 12);
  const dir = join(cacheDir(), "bin");
  mkdirSync(dir, { recursive: true });
  const bin = join(dir, `volito-matte-${hash}`);
  if (!existsSync(bin)) {
    const src = join(dir, `volito-matte-${hash}.swift`);
    writeFileSync(src, MATTE_SWIFT);
    const tmp = `${bin}.${process.pid}.tmp`;
    const r = spawnSync("swiftc", ["-O", "-o", tmp, src], { encoding: "utf8", timeout: 600_000 });
    if (r.error && (r.error as NodeJS.ErrnoException).code === "ENOENT") throw new MotionError("finding the subject (cutout) needs the Swift compiler once: install Xcode's command line tools (xcode-select --install)");
    if (r.status !== 0 || !existsSync(tmp)) throw new MotionError(`could not build the subject finder: ${String(r.stderr ?? r.error?.message ?? "").trim().split("\n").slice(-3).join(" ")}`);
    renameSync(tmp, bin);
  }
  return (helper = bin);
}

const input = (pairs: ReadonlyArray<readonly [string, string]>) => `${pairs.map(([a, b]) => `${a}\t${b}`).join("\n")}\n`;

/** Mattes for pictures (input → output PNG), now. `median` steadies consecutive frames of footage. */
export function mattesForSync(pairs: ReadonlyArray<readonly [string, string]>, median: boolean, subject: MatteMode = mode): void {
  if (!pairs.length) return;
  const r = spawnSync(matteHelper(), [subject, median ? "median" : "single"], { input: input(pairs), encoding: "utf8", timeout: 600_000, maxBuffer: 8 << 20 });
  if (r.status !== 0) throw new MotionError(`the subject finder failed: ${String(r.stderr || r.error?.message || r.status).trim().split("\n").slice(-2).join(" ")}`);
}

/** Mattes for pictures (input → output PNG), in the background. */
export function mattesFor(pairs: ReadonlyArray<readonly [string, string]>, median: boolean, subject: MatteMode = mode): Promise<void> {
  if (!pairs.length) return Promise.resolve();
  const bin = matteHelper();
  return new Promise((res, rej) => {
    const p = spawn(bin, [subject, median ? "median" : "single"], { stdio: ["pipe", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d: Buffer) => (err = (err + d.toString()).slice(-2000)));
    p.on("error", rej);
    p.on("close", (code) => (code === 0 ? res() : rej(new MotionError(`the subject finder failed: ${err.trim().split("\n").slice(-2).join(" ") || code}`))));
    p.stdin.end(input(pairs));
  });
}
