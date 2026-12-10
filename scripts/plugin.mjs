/**
 * The Claude plugin in plugins/volito: the Volito skill and the MCP server, pinned to this release.
 *
 *   node scripts/plugin.mjs           write it from skills/volito, LICENSE and package.json
 *   node scripts/plugin.mjs --check   say what is out of step and exit 1 (the test runs this)
 *
 * What it writes: the skill (every `npx -y volito` pinned to `volito@<version>`, so the CLI the skill runs is the
 * one it describes), .mcp.json (`npx -y volito@<version> mcp`), plugin.json's version and the MIT licence. The
 * rest of the plugin (plugin.json's other fields, README.md, icon.png) is written by hand.
 *
 * `pnpm build` runs it, so a release that bumps package.json moves the plugin with it. The plugin runs the
 * version from npm: publish to npm before the commit reaches main.
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const plugin = join(root, "plugins", "volito");
const read = (...p) => readFileSync(join(...p), "utf8");

function files(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    if (name === ".DS_Store") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...files(path).map((f) => join(name, f)));
    else out.push(name);
  }
  return out.map((f) => f.split(sep).join("/"));
}

/** Every file this script owns in plugins/volito, by its path there, with what it should hold. */
export function pluginFiles() {
  const version = JSON.parse(read(root, "package.json")).version;
  const pin = (text) => text.replaceAll("npx -y volito ", `npx -y volito@${version} `);
  const out = new Map();
  for (const f of files(join(root, "skills", "volito"))) out.set(`skills/volito/${f}`, pin(read(root, "skills", "volito", f)));
  const licence = read(root, "LICENSE");
  const mit = licence.indexOf("MIT License");
  if (mit < 0) throw new Error("LICENSE has no MIT License section");
  out.set("LICENSE", licence.slice(mit));
  out.set(".mcp.json", `${JSON.stringify({ mcpServers: { volito: { command: "npx", args: ["-y", `volito@${version}`, "mcp"] } } }, null, 2)}\n`);
  const manifest = JSON.parse(read(plugin, ".claude-plugin", "plugin.json"));
  manifest.version = version;
  out.set(".claude-plugin/plugin.json", `${JSON.stringify(manifest, null, 2)}\n`);
  return out;
}

/** What differs: files whose text is not what pluginFiles() says, and skill files the source no longer has. */
export function pluginDrift() {
  const want = pluginFiles();
  const drift = [];
  for (const [path, text] of want) {
    const at = join(plugin, path);
    if (!existsSync(at)) drift.push(`missing ${path}`);
    else if (readFileSync(at, "utf8") !== text) drift.push(`changed ${path}`);
  }
  for (const f of files(join(plugin, "skills"))) if (!want.has(`skills/${f}`)) drift.push(`extra skills/${f}`);
  return drift;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes("--check")) {
    const drift = pluginDrift();
    if (drift.length) {
      console.error(`plugins/volito is out of step (run node scripts/plugin.mjs):\n  ${drift.join("\n  ")}`);
      process.exit(1);
    }
    console.log("plugin: plugins/volito is in step");
  } else {
    const want = pluginFiles();
    rmSync(join(plugin, "skills"), { recursive: true, force: true });
    for (const [path, text] of want) {
      mkdirSync(dirname(join(plugin, path)), { recursive: true });
      writeFileSync(join(plugin, path), text);
    }
    console.log(`plugin: plugins/volito — ${[...want.keys()].filter((p) => p.startsWith("skills/")).length} skill files, volito@${JSON.parse(read(root, "package.json")).version}`);
  }
}
