/**
 * The GPU route for three.js programs: a program run with `three: "webgl"` (or "gpu") hands each scene it
 * renders to the host as three.js JSON (see src/three/volito-three.js), and this module draws it with
 * three.js's own WebGLRenderer in headless Chrome, driven over the DevTools protocol on a pipe (no port).
 * "webgl" renders in software (SwiftShader: the same pixels on every machine and every run), "gpu" on the
 * machine's graphics card (faster; the same to the eye, not to the bit). One Chrome serves the process;
 * each render gets its own page, closed when the render ends.
 */
import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { homedir, platform, tmpdir } from "node:os";
import { join } from "node:path";
import type { Readable, Writable } from "node:stream";
import { MotionError } from "../pack.js";
import { libsDir } from "./paths.js";

export type ThreeMode = "svg" | "webgl" | "gpu";
export const THREE_MODES: readonly ThreeMode[] = ["svg", "webgl", "gpu"];

/** Where a Chrome to draw with is: VOLITO_CHROME, then the headless shells other tools install, then Chrome itself. */
export function findChrome(): string | null {
  const env = process.env.VOLITO_CHROME;
  if (env) return existsSync(env) ? env : null;
  const home = homedir();
  const sub = (dir: string, ...rest: string[]): string[] => {
    if (!existsSync(dir)) return [];
    return readdirSync(dir).sort().reverse().map((d) => join(dir, d, ...rest));
  };
  const shells = (dir: string) => sub(dir).flatMap((v) => sub(v).map((p) => join(p, platform() === "win32" ? "chrome-headless-shell.exe" : "chrome-headless-shell")));
  const candidates = [
    ...shells(join(home, ".cache/hyperframes/chrome/chrome-headless-shell")),
    ...shells(join(home, ".cache/puppeteer/chrome-headless-shell")),
    ...sub(join(home, "Library/Caches/ms-playwright")).filter((p) => /chromium_headless_shell/.test(p)).flatMap((p) => [join(p, "chrome-mac/headless_shell"), join(p, "chrome-mac-arm64/headless_shell"), join(p, "chrome-headless-shell-mac-arm64/chrome-headless-shell")]),
    ...sub(join(home, ".cache/ms-playwright")).filter((p) => /chromium_headless_shell/.test(p)).flatMap((p) => [join(p, "chrome-linux/headless_shell"), join(p, "chrome-headless-shell-linux64/chrome-headless-shell")]),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    join(process.env.PROGRAMFILES ?? "C:\\Program Files", "Google/Chrome/Application/chrome.exe"),
  ];
  return candidates.find((p) => existsSync(p)) ?? null;
}

export const CHROME_HELP = 'the WebGL route draws three.js in Chrome: install a headless one with "npx @puppeteer/browsers install chrome-headless-shell@stable" (or point VOLITO_CHROME at a Chrome), or render with --three svg';

interface Pending {
  resolve: (v: any) => void;
  reject: (e: Error) => void;
}

/** One Chrome for the process, spoken to over --remote-debugging-pipe. */
class Chrome {
  private proc: ChildProcess;
  private out: Writable;
  private id = 0;
  private waits = new Map<number, Pending>();
  private buf = "";
  private dir: string;
  readonly mode: ThreeMode;
  private dead: Error | null = null;

  constructor(bin: string, mode: ThreeMode) {
    this.mode = mode;
    this.dir = mkdtempSync(join(tmpdir(), "volito-chrome-"));
    const shell = /headless[-_]shell/i.test(bin);
    const gpu = mode === "gpu" ? (platform() === "darwin" ? ["--use-angle=metal", "--enable-gpu"] : ["--enable-gpu", "--ignore-gpu-blocklist"]) : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
    const args = [shell ? "--headless" : "--headless=new", "--remote-debugging-pipe", `--user-data-dir=${this.dir}`, "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking", "--disable-sync", "--mute-audio", "--hide-scrollbars", ...gpu, "about:blank"];
    this.proc = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"] });
    this.out = this.proc.stdio[3] as Writable;
    (this.proc.stdio[4] as Readable).on("data", (d: Buffer) => this.read(d.toString("utf8")));
    this.proc.stderr?.resume();
    this.proc.on("exit", (code) => this.fail(new MotionError(`Chrome stopped (exit ${code})`)));
    this.proc.on("error", (err) => this.fail(new MotionError(`Chrome did not start: ${err.message}`)));
  }

