/**
 * Rasterise every item at every aspect it is laid out for, at several moments of its time, and report any that
 * fail. The layout audit reads a frame's SVG; this draws it, which is the only way to find a frame the rasteriser
 * itself gives up on (resvg aborts the whole process on some markup, so each item is drawn in a process of its
 * own and a crash is one line of the report, not the end of the run).
 *
 *   node scripts/raster-sweep.mjs [packs or pack/id …] [--times 6] [--width 240] [--jobs N]
 *
 * Exit code 1 when anything failed. Needs a built dist/.
 */
import { spawn } from "node:child_process";
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";

const self = fileURLToPath(import.meta.url);
const args = process.argv.slice(2);
const flag = (name, d) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};

if (args[0] === "--one") {
  // One item, in this process: a line before each raster, so the parent knows which one it died on.
  const { findItem, parseAspect, renderStill } = await import("../dist/index.js");
  const [, ref, times, width] = args;
  const item = findItem(ref);
  const d = item.duration?.default ?? 4;
  for (const aspect of item.aspects?.length ? item.aspects : ["16:9", "9:16", "1:1", "4:5"]) {
    for (let i = 0; i < Number(times); i++) {
      const t = Math.round(((d * (i + 0.5)) / Number(times)) * 100) / 100;
      console.log(`at ${aspect} ${t}`);
      await renderStill(item, { aspect: parseAspect(aspect), width: Number(width), t });
    }
  }
  console.log("done");
  process.exit(0);
}

const times = Number(flag("times", 6)), width = Number(flag("width", 240)), jobs = Number(flag("jobs", Math.max(1, cpus().length - 2)));
const { library } = await import("../dist/index.js");
const want = args.filter((a) => !a.startsWith("--"));
const items = library().items.filter((it) => !want.length || want.includes(it.pack) || want.includes(it.ref));
const failures = [];
let next = 0, done = 0;

function one(item) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [self, "--one", item.ref, String(times), String(width)], { stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", (b) => (out += b));
    child.stderr.on("data", (b) => (err += b));
    child.on("close", (code) => {
      const lines = out.trim().split("\n");
      if (code !== 0 || lines.at(-1) !== "done") {
        const at = lines.filter((l) => l.startsWith("at ")).at(-1) ?? "at ?";
        const why = err.split("\n").find((l) => /panicked|Error|error/.test(l)) ?? `exit ${code}`;
        failures.push(`${item.ref} ${at.slice(3)}: ${why.trim().slice(0, 160)}`);
      }
      done++;
      if (done % 40 === 0) console.log(`${done}/${items.length}`);
      resolve();
    });
  });
}

async function worker() {
  while (next < items.length) await one(items[next++]);
}
await Promise.all(Array.from({ length: jobs }, worker));
console.log(`${items.length} items · ${times} moments each · ${width}px wide · ${failures.length} failed`);
for (const f of failures) console.log(`  ${f}`);
process.exit(failures.length ? 1 : 0);
