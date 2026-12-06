/**
 * The layout audit over the library: every item checked at the aspects given, in its own style or one you name.
 * Prints each warning and a tally; exits 1 when any item has a warning.
 *   node scripts/audit.mjs [packs=all | essentials,data | pack/item] [aspects=16:9,9:16,1:1,4:5] [style] [--notes] [--json out.json]
 */
import { writeFileSync } from "node:fs";
import { checkItem, library } from "../dist/index.js";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const v = name === "--notes" ? true : args[i + 1];
  args.splice(i, name === "--notes" ? 1 : 2);
  return v;
};
const notes = flag("--notes"), json = flag("--json");
const [packs = "all", aspects = "16:9,9:16,1:1,4:5", style] = args;
const want = packs === "all" ? null : new Set(packs.split(","));
const rows = [], tally = {};
let items = 0, flagged = 0;
const t0 = Date.now();
for (const item of library().items) {
  if (want && !want.has(item.pack) && !want.has(item.ref)) continue;
  items++;
  const list = aspects.split(",").filter((a) => !item.aspects || item.aspects.includes(a));
  const rep = await checkItem(item, { aspects: list.length ? list : undefined, ...(style ? { style } : {}) });
  let any = false;
  for (const a of rep.aspects) {
    for (const e of a.errors) console.log(`error   ${item.ref} ${a.aspect}: ${e.slice(0, 200)}`);
    for (const f of a.layout) {
      rows.push({ ref: item.ref, aspect: a.aspect, ...f });
      tally[`${f.code}:${f.level}`] = (tally[`${f.code}:${f.level}`] ?? 0) + 1;
      if (f.level === "warning") any = true;
      if (f.level === "warning" || notes) console.log(`${f.level.padEnd(7)} ${item.ref} ${a.aspect} [${f.code}] at ${f.at.toFixed(2)} s: ${f.message}`);
    }
  }
  if (any) flagged++;
}
if (json) writeFileSync(json, JSON.stringify(rows, null, 1));
console.log(`${items} items · ${flagged} with warnings · ${rows.length} findings · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
console.log(Object.entries(tally).sort().map(([k, n]) => `${k} ${n}`).join(" · ") || "nothing to report");
process.exit(flagged ? 1 : 0);
