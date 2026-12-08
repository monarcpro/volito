/**
 * Play the browser player in a real (headless) Chrome and check it: examples/piece.html's piece (one program of
 * three scenes) loads at the length of its scenes, seeks and mixes; a Graphic spec plays and rebuilds in place at
 * a new aspect; a missing item is reported; the JavaScript API plays a program of scenes without the element;
 * and nothing logs an error. Frames go to out/player-check/ to look at beside
 * `volito still examples/piece.js --t <seconds>`.
 *
 *   pnpm build && node scripts/player-check.mjs
 *
 * Chrome: VOLITO_CHROME, else a headless shell from `npx @puppeteer/browsers install chrome-headless-shell@stable`,
 * else Google Chrome. Not part of `pnpm test` (it needs a Chrome); run it after changing src/browser or src/player.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "out", "player-check");
mkdirSync(out, { recursive: true });
const chrome = findChrome();
if (!chrome) {
  console.error("player-check: no Chrome found — set VOLITO_CHROME, or: npx @puppeteer/browsers install chrome-headless-shell@stable");
  process.exit(2);
}

/** VOLITO_CHROME, then the newest headless shell puppeteer installed, then Chrome or Chromium itself. */
function findChrome() {
  if (process.env.VOLITO_CHROME) return existsSync(process.env.VOLITO_CHROME) ? process.env.VOLITO_CHROME : null;
  const under = (dir) => (existsSync(dir) ? readdirSync(dir).sort().reverse().map((d) => join(dir, d)) : []);
  const shells = under(join(homedir(), ".cache/puppeteer/chrome-headless-shell")).flatMap((v) => under(v).map((p) => join(p, process.platform === "win32" ? "chrome-headless-shell.exe" : "chrome-headless-shell")));
  const apps = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  return [...shells, ...apps].find((p) => existsSync(p)) ?? null;
}

