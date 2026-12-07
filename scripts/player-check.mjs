/**
 * Play the browser player in a real (headless) Chrome and check it: examples/film.html's film loads, seeks and
 * mixes; an edit through the film property restarts only the scene it changed; a Graphic spec plays and
 * rebuilds in place at a new aspect; a film naming a missing item reports it; the JavaScript API plays a film
 * without the element; and nothing logs an error. Frames go to out/player-check/ to look at beside
 * `volito still examples/launch.film.json --t <seconds>`.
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
  await new Promise((r) => ((loaded = r), send("Page.navigate", { url: `${origin}/examples/film.html` })));

  const ready = await run(`new Promise((res) => {
    const p = document.getElementById("film");
    const t = setTimeout(() => res({ error: "timed out: " + p.shadowRoot.querySelector(".status").textContent }), 30000);
    const done = () => (clearTimeout(t), res({ duration: p.duration, aspect: p.aspect }));
    p.ready ? done() : (p.addEventListener("ready", done, { once: true }), p.addEventListener("error", (e) => (clearTimeout(t), res({ error: e.detail.message })), { once: true }));
  })`);
  check(!ready.error && Math.abs(ready.duration - 13) < 1e-6 && ready.aspect === "16:9", `the film loads: ${JSON.stringify(ready)}`);
  for (const t of [0.5, 2, 4.25, 5.5, 8.25, 11]) {
    const png = await run(`(async () => { const p = document.getElementById("film"); await p.seek(${t}); await p.seek(${t}); return p.shadowRoot.querySelector("canvas").toDataURL("image/png"); })()`);
    savePng(`film-${t}.png`, png);
  }
  check(true, `film frames written to ${out}`);
  const edit = await run(`(async () => {
    const p = document.getElementById("film");
    const before = new Set(p.player.live.keys());
    const film = structuredClone(p.film);
    film.scenes[1].props.title = "Edited live";
    p.film = film;
    await new Promise((r) => setTimeout(r, 1500));
    await p.seek(6);
    return { kept: [...p.player.live.keys()].filter((k) => before.has(k)).length, total: before.size, png: p.shadowRoot.querySelector("canvas").toDataURL("image/png") };
  })()`);
  savePng("film-edited-6.png", edit.png);
  check(edit.kept === edit.total - 1, `an edit to one scene restarts only that scene (kept ${edit.kept} of ${edit.total})`);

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
    p.film = { volito: 1, scenes: [{ item: "essentials/nope" }] };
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
      p.film = await (await fetch("launch.film.json")).json();
    }, 400);
    setTimeout(() => res({ timeout: true }), 20000);
  })`);
  check(empty.before === "" && empty.duration === 13, `an empty player waits quietly, then plays a film set later: ${JSON.stringify(empty)}`);

  // What a framework does once the element is defined: set base, film (a URL) and props (JSON text) as properties.
  const props = await run(`new Promise((res) => {
    const p = document.createElement("volito-player");
    p.base = "../"; p.setAttribute("loading", "eager");
    p.film = "launch.film.json";
    const q = document.createElement("volito-player");
    q.base = "../"; q.setAttribute("loading", "eager");
    q.item = "essentials/lower-third"; q.props = '{"name":"Set as text"}';
    let n = 0; const out = {};
    const done = () => { if (++n === 2) res(out); };
    p.addEventListener("ready", () => { out.film = { duration: p.duration, base: p.base, attr: p.getAttribute("film") }; done(); }, { once: true });
    q.addEventListener("ready", () => { out.item = { name: q.props && q.props.name }; done(); }, { once: true });
    for (const el of [p, q]) el.addEventListener("error", (e) => res({ error: e.detail.message }), { once: true });
    document.body.append(p, q);
    setTimeout(() => res({ timeout: out }), 20000);
  })`);
  check(props.film?.duration === 13 && props.film.base === "../" && props.item?.name === "Set as text", `base, film and props set as properties: ${JSON.stringify(props)}`);

  const api = await run(`(async () => {
    const { createFilmPlayer } = await import("/dist/browser.js");
    const film = await (await fetch("/examples/launch.film.json")).json();
    const canvas = document.createElement("canvas"); canvas.width = 640; canvas.height = 360;
    const fp = await createFilmPlayer(canvas, film, { base: "/" });
    const svg = await fp.frameSvg(4.25, 640, 360);
    const out = { duration: fp.duration, scenes: fp.timeline.scenes.length, mixed: svg.includes('id="f1-') || svg.includes("translate(") };
    fp.destroy();
    return out;
  })()`);
  check(api.duration === 13 && api.scenes === 4 && api.mixed, `createFilmPlayer works without the element: ${JSON.stringify(api)}`);
  // A film that directs its scenes: a scene program on the director's kit with the film's shared helpers and a
  // picture, a camera over it, and a library graphic drawn bare in a box over it, moved by keys.
  const directed = await run(`(async () => {
    const { createFilmPlayer } = await import("/dist/browser.js");
    const dot = "data:image/svg+xml;base64," + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#f00"/></svg>');
    const shared = "data:text/javascript," + encodeURIComponent("function badge($, x, y) { return $.circle(x, y, 40, { fill: $.c.accent }); }");
    const film = { volito: 1, aspect: "16:9", shared, images: { dot }, scenes: [
      { id: "own", code: "function frame(t, $) { const D = direct($, t); const cam = D.camera([{ zoom: 1 }, { at: 0.5, zoom: 1.2, dur: 1 }]); return D.stage({ light: [0.3, 0.3] }) + cam.wrap(badge($, 300, 300), D.image('dot', D.box(100, 500, 200, 200)), D.headline('Write *the film*', { box: D.inset(D.safe, 200, 200) }).draw({ at: 0.2 })); }", placement: "full", duration: 4, camera: [{ t: 0, zoom: 1 }, { t: 3, zoom: 1.5, at: [30, 40] }] },
      { id: "stat", item: "moments/stat-punch", duration: 3, box: [50, 10, 40, 80], radius: 30, bare: true, props: { value: 99, label: "languages" }, keys: [{ t: 0, op: 0, y: 6 }, { t: 0.5, op: 1, y: 0 }] }
    ] };
    const canvas = document.createElement("canvas"); canvas.width = 640; canvas.height = 360;
    const fp = await createFilmPlayer(canvas, film, { base: "/" });
    const svg = await fp.frameSvg(2.5, 640, 360);
    await fp.draw(2.5);
    const out = { duration: fp.duration, track: fp.timeline.scenes.find((s) => s.id === "stat").track, start: fp.timeline.scenes.find((s) => s.id === "stat").start,
      camera: /scale\\(1\\.[0-9]+\\) translate\\(-/.test(svg), boxed: svg.includes('<g transform="translate(960 108)">') && /<clipPath id="fdir1"><rect x="0" y="0" width="768" height="864" rx="30"\\/>/.test(svg),
      helper: svg.includes("<circle"), picture: svg.includes("data:image/svg+xml;base64,"), png: canvas.toDataURL("image/png") };
    fp.destroy();
    return out;
  })()`);
  savePng("film-directed-2.5.png", directed.png);
  delete directed.png;
  check(directed.duration === 4 && directed.track === 1 && directed.start === 0 && directed.camera && directed.boxed && directed.helper && directed.picture, `a film directs its scenes in the browser as a render does: ${JSON.stringify(directed)}`);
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