  private read(chunk: string): void {
    this.buf += chunk;
    let i: number;
    while ((i = this.buf.indexOf("\0")) >= 0) {
      const msg = this.buf.slice(0, i);
      this.buf = this.buf.slice(i + 1);
      let m: any;
      try {
        m = JSON.parse(msg);
      } catch {
        continue;
      }
      const w = m.id !== undefined ? this.waits.get(m.id) : undefined;
      if (!w) continue;
      this.waits.delete(m.id);
      if (!this.waits.size) this.hold(false);
      if (m.error) w.reject(new MotionError(`Chrome: ${m.error.message}`));
      else w.resolve(m.result);
    }
  }

  private fail(err: Error): void {
    this.dead = err;
    for (const w of this.waits.values()) w.reject(err);
    this.waits.clear();
    if (shared === this) shared = null;
  }

  /** Chrome holds the process open only while it owes an answer (a CLI exits when its render is done). */
  private hold(on: boolean): void {
    const streams = [this.proc, this.proc.stdio[3], this.proc.stdio[4], this.proc.stderr] as Array<{ ref?: () => void; unref?: () => void } | null>;
    for (const s of streams) (on ? s?.ref : s?.unref)?.call(s);
  }

  send(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<any> {
    if (this.dead) return Promise.reject(this.dead);
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      if (!this.waits.size) this.hold(true);
      this.waits.set(id, { resolve, reject });
      this.out.write(`${JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
    });
  }

  close(): void {
    try {
      this.proc.kill("SIGKILL");
    } catch {}
    try {
      rmSync(this.dir, { recursive: true, force: true });
    } catch {}
  }
}

let shared: Chrome | null = null;
let pageCode: string | null = null;

function chromeFor(mode: ThreeMode): Chrome {
  if (shared && shared.mode !== mode) {
    shared.close();
    shared = null;
  }
  if (!shared) {
    const bin = findChrome();
    if (!bin) throw new MotionError(CHROME_HELP);
    shared = new Chrome(bin, mode);
  }
  return shared;
}

process.once("exit", () => shared?.close());

/** A page drawing one render's three.js scenes. */
export class ThreePage {
  private constructor(
    private chrome: Chrome,
    private targetId: string,
    private sessionId: string,
  ) {}
  private sentMedia = new Set<string>();
  /** What draws: "ANGLE (… SwiftShader …)" or the GPU, and three.js's revision. */
  info: { renderer: string; three: string } = { renderer: "", three: "" };

  static async open(mode: ThreeMode): Promise<ThreePage> {
    const chrome = chromeFor(mode);
    if (pageCode === null) {
      const file = join(libsDir(), "three-gl.js");
      if (!existsSync(file)) throw new MotionError(`no ${file} — run the build (node scripts/build-three.mjs)`);
      pageCode = readFileSync(file, "utf8");
    }
    const { targetId } = await chrome.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await chrome.send("Target.attachToTarget", { targetId, flatten: true });
    const page = new ThreePage(chrome, targetId, sessionId);
    await page.evaluate(pageCode, false);
    page.info = await page.evaluate("window.__volitoThreeInfo()");
    return page;
  }

  private async evaluate(expression: string, byValue = true): Promise<any> {
    const r = await this.chrome.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: byValue }, this.sessionId);
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new MotionError(String(`three.js (WebGL): ${d.exception?.description ?? d.text ?? "error"}`.split("\n")[0]));
    }
    return r.result?.value;
  }

  /** Draw a payload renderThree handed over; `media` maps the graphic's picture ids to data URLs. A PNG data URL. */
  async draw(payload: string, media: Record<string, string>, scale: number): Promise<string> {
    const p = JSON.parse(payload) as { media?: string[] };
    const send: Record<string, string> = {};
    for (const id of p.media ?? []) if (!this.sentMedia.has(id) && media[id]) (send[id] = media[id]), this.sentMedia.add(id);
    return this.evaluate(`window.__volitoThree(${payload}, ${JSON.stringify(send)}, ${scale})`);
  }

  async close(): Promise<void> {
    await this.chrome.send("Target.closeTarget", { targetId: this.targetId }).catch(() => undefined);
  }
}

const unescapeXml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const PAYLOAD = /<metadata data-volito-three="(\d+)">([\s\S]*?)<\/metadata>/g;

/** Whether a frame's SVG carries scenes for the GPU route. */
export const hasThreeScenes = (svg: string): boolean => svg.includes("data-volito-three=");

/** Swap every scene placeholder in a frame's SVG for its WebGL picture. */
export async function drawThreeScenes(page: ThreePage, svg: string, media: Record<string, string>, scale: number): Promise<string> {
  const found: Array<[string, string]> = [];
  for (const m of svg.matchAll(PAYLOAD)) found.push([m[1]!, unescapeXml(m[2]!)]);
  let out = svg.replace(PAYLOAD, "");
  for (const [id, payload] of found) {
    const url = await page.draw(payload, media, scale);
    out = out.split(`href="volito-three:${id}"`).join(`href="${url}"`);
  }
  return out;
}
