/**
 * Overview sheets for looking at the library: one PNG per pack with every item once, large enough to judge.
 * Full-frame items are drawn at a settled moment; overlays (and every caption, at the moment it shows the most
 * words) are laid on stand-in footage — dark, bright, or both, because an overlay has to read on either.
 *   node scripts/overview.mjs [packs=all | captions,promo] [aspect=16:9] [style] [--ground dark|bright|both] [--tile 470] [--cols 4] [--at 0.8]
 * Writes out/overview/<pack>[-<aspect>][-<style>][-<ground>][-<page>].png
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { library, openSession, parseAspect, renderStill } from "../dist/index.js";

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  if (i < 0) return dflt;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const ground = opt("--ground", "dark"), tile = Number(opt("--tile", "470")), cols = Number(opt("--cols", "4")), at = Number(opt("--at", "0.8"));
const [packs = "all", aspect = "16:9", style] = args;
const lib = library();
const want = packs === "all" ? lib.packs.map((p) => p.id) : packs.split(",");
const out = join(import.meta.dirname, "../out/overview");
mkdirSync(out, { recursive: true });
const look = style ? { style } : {};
const GROUNDS = {
  dark: ["#2b3642", "#4b4039", "#1b2228"],
  bright: ["#dfe6ee", "#e9dfd2", "#cfd6dc"],
};

/** The moment to look at: late in a full-frame item; for words on a voice, when the most of them are up. */
async function moment(item, asp) {
  const d = item.duration.default;
  if (item.pack !== "captions") return Math.min(d - 0.05, d * at);
  const s = await openSession(item, { aspect: parseAspect(asp), ...look });
  let best = d * 0.5, most = -1;
  for (let i = 4; i < 36; i++) {
    const t = (s.built.duration * i) / 40, f = s.runner.frame(t);
    const n = (f.svg.match(/<text/g) ?? []).length * 1000 + f.svg.length;
    if (n > most) [most, best] = [n, t];
  }
  return best;
}

for (const pid of want) {
  const items = lib.items.filter((i) => i.pack === pid);
  if (!items.length) continue;
  const tiles = [];
  for (const item of items) {
    const asp = (item.aspects ?? [aspect]).includes(aspect) ? aspect : item.aspects[0];
    try {
      const r = await renderStill(item, { aspect: parseAspect(asp), t: await moment(item, asp), width: tile, ...look });
      tiles.push({ id: item.id, b64: r.data.toString("base64"), w: r.width, h: r.height, over: item.placement !== "full" });
    } catch (err) {
      console.log(`  could not draw ${item.ref}: ${String(err.message ?? err).slice(0, 140)}`);
    }
  }
  const names = tiles.some((t) => t.over) ? (ground === "both" ? ["dark", "bright"] : [ground]) : [""];
  const perPage = cols * (aspect === "9:16" || aspect === "4:5" ? 2 : 5);
  for (const g of names) {
    for (let page = 0; page * perPage < tiles.length; page++) {
      const part = tiles.slice(page * perPage, (page + 1) * perPage), gap = 10, label = 22;
      let x = gap, y = gap, rowH = 0, W = 0, body = "";
      part.forEach((t, n) => {
        if (n && n % cols === 0) [x, y, rowH] = [gap, y + rowH + label + gap, 0];
        const under = t.over ? `<rect x="${x}" y="${y + label}" width="${t.w}" height="${t.h}" fill="url(#${g || "dark"})"/>` : "";
        body += `<text x="${x + 2}" y="${y + 16}" font-family="Inter" font-weight="600" font-size="14" fill="#9aa3ad">${t.id}${t.over ? " · overlay" : ""}</text>${under}<image x="${x}" y="${y + label}" width="${t.w}" height="${t.h}" href="data:image/png;base64,${t.b64}"/>`;
        x += t.w + gap;
        W = Math.max(W, x);
        rowH = Math.max(rowH, t.h);
      });
      const H = y + rowH + label + gap;
      const grads = Object.entries(GROUNDS).map(([id, c]) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="0.55" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>`).join("");
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>${grads}</defs><rect width="${W}" height="${H}" fill="#121418"/>${body}</svg>`;
      const name = [pid, aspect === "16:9" ? "" : aspect.replace(":", "x"), style ?? "", g, tiles.length > perPage ? String(page + 1) : ""].filter(Boolean).join("-");
      writeFileSync(join(out, `${name}.png`), Buffer.from(new Resvg(svg, { font: { loadSystemFonts: true } }).render().asPng()));
      console.log(join(out, `${name}.png`), `${part.length} items`);
    }
  }
}
