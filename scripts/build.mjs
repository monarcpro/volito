/**
 * Build the publishable package into dist/: the Node API, the CLI and the MCP server (ESM, one
 * shared chunk), the browser player and the <volito-player> element (each one self-contained file,
 * so a CDN <script type="module"> needs nothing else), type declarations, registry.json (every
 * pack's items and code, for the browser player and the gallery) and catalog.json (every item's
 * facts without code, for the SDK). Then the packages published beside volito at its version, in
 * packages/: @monarcpro/volito-sdk and @monarcpro/volito-player.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import { rollup } from "rollup";
import { dts } from "rollup-plugin-dts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
const packages = join(root, "packages");
const sdkDist = join(packages, "sdk", "dist");
const playerDist = join(packages, "player", "dist");
for (const d of [sdkDist, playerDist]) rmSync(d, { recursive: true, force: true });

const external = Object.keys(pkg.dependencies ?? {});
const node = await esbuild.build({
  absWorkingDir: root,
  entryPoints: { index: "src/index.ts", cli: "src/cli.ts", mcp: "src/mcp.ts", lint: "src/lint/node.ts" },
  outdir: dist,
  bundle: true,
  splitting: true,
  format: "esm",
  platform: "node",
  target: "node20",
  external,
  legalComments: "none",
  chunkNames: "chunks/[name]-[hash]",
  metafile: true,
  logLevel: "warning",
});
const cli = join(dist, "cli.js");
writeFileSync(cli, `#!/usr/bin/env node\n${readFileSync(cli, "utf8")}`, { mode: 0o755 });

const browser = await esbuild.build({
  absWorkingDir: root,
  entryPoints: { browser: "src/browser/index.ts", player: "src/player/index.ts" },
  outdir: dist,
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  define: { __MOTION_VERSION__: JSON.stringify(pkg.version), __MOTION_NAME__: JSON.stringify(pkg.name) },
  legalComments: "none",
  metafile: true,
  logLevel: "warning",
});

// volito/lint/browser: the same rules with no Node at all (programs, specs and items from strings), one file
// for a bundler or an editor (zod, a dependency of volito, stays an import).
const lintBrowser = await esbuild.build({
  absWorkingDir: root,
  entryPoints: { "lint-browser": "src/lint/index.ts" },
  outdir: dist,
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  external: ["zod"],
  minify: true,
  legalComments: "none",
  metafile: true,
  logLevel: "warning",
});
const lintBrowserCode = readFileSync(join(dist, "lint-browser.js"), "utf8");
if (/\bfrom\s*["']node:|\brequire\(\s*["']node:|\bimport\(\s*["']node:/.test(lintBrowserCode)) throw new Error("build: dist/lint-browser.js imports a node: module");

// @monarcpro/volito-sdk: pure (no Node, no DOM) apart from its file adapter; zod stays a dependency.
const sdk = await esbuild.build({
  absWorkingDir: root,
  entryPoints: { index: "src/sdk/index.ts" },
  outdir: sdkDist,
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  external: ["zod"],
  define: { __VOLITO_VERSION__: JSON.stringify(pkg.version) },
  legalComments: "none",
  metafile: true,
  logLevel: "warning",
});
await esbuild.build({ absWorkingDir: root, entryPoints: { "adapters/fs": "src/sdk/adapters/fs.ts" }, outdir: sdkDist, bundle: true, format: "esm", platform: "node", target: "node20", legalComments: "none", logLevel: "warning" });

// Declarations: tsc writes every file's into .types/, then rollup-plugin-dts folds each entry into one
// file holding only the types the public API reaches.
const types = join(root, ".types");
rmSync(types, { recursive: true, force: true });
execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", join(root, "tsconfig.build.json")], { stdio: "inherit" });
for (const [entry, file] of [
  ["src/index.d.ts", join(dist, "index.d.ts")],
  ["src/browser/index.d.ts", join(dist, "browser.d.ts")],
  ["src/player/index.d.ts", join(dist, "player.d.ts")],
  ["src/lint/node.d.ts", join(dist, "lint.d.ts")],
  ["src/lint/index.d.ts", join(dist, "lint-browser.d.ts")],
  ["src/sdk/index.d.ts", join(sdkDist, "index.d.ts")],
  ["src/sdk/adapters/fs.d.ts", join(sdkDist, "adapters/fs.d.ts")],
]) {
  const bundle = await rollup({ input: join(types, entry), plugins: [dts({ respectExternal: false })], external: external.concat(["fontkit", "node:fs/promises", "node:path"]), onwarn: (w, warn) => (w.code === "UNUSED_EXTERNAL_IMPORT" ? undefined : warn(w)) });
  await bundle.write({ file, format: "es" });
  await bundle.close();
}
rmSync(types, { recursive: true, force: true });

// The registry: what a browser needs to list and play every item without the filesystem.
const { library, packageVersion } = await import(join(dist, "index.js"));
const lib = library();
// Small libraries ride in the registry; big ones (three, 400 KB) are their own file, fetched only by a
// program that uses them.
const libs = {};
const libFiles = {};
mkdirSync(join(dist, "libs"), { recursive: true });
for (const f of readdirSync(join(root, "libs")).filter((f) => f.endsWith(".js"))) {
  const code = readFileSync(join(root, "libs", f), "utf8"), name = f.replace(/\.js$/, "");
  // Every library is a file of its own too: a page that plays only its own program (no item from the catalog)
  // fetches the one it calls, and never the whole registry.
  writeFileSync(join(dist, "libs", f), code);
  if (code.length <= 100_000) libs[name] = code;
  else libFiles[name] = `dist/libs/${f}`;
}
const registry = {
  format: 1,
  package: pkg.name,
  version: packageVersion(),
  packs: lib.packs.map(({ entries, ...p }) => ({ ...p, entries })),
  libs,
  libFiles,
};
writeFileSync(join(dist, "registry.json"), JSON.stringify(registry));

// The catalog: what each item is, how long it runs, where it sits and what it takes, without its code
// (a tenth of the registry). The SDK's loadLibrary() reads it to check items and props.
const { ALL_STYLES } = await import(join(dist, "index.js"));
const FACTS = ["id", "name", "description", "category", "tags", "placement", "duration", "aspects", "props", "beats", "parts", "style", "pack", "ref", "captionLook"];
const catalog = {
  format: 1,
  package: pkg.name,
  version: packageVersion(),
  styles: ALL_STYLES.map((s) => s.name),
  packs: lib.packs.map((p) => ({ id: p.id, name: p.name, entries: p.entries.map((e) => Object.fromEntries(FACTS.filter((k) => e[k] !== undefined).map((k) => [k, e[k]]))) })),
};
writeFileSync(join(dist, "catalog.json"), JSON.stringify(catalog));

// @monarcpro/volito-player is the <volito-player> module as it is (assets still come from volito's files on
// the CDN, at this version). Both packages carry volito's version, and the SDK the same zod.
mkdirSync(playerDist, { recursive: true });
copyFileSync(join(dist, "player.js"), join(playerDist, "player.js"));
copyFileSync(join(dist, "player.d.ts"), join(playerDist, "player.d.ts"));
for (const name of ["sdk", "player"]) {
  const file = join(packages, name, "package.json");
  const text = readFileSync(file, "utf8");
  const p = JSON.parse(text);
  p.version = pkg.version;
  if (p.dependencies?.zod) p.dependencies.zod = pkg.dependencies.zod;
  const next = `${JSON.stringify(p, null, 2)}\n`;
  if (next !== text) writeFileSync(file, next);
}

// The Claude plugin in plugins/volito runs this version's MCP server and carries this skill.
execFileSync(process.execPath, [join(root, "scripts", "plugin.mjs")], { stdio: "inherit" });

const size =(m) => Object.values(m.outputs).reduce((a, o) => a + o.bytes, 0);
const out = (name) => browser.metafile.outputs[`dist/${name}`]?.bytes ?? 0;
console.log(`build: dist/ — node ${(size(node.metafile) / 1e3).toFixed(0)} KB · browser ${(out("browser.js") / 1e3).toFixed(0)} KB · player ${(out("player.js") / 1e3).toFixed(0)} KB · lint-browser ${(size(lintBrowser.metafile) / 1e3).toFixed(0)} KB · ${lib.items.length} items in ${lib.packs.length} pack(s) · catalog ${(JSON.stringify(catalog).length / 1e3).toFixed(0)} KB · @monarcpro/volito-sdk ${(size(sdk.metafile) / 1e3).toFixed(0)} KB · @monarcpro/volito-player ${pkg.version}`);