// A static server for the repo (the example page, dist/, fonts/).
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".ttf": "font/ttf", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
  try {
    const body = await readFile(join(root, path));
    res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;

const profile = mkdtempSync(join(tmpdir(), "volito-player-check-"));
const port = 9300 + Math.floor(Math.random() * 400);
const proc = spawn(chrome, [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--headless=new", "--no-first-run", "--hide-scrollbars", "--window-size=1280,900", "about:blank"], { stdio: "ignore" });
let ws;
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "✓" : "✗"} ${what}`);
  if (!ok) failures.push(what);
};
try {
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    try {
      target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  if (!target) throw new Error("Chrome did not start");
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => ((ws.onopen = res), (ws.onerror = rej)));
  let id = 0;
  const pending = new Map();
  const logs = [];
  let loaded = null;
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? rej(new Error(m.error.message)) : res(m.result);
    } else if (m.method === "Runtime.exceptionThrown") logs.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    else if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "warning")) logs.push(m.params.args.map((a) => a.value ?? a.description).join(" "));
    else if (m.method === "Page.loadEventFired") loaded?.();
  };
  const send = (method, params = {}) => new Promise((res, rej) => (pending.set(++id, { res, rej }), ws.send(JSON.stringify({ id, method, params }))));
  const run = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const savePng = (file, dataUrl) => writeFileSync(join(out, file), Buffer.from(dataUrl.split(",")[1], "base64"));
  await send("Runtime.enable");
  await send("Page.enable");
  await new Promise((r) => ((loaded = r), send("Page.navigate", { url: `${origin}/examples/piece.html` })));

  const ready = await run(`new Promise((res) => {
    const p = document.getElementById("piece");
    const t = setTimeout(() => res({ error: "timed out: " + p.shadowRoot.querySelector(".status").textContent }), 30000);
    const done = () => (clearTimeout(t), res({ duration: p.duration, aspect: p.aspect, scenes: p.player.scenes.map((c) => c.id + "@" + c.start) }));
    p.ready ? done() : (p.addEventListener("ready", done, { once: true }), p.addEventListener("error", (e) => (clearTimeout(t), res({ error: e.detail.message })), { once: true }));
  })`);
  check(!ready.error && Math.abs(ready.duration - 10.5) < 1e-6 && ready.aspect === "16:9" && ready.scenes?.join() === "hook@0,ask@3,close@7.5", `a piece of scenes loads at the length of its scenes: ${JSON.stringify(ready)}`);
  for (const t of [0.9, 3.25, 4.7, 6.7, 7.9, 10]) {
    const png = await run(`(async () => { const p = document.getElementById("piece"); await p.seek(${t}); await p.seek(${t}); return p.shadowRoot.querySelector("canvas").toDataURL("image/png"); })()`);
    savePng(`piece-${t}.png`, png);
  }
  check(true, `piece frames written to ${out}`);
  const mixed = await run(`(async () => {
    const p = document.getElementById("piece");
    const mid = await p.player.markup(3.25), alone = await p.player.markup(5);
    return { mid: (mid.svg.match(/Your product/g) || []).length > 0 && /all|week/.test(mid.svg), alone: !/week/.test(alone.svg) };
  })()`);
  check(mixed.mid && mixed.alone, `a transition draws both scenes, and one scene is alone after it: ${JSON.stringify(mixed)}`);

  const spec = await run(`new Promise((res) => {
    const p = document.getElementById("spec");
    const t = setTimeout(() => res({ error: "timed out" }), 20000);
    const done = async () => (clearTimeout(t), await p.seek(3), res({ aspect: p.aspect, w: p.shadowRoot.querySelector("canvas").width, h: p.shadowRoot.querySelector("canvas").height }));
    p.ready ? done() : p.addEventListener("ready", done, { once: true });
  })`);
  check(spec.aspect === "9:16" && spec.h > spec.w, `a Graphic spec plays at its aspect: ${JSON.stringify(spec)}`);
  const respec = await run(`(async () => {
    const p = document.getElementById("spec");
    p.spec = { ...p.spec, props: { name: "Katherine Johnson", role: "Mathematician" }, aspect: "1:1", style: "riso" };
    await new Promise((r) => setTimeout(r, 2500));
    await p.seek(3);
    const c = p.shadowRoot.querySelector("canvas");
    return { aspect: p.aspect, square: c.width === c.height, png: c.toDataURL("image/png") };
  })()`);
  savePng("spec-updated-3.png", respec.png);
  check(respec.aspect === "1:1" && respec.square, "a new spec for the same graphic rebuilds it in place at its aspect");

  const bad = await run(`new Promise((res) => {
    const p = document.createElement("volito-player");
    p.setAttribute("base", "../"); p.setAttribute("loading", "eager");
    p.addEventListener("error", (e) => res(e.detail.message), { once: true });
    p.addEventListener("ready", () => res("ready"), { once: true });
    p.spec = { volito: 1, item: "essentials/nope" };
    document.body.append(p);
    setTimeout(() => res("timed out"), 15000);
  })`);
  check(/no item "essentials\/nope"/.test(bad), `a missing item is reported: ${bad}`);

  // An empty player waits without an error, and plays what is set on it later.
  const empty = await run(`new Promise((res) => {
    const p = document.createElement("volito-player");
    p.setAttribute("base", "../"); p.setAttribute("loading", "eager");
    document.body.append(p);
    setTimeout(async () => {
      const before = p.shadowRoot.querySelector(".status").textContent;
      p.addEventListener("ready", () => res({ before, duration: p.duration }), { once: true });
      p.addEventListener("error", (e) => res({ before, error: e.detail.message }), { once: true });
      p.spec = { volito: 1, code: await (await fetch("piece.js")).text(), placement: "full" };
    }, 400);
    setTimeout(() => res({ timeout: true }), 20000);
  })`);
  check(empty.before === "" && empty.duration === 10.5, `an empty player waits quietly, then plays a piece set later: ${JSON.stringify(empty)}`);

  // What a framework does once the element is defined: set base, item and props (JSON text) as properties.
  const props = await run(`new Promise((res) => {
    const q = document.createElement("volito-player");
    q.base = "../"; q.setAttribute("loading", "eager");
    q.item = "essentials/lower-third"; q.props = '{"name":"Set as text"}';
    q.addEventListener("ready", () => res({ base: q.base, name: q.props && q.props.name, film: "film" in q }), { once: true });
    q.addEventListener("error", (e) => res({ error: e.detail.message }), { once: true });
    document.body.append(q);
    setTimeout(() => res({ timeout: true }), 20000);
  })`);
  check(props.base === "../" && props.name === "Set as text" && props.film === false, `base, item and props set as properties, and no film property: ${JSON.stringify(props)}`);

  // The JavaScript API, without the element: a program on the director's kit with a picture of its own, a camera
  // over it, and scenes whose length the player reads.
  const api = await run(`(async () => {
    const { createPlayer, customItem, scenesOf } = await import("/dist/browser.js");
    const dot = "data:image/svg+xml;base64," + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#f00"/></svg>');
    const code = "function one(t, $) { const D = direct($, t); const cam = D.camera([{ zoom: 1 }, { at: 0.5, zoom: 1.2, dur: 1 }]); return D.stage({ light: [0.3, 0.3] }) + cam.wrap(D.image('dot', D.box(100, 500, 200, 200)), D.headline('Write *the piece*', { box: D.inset(D.safe, 200, 200) }).draw({ at: 0.2 })); }"
      + "function two(t, $) { const D = direct($, t); return D.stage() + D.headline('Scene *two*', { box: D.safe }).draw({ at: 0.2 }); }"
      + "function frame(t, $) { const D = direct($, t); return D.scenes([{ id: 'one', dur: 3, draw: one }, { id: 'two', dur: 2, draw: two, in: 'push' }]); }";
    const canvas = document.createElement("canvas"); canvas.width = 640; canvas.height = 360;
    const mp = await createPlayer(canvas, customItem(code, { placement: "full" }), { base: "/", aspect: "16:9", media: { dot }, offscreen: true });
    const a = await mp.markup(2.5), mix = await mp.markup(3.25);
    const out = { duration: mp.duration, scenes: mp.scenes.length, read: scenesOf(a.svg).length, camera: /scale\\(1\\.[0-9]+\\) translate\\(-/.test(a.svg), picture: a.svg.includes("data:image/svg+xml;base64,"),
      pushed: mix.svg.includes('translate(-960 0)') && mix.svg.includes('translate(960 0)') };
    mp.destroy();
    return out;
  })()`);
  check(api.duration === 5 && api.scenes === 2 && api.read === 2 && api.camera && api.picture && api.pushed, `createPlayer plays a program of scenes without the element, as a render does: ${JSON.stringify(api)}`);
  check(logs.length === 0, `no errors logged${logs.length ? `: ${logs.join(" | ")}` : ""}`);
} catch (err) {
  check(false, String(err?.stack ?? err));
} finally {
  ws?.close();
  const exited = new Promise((r) => proc.once("exit", r));
  proc.kill();
  await Promise.race([exited, new Promise((r) => setTimeout(r, 3000))]);
  server.close();
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    // Chrome may still hold a file for a moment; the folder is in the system's temp space.
  }
}
console.log(failures.length ? `player-check: ${failures.length} failed` : "player-check: all passed");
process.exit(failures.length ? 1 : 0);
